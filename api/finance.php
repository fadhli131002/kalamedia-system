<?php
/**
 * Finance API: Cashflow & SPT Bulanan (manual entry)
 * Akses: Owner / Admin saja.
 */

header('Content-Type: application/json');
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/auth.php';
require_once __DIR__ . '/../includes/finance_helpers.php';

require_admin();
release_session();

$db = Database::getConnection();
fin_ensure_defaults($db);
$action = $_GET['action'] ?? $_POST['action'] ?? '';

function fin_out(array $data): void {
    echo json_encode($data);
    exit;
}
function fin_fail(string $msg): void {
    fin_out(['success' => false, 'message' => $msg]);
}
function fin_date($v, $fallback = null) {
    $v = trim((string)$v);
    return preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : $fallback;
}
function fin_num($v): float {
    return round(floatval(str_replace(',', '.', preg_replace('/[^0-9.,-]/', '', (string)$v))), 2);
}

/** Build WHERE clause for transaction filters. */
function fin_where(array $src): array {
    $where = ["COALESCE(t.is_deleted,0)=0"];
    $params = [];
    $acc = intval($src['account_id'] ?? 0);
    if ($acc > 0) { $where[] = "t.account_id = ?"; $params[] = $acc; }
    $from = fin_date($src['from'] ?? '');
    $to = fin_date($src['to'] ?? '');
    if ($from) { $where[] = "t.txn_date >= ?"; $params[] = $from; }
    if ($to)   { $where[] = "t.txn_date <= ?"; $params[] = $to; }
    $cid = intval($src['client_id'] ?? 0);
    if ($cid > 0) { $where[] = "t.client_id = ?"; $params[] = $cid; }
    elseif ($cid === -1) { $where[] = "(t.client_id IS NULL OR t.client_id = 0)"; }
    $cats = $src['categories'] ?? null;
    if (is_string($cats) && $cats !== '') {
        $decoded = json_decode($cats, true);
        $cats = is_array($decoded) ? $decoded : array_map('trim', explode(',', $cats));
    }
    if (is_array($cats)) {
        $cats = array_values(array_unique(array_filter(array_map('trim', $cats), fn($c) => $c !== '')));
        if (!empty($cats)) {
            $ph = implode(',', array_fill(0, count($cats), '?'));
            $where[] = "TRIM(t.category) IN ($ph)";
            foreach ($cats as $c) $params[] = $c;
        }
    } else {
        $cat = trim((string)($src['category'] ?? ''));
        if ($cat !== '') { $where[] = "TRIM(t.category) = ?"; $params[] = $cat; }
    }
    $dir = $src['direction'] ?? '';
    if ($dir === 'in' || $dir === 'out') { $where[] = "t.direction = ?"; $params[] = $dir; }
    return [implode(' AND ', $where), $params];
}

function fin_fetch_rows(PDO $db, array $src, int $limit = 2000): array {
    [$w, $p] = fin_where($src);
    $stmt = $db->prepare("
        SELECT t.*, a.name AS account_name, c.company AS client_name
        FROM fin_transactions t
        LEFT JOIN fin_accounts a ON a.id = t.account_id
        LEFT JOIN clients c ON c.id = t.client_id
        WHERE $w
        ORDER BY t.txn_date DESC, t.id DESC
        LIMIT $limit
    ");
    $stmt->execute($p);
    return $stmt->fetchAll(PDO::FETCH_ASSOC);
}

function fin_account_balances(PDO $db): array {
    $rows = $db->query("
        SELECT a.*,
          COALESCE((SELECT SUM(CASE WHEN t.direction='in' THEN t.amount ELSE -t.amount END)
                    FROM fin_transactions t WHERE t.account_id = a.id AND COALESCE(t.is_deleted,0)=0), 0) AS movement
        FROM fin_accounts a
        WHERE COALESCE(a.is_deleted,0)=0
        ORDER BY a.is_default DESC, a.id ASC
    ")->fetchAll(PDO::FETCH_ASSOC);
    foreach ($rows as &$r) {
        $r['balance'] = round(floatval($r['opening_balance']) + floatval($r['movement']), 2);
    }
    return $rows;
}

function fin_save_receipt(): ?string {
    if (!isset($_FILES['receipt_file']) || $_FILES['receipt_file']['error'] === UPLOAD_ERR_NO_FILE) return null;
    $f = $_FILES['receipt_file'];
    if ($f['error'] !== UPLOAD_ERR_OK) fin_fail('Gagal mengunggah bukti (kode ' . $f['error'] . ').');
    if ($f['size'] > 5 * 1024 * 1024) fin_fail('Ukuran bukti maksimal 5MB.');
    $ext = strtolower(pathinfo($f['name'], PATHINFO_EXTENSION));
    if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'pdf'], true)) fin_fail('Format bukti harus JPG, PNG, WEBP, atau PDF.');
    if (!is_dir(UPLOAD_DIR)) mkdir(UPLOAD_DIR, 0777, true);
    $name = 'fin_' . date('Ymd_His') . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
    if (!move_uploaded_file($f['tmp_name'], UPLOAD_DIR . '/' . $name)) fin_fail('Gagal menyimpan bukti ke server.');
    return $name;
}

function fin_csv(string $filename, array $header, array $rows): void {
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="' . $filename . '"');
    echo "\xEF\xBB\xBF";
    $out = fopen('php://output', 'w');
    fputcsv($out, $header, ';');
    foreach ($rows as $r) fputcsv($out, $r, ';');
    fclose($out);
    exit;
}

/* ---------------- ACCOUNTS ---------------- */

if ($action === 'accounts') {
    fin_out(['success' => true, 'accounts' => fin_account_balances($db)]);
}

if ($action === 'account_save') {
    $id = intval($_POST['id'] ?? 0);
    $name = trim($_POST['name'] ?? '');
    $type = in_array($_POST['type'] ?? '', ['bank', 'ewallet', 'cash'], true) ? $_POST['type'] : 'bank';
    $info = trim($_POST['account_info'] ?? '');
    $opening = fin_num($_POST['opening_balance'] ?? 0);
    $isAds = !empty($_POST['is_ads']) ? 1 : 0;
    if ($name === '') fin_fail('Nama rekening wajib diisi.');
    if ($id > 0) {
        $db->prepare("UPDATE fin_accounts SET name=?, type=?, account_info=?, opening_balance=?, is_ads=? WHERE id=?")
           ->execute([$name, $type, $info, $opening, $isAds, $id]);
    } else {
        $db->prepare("INSERT INTO fin_accounts (name, type, account_info, opening_balance, is_ads) VALUES (?,?,?,?,?)")
           ->execute([$name, $type, $info, $opening, $isAds]);
        $id = intval($db->lastInsertId());
    }
    fin_out(['success' => true, 'id' => $id]);
}

if ($action === 'account_delete') {
    $id = intval($_POST['id'] ?? 0);
    $total = (int)$db->query("SELECT COUNT(*) FROM fin_accounts WHERE COALESCE(is_deleted,0)=0")->fetchColumn();
    if ($total <= 1) fin_fail('Minimal harus ada satu rekening.');
    $st = $db->prepare("SELECT COUNT(*) FROM fin_transactions WHERE account_id=? AND COALESCE(is_deleted,0)=0");
    $st->execute([$id]);
    if ((int)$st->fetchColumn() > 0) fin_fail('Rekening ini masih punya transaksi, tidak bisa dihapus.');
    $db->prepare("UPDATE fin_accounts SET is_deleted=1, is_default=0 WHERE id=?")->execute([$id]);
    $hasDefault = (int)$db->query("SELECT COUNT(*) FROM fin_accounts WHERE is_default=1 AND COALESCE(is_deleted,0)=0")->fetchColumn();
    if (!$hasDefault) {
        $db->exec("UPDATE fin_accounts SET is_default=1 WHERE id=(SELECT id FROM (SELECT MIN(id) AS id FROM fin_accounts WHERE COALESCE(is_deleted,0)=0) x)");
    }
    fin_out(['success' => true]);
}

/* ---------------- TRANSACTIONS ---------------- */

if ($action === 'list') {
    $rows = fin_fetch_rows($db, $_GET);

    $in = 0; $out = 0; $perClient = [];
    foreach ($rows as $r) {
        $amt = floatval($r['amount']);
        $key = intval($r['client_id']) ?: 0;
        if (!isset($perClient[$key])) {
            $perClient[$key] = ['client_id' => $key, 'name' => $key ? ($r['client_name'] ?: 'Client #' . $key) : 'Tanpa Client', 'in' => 0, 'out' => 0, 'count' => 0];
        }
        $perClient[$key]['count']++;
        if ($r['direction'] === 'in') { $in += $amt; $perClient[$key]['in'] += $amt; }
        else { $out += $amt; $perClient[$key]['out'] += $amt; }
    }
    $perClient = array_values($perClient);
    usort($perClient, fn($a, $b) => ($b['in'] + $b['out']) <=> ($a['in'] + $a['out']));

    // Saldo akhir periode (opening + seluruh mutasi s/d tanggal akhir) untuk rekening terpilih
    $acc = intval($_GET['account_id'] ?? 0);
    $to = fin_date($_GET['to'] ?? '');
    $opSql = "SELECT COALESCE(SUM(opening_balance),0) FROM fin_accounts WHERE COALESCE(is_deleted,0)=0" . ($acc > 0 ? " AND id = " . $acc : "");
    $opening = floatval($db->query($opSql)->fetchColumn());
    $mvSql = "SELECT COALESCE(SUM(CASE WHEN direction='in' THEN amount ELSE -amount END),0) FROM fin_transactions WHERE COALESCE(is_deleted,0)=0";
    $mvP = [];
    if ($acc > 0) { $mvSql .= " AND account_id = ?"; $mvP[] = $acc; }
    if ($to) { $mvSql .= " AND txn_date <= ?"; $mvP[] = $to; }
    $st = $db->prepare($mvSql);
    $st->execute($mvP);
    $balance = round($opening + floatval($st->fetchColumn()), 2);

    fin_out([
        'success' => true,
        'transactions' => $rows,
        'summary' => ['in' => $in, 'out' => $out, 'net' => $in - $out, 'balance' => $balance],
        'per_client' => $perClient,
        'categories' => fin_categories($db),
    ]);
}

if ($action === 'txn_get') {
    $st = $db->prepare("SELECT * FROM fin_transactions WHERE id=? AND COALESCE(is_deleted,0)=0");
    $st->execute([intval($_GET['id'] ?? 0)]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!$row) fin_fail('Transaksi tidak ditemukan.');
    fin_out(['success' => true, 'transaction' => $row]);
}

if ($action === 'txn_save') {
    $id = intval($_POST['id'] ?? 0);
    $accountId = intval($_POST['account_id'] ?? 0);
    $direction = ($_POST['direction'] ?? 'out') === 'in' ? 'in' : 'out';
    $amount = fin_num($_POST['amount'] ?? 0);
    $date = fin_date($_POST['txn_date'] ?? '', date('Y-m-d'));
    $category = trim($_POST['category'] ?? '');
    $clientId = intval($_POST['client_id'] ?? 0) ?: null;
    $desc = trim($_POST['description'] ?? '');

    if ($accountId <= 0) fin_fail('Pilih rekening.');
    if ($amount <= 0) fin_fail('Nominal harus lebih dari 0.');

    // Transfer Kopra (OUR / BEN) hanya untuk pengeluaran
    $chargeType = null; $fee = 0.0;
    if ($direction === 'out' && in_array($_POST['charge_type'] ?? '', ['OUR', 'BEN'], true)) {
        $chargeType = $_POST['charge_type'];
        $fee = max(0, fin_num($_POST['fee_amount'] ?? 0));
    }

    // Pajak
    $taxType = null; $taxRate = 0.0; $taxAmount = 0.0;
    $types = fin_tax_types();
    $tt = $_POST['tax_type'] ?? '';
    if (isset($types[$tt])) {
        $taxType = $tt;
        $taxRate = ($_POST['tax_rate'] ?? '') !== '' ? max(0, fin_num($_POST['tax_rate'])) : $types[$tt]['rate'];
        $taxAmount = round($amount * $taxRate / 100, 2);
    }

    $newReceipt = fin_save_receipt();
    $uid = current_user_id();

    $db->beginTransaction();
    try {
        if ($id > 0) {
            $st = $db->prepare("SELECT receipt_file FROM fin_transactions WHERE id=? AND COALESCE(is_deleted,0)=0");
            $st->execute([$id]);
            $old = $st->fetch(PDO::FETCH_ASSOC);
            if (!$old) throw new Exception('Transaksi tidak ditemukan.');
            $receipt = $old['receipt_file'];
            if (!empty($_POST['remove_receipt'])) $receipt = null;
            if ($newReceipt) $receipt = $newReceipt;
            $db->prepare("UPDATE fin_transactions SET account_id=?, txn_date=?, direction=?, amount=?, category=?, client_id=?, description=?, receipt_file=?, charge_type=?, fee_amount=?, tax_type=?, tax_rate=?, tax_amount=? WHERE id=?")
               ->execute([$accountId, $date, $direction, $amount, $category, $clientId, $desc, $receipt, $chargeType, $fee, $taxType, $taxRate, $taxAmount, $id]);
            $db->prepare("UPDATE fin_transactions SET is_deleted=1 WHERE parent_id=?")->execute([$id]);
        } else {
            $db->prepare("INSERT INTO fin_transactions (account_id, txn_date, direction, amount, category, client_id, description, receipt_file, charge_type, fee_amount, tax_type, tax_rate, tax_amount, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
               ->execute([$accountId, $date, $direction, $amount, $category, $clientId, $desc, $newReceipt, $chargeType, $fee, $taxType, $taxRate, $taxAmount, $uid]);
            $id = intval($db->lastInsertId());
        }

        // OUR: pengirim menanggung biaya -> baris biaya terpisah agar saldo cocok dengan mutasi bank
        if ($chargeType === 'OUR' && $fee > 0) {
            $db->prepare("INSERT INTO fin_transactions (account_id, parent_id, txn_date, direction, amount, category, client_id, description, created_by) VALUES (?,?,?,?,?,?,?,?,?)")
               ->execute([$accountId, $id, $date, 'out', $fee, 'Biaya Bank', $clientId, 'Biaya transfer OUR' . ($desc !== '' ? ' - ' . $desc : ''), $uid]);
        }
        $db->commit();
    } catch (Throwable $e) {
        $db->rollBack();
        fin_fail($e->getMessage());
    }
    fin_out(['success' => true, 'id' => $id]);
}

if ($action === 'txn_delete') {
    $id = intval($_POST['id'] ?? 0);
    $st = $db->prepare("SELECT parent_id FROM fin_transactions WHERE id=?");
    $st->execute([$id]);
    $parent = $st->fetchColumn();
    $target = $parent ? intval($parent) : $id; // hapus baris biaya = hapus transaksi induknya
    $db->prepare("UPDATE fin_transactions SET is_deleted=1 WHERE id=? OR parent_id=?")->execute([$target, $target]);
    fin_out(['success' => true]);
}

if ($action === 'export_csv') {
    $rows = fin_fetch_rows($db, $_GET, 20000);
    $types = fin_tax_types();
    $data = [];
    foreach ($rows as $r) {
        $data[] = [
            $r['txn_date'], $r['account_name'], $r['direction'] === 'in' ? 'Masuk' : 'Keluar',
            $r['category'], $r['client_name'] ?: '', $r['description'], $r['amount'],
            $r['charge_type'] ?: '', $r['charge_type'] ? $r['fee_amount'] : '',
            $r['tax_type'] ? $types[$r['tax_type']]['label'] : '', $r['tax_type'] ? $r['tax_rate'] : '', $r['tax_type'] ? $r['tax_amount'] : '',
        ];
    }
    fin_csv('cashflow_' . date('Ymd') . '.csv',
        ['Tanggal', 'Rekening', 'Tipe', 'Kategori', 'Client', 'Keterangan', 'Nominal', 'Charge', 'Biaya Transfer', 'Pajak', 'Tarif %', 'Nominal Pajak'],
        $data);
}

if ($action === 'export_receipts') {
    $rows = fin_fetch_rows($db, $_GET, 20000);
    $files = [];
    $usedNames = [];
    $cleanPart = fn($s) => trim(preg_replace('/[^a-zA-Z0-9-]+/', '_', (string)$s), '_');

    foreach ($rows as $r) {
        $rf = basename((string)($r['receipt_file'] ?? ''));
        if ($rf === '') continue;
        $fullPath = UPLOAD_DIR . '/' . $rf;
        if (!is_file($fullPath)) continue;

        $ext = strtolower(pathinfo($rf, PATHINFO_EXTENSION)) ?: 'jpg';
        $parts = array_filter([
            $r['txn_date'],
            $cleanPart($r['category'] ?: 'Umum'),
            $cleanPart($r['client_name'] ?: ''),
            intval(round(floatval($r['amount']))),
            intval($r['id']),
        ], fn($v) => $v !== '' && $v !== null);
        $entryName = implode('_', $parts) . '.' . $ext;
        if (isset($usedNames[$entryName])) {
            $entryName = implode('_', $parts) . '_' . (++$usedNames[$entryName]) . '.' . $ext;
        } else {
            $usedNames[$entryName] = 1;
        }
        $files[] = ['path' => $fullPath, 'name' => $entryName];
    }

    if (empty($files)) {
        fin_fail('Tidak ada file bukti transaksi yang ditemukan pada filter ini.');
    }

    $zipName = 'bukti_transaksi_' . date('Ymd_His') . '.zip';

    if (class_exists('ZipArchive')) {
        $tmp = tempnam(sys_get_temp_dir(), 'finzip_');
        $zip = new ZipArchive();
        if ($zip->open($tmp, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            @unlink($tmp);
            fin_fail('Gagal membuat arsip ZIP.');
        }
        foreach ($files as $f) {
            $zip->addFile($f['path'], $f['name']);
        }
        $zip->close();
        header('Content-Type: application/zip');
        header('Content-Disposition: attachment; filename="' . $zipName . '"');
        header('Content-Length: ' . filesize($tmp));
        readfile($tmp);
        @unlink($tmp);
        exit;
    }

    // Pure-PHP ZIP fallback when ext-zip is unavailable
    $cd = '';
    $offset = 0;
    $out = '';
    foreach ($files as $f) {
        $data = file_get_contents($f['path']);
        $crc = crc32($data);
        $len = strlen($data);
        $zdata = function_exists('gzdeflate') ? gzdeflate($data, 6) : $data;
        $comp = function_exists('gzdeflate') ? 8 : 0;
        $zlen = strlen($zdata);
        $fn = $f['name'];
        $fnLen = strlen($fn);
        $local = pack('VvvvvvVVVvv', 0x04034b50, 20, 0, $comp, 0, 0, $crc, $zlen, $len, $fnLen, 0) . $fn . $zdata;
        $cd .= pack('VvvvvvvVVVvvvvvVV', 0x02014b50, 20, 20, 0, $comp, 0, 0, $crc, $zlen, $len, $fnLen, 0, 0, 0, 0, 0, $offset) . $fn;
        $offset += strlen($local);
        $out .= $local;
    }
    $cnt = count($files);
    $eocd = pack('VvvvvVVv', 0x06054b50, 0, 0, $cnt, $cnt, strlen($cd), $offset, 0);
    $blob = $out . $cd . $eocd;
    header('Content-Type: application/zip');
    header('Content-Disposition: attachment; filename="' . $zipName . '"');
    header('Content-Length: ' . strlen($blob));
    echo $blob;
    exit;
}

/* ---------------- SPT BULANAN ---------------- */

function fin_spt_data(PDO $db, int $year): array {
    $types = fin_tax_types();
    $months = [];
    for ($m = 1; $m <= 12; $m++) {
        $months[$m] = ['month' => $m, 'in' => 0.0, 'out' => 0.0, 'tax_in' => 0.0, 'tax_out' => 0.0, 'types' => []];
        foreach ($types as $k => $_) {
            $months[$m]['types'][$k] = ['base_in' => 0.0, 'tax_in' => 0.0, 'base_out' => 0.0, 'tax_out' => 0.0];
        }
    }
    $from = sprintf('%04d-01-01', $year);
    $to = sprintf('%04d-12-31', $year);

    // Total pemasukan & pengeluaran (baris biaya transfer ikut sebagai pengeluaran)
    $st = $db->prepare("
        SELECT CAST(SUBSTR(txn_date,6,2) AS INTEGER) AS m, direction, SUM(amount) AS total
        FROM fin_transactions
        WHERE COALESCE(is_deleted,0)=0 AND txn_date >= ? AND txn_date <= ?
        GROUP BY SUBSTR(txn_date,6,2), direction
    ");
    $st->execute([$from, $to]);
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $m = intval($r['m']);
        if ($m < 1 || $m > 12) continue;
        $months[$m][$r['direction'] === 'in' ? 'in' : 'out'] = floatval($r['total']);
    }

    // Transaksi kena pajak per jenis
    $st = $db->prepare("
        SELECT CAST(SUBSTR(txn_date,6,2) AS INTEGER) AS m, tax_type, direction, SUM(amount) AS base, SUM(tax_amount) AS tax
        FROM fin_transactions
        WHERE COALESCE(is_deleted,0)=0 AND tax_type IS NOT NULL AND tax_type <> '' AND txn_date >= ? AND txn_date <= ?
        GROUP BY SUBSTR(txn_date,6,2), tax_type, direction
    ");
    $st->execute([$from, $to]);
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $m = intval($r['m']);
        $k = $r['tax_type'];
        if ($m < 1 || $m > 12 || !isset($types[$k])) continue;
        $sfx = $r['direction'] === 'in' ? 'in' : 'out';
        $months[$m]['types'][$k]['base_' . $sfx] = floatval($r['base']);
        $months[$m]['types'][$k]['tax_' . $sfx] = floatval($r['tax']);
        $months[$m]['tax_' . $sfx] += floatval($r['tax']);
    }
    return ['months' => array_values($months), 'types' => $types];
}

if ($action === 'spt') {
    $year = intval($_GET['year'] ?? date('Y'));
    fin_out(['success' => true, 'year' => $year] + fin_spt_data($db, $year));
}

if ($action === 'export_spt') {
    $year = intval($_GET['year'] ?? date('Y'));
    $d = fin_spt_data($db, $year);
    $names = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    $header = ['Bulan', 'Pemasukan', 'Pengeluaran'];
    foreach ($d['types'] as $t) { $header[] = $t['label'] . ' DPP Masuk'; $header[] = $t['label'] . ' Pajak Masuk'; $header[] = $t['label'] . ' DPP Keluar'; $header[] = $t['label'] . ' Pajak Keluar'; }
    $data = [];
    foreach ($d['months'] as $m) {
        $row = [$names[$m['month'] - 1] . ' ' . $year, $m['in'], $m['out']];
        foreach ($m['types'] as $t) { array_push($row, $t['base_in'], $t['tax_in'], $t['base_out'], $t['tax_out']); }
        $data[] = $row;
    }
    fin_csv('spt_bulanan_' . $year . '.csv', $header, $data);
}

fin_fail('Aksi tidak dikenali.');
