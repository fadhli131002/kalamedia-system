<?php
/**
 * Finance module helpers (Cashflow & SPT Bulanan)
 */

if (!function_exists('fin_tax_types')) {
    function fin_tax_types(): array {
        return [
            'ppn'     => ['label' => 'PPN',            'rate' => 11],
            'pph21'   => ['label' => 'PPh 21',         'rate' => 5],
            'pph23'   => ['label' => 'PPh 23',         'rate' => 2],
            'final05' => ['label' => 'PPh Final 0,5%', 'rate' => 0.5],
        ];
    }
}

if (!function_exists('fin_categories')) {
    /**
     * Returns categories dynamically learned from saved transactions only
     * (no hardcoded default suggestions).
     */
    function fin_categories(?PDO $db = null): array {
        $res = ['in' => [], 'out' => [], 'all' => []];
        if (!$db) return $res;
        try {
            $rows = $db->query("
                SELECT direction, TRIM(category) AS cat
                FROM fin_transactions
                WHERE COALESCE(is_deleted,0)=0 AND parent_id IS NULL AND category IS NOT NULL AND TRIM(category) <> ''
                GROUP BY direction, LOWER(TRIM(category))
                ORDER BY COUNT(*) DESC, MAX(id) DESC
            ")->fetchAll(PDO::FETCH_ASSOC);
            foreach ($rows as $r) {
                $d = ($r['direction'] === 'in') ? 'in' : 'out';
                $res[$d][] = $r['cat'];
            }
            $all = $db->query("
                SELECT TRIM(category) AS cat
                FROM fin_transactions
                WHERE COALESCE(is_deleted,0)=0 AND category IS NOT NULL AND TRIM(category) <> ''
                GROUP BY LOWER(TRIM(category))
                ORDER BY LOWER(TRIM(category)) ASC
            ")->fetchAll(PDO::FETCH_COLUMN);
            $res['all'] = $all ?: [];
        } catch (Throwable $e) {}
        return $res;
    }
}

if (!function_exists('fin_ensure_defaults')) {
    /** Seeds the primary Mandiri Kopra account when no account exists yet. */
    function fin_ensure_defaults(PDO $db): void {
        try {
            $count = (int)$db->query("SELECT COUNT(*) FROM fin_accounts WHERE COALESCE(is_deleted,0)=0")->fetchColumn();
            if ($count === 0) {
                $db->prepare("INSERT INTO fin_accounts (name, type, account_info, opening_balance, is_ads, is_default) VALUES (?, 'bank', ?, 0, 0, 1)")
                   ->execute(['Mandiri Kopra', 'Rekening utama - Mandiri by Kopra']);
            }
        } catch (Throwable $e) {
            // Table not migrated yet
        }
    }
}
