<?php
/**
 * Finance: Cashflow (manual entry, multi-account)
 */
require_once BASE_PATH . '/includes/finance_helpers.php';
$db = Database::getConnection();
fin_ensure_defaults($db);

$clients = $db->query("SELECT id, company AS name FROM clients WHERE COALESCE(is_deleted,0)=0 ORDER BY company")->fetchAll(PDO::FETCH_ASSOC);
$cats = fin_categories($db);
$finCfg = [
    'clients'    => $clients,
    'categories' => $cats,
    'taxTypes'   => fin_tax_types(),
];

$finTitle = 'Cashflow';
$finActive = 'cashflow';
require BASE_PATH . '/includes/finance_top.php';

$svg = fn($d, $s = 18, $sw = 2) => '<svg width="' . $s . '" height="' . $s . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' . $sw . '" stroke-linecap="round" stroke-linejoin="round">' . $d . '</svg>';
?>
          <!-- Toolbar -->
          <div class="fin-toolbar fin-anim" style="--i:1">
            <select id="f-account-filter" class="fin-field" title="Rekening" style="min-width:150px"></select>
            <div class="fin-range" id="fin-range">
              <button type="button" class="fin-field fin-range-btn" id="range-btn" title="Periode">
                <?= $svg('<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>', 15) ?>
                <span id="range-label">Semua waktu</span>
                <?= $svg('<polyline points="6 9 12 15 18 9"/>', 13, 2.4) ?>
              </button>
              <div class="fin-range-pop" id="range-pop"></div>
            </div>
            <select id="f-client-filter" class="fin-field" title="Client" style="max-width:170px">
              <option value="0">Semua client</option>
              <option value="-1">Tanpa client</option>
              <?php foreach ($clients as $c): ?>
                <option value="<?= intval($c['id']) ?>"><?= htmlspecialchars($c['name']) ?></option>
              <?php endforeach; ?>
            </select>
            <div class="fin-catf" id="fin-cat-filter">
              <button type="button" class="fin-field fin-catf-btn" id="catf-btn" title="Filter Kategori">
                <span id="catf-label">Semua kategori</span>
                <?= $svg('<polyline points="6 9 12 15 18 9"/>', 13, 2.4) ?>
              </button>
              <div class="fin-catf-pop" id="catf-pop"></div>
            </div>
            <div class="fin-seg" id="f-dir-filter" title="Tipe">
              <button type="button" data-v="" class="active" title="Semua">Semua</button>
              <button type="button" data-v="in" class="is-in" title="Masuk"><?= $svg('<line x1="17" y1="7" x2="7" y2="17"/><polyline points="17 17 7 17 7 7"/>', 15, 2.4) ?></button>
              <button type="button" data-v="out" class="is-out" title="Keluar"><?= $svg('<line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>', 15, 2.4) ?></button>
            </div>
            <span class="fin-spacer"></span>
            <div class="fin-seg" id="f-view" title="Tampilan">
              <button type="button" data-v="list" class="active" title="Daftar"><?= $svg('<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>', 15) ?></button>
              <button type="button" data-v="client" title="Per client"><?= $svg('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>', 15) ?></button>
            </div>
            <button type="button" class="fin-icon-btn" id="btn-accounts" title="Rekening"><?= $svg('<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/><circle cx="17" cy="14" r="1.5"/>') ?></button>
            <div class="fin-exp" id="fin-export">
              <button type="button" class="fin-icon-btn" data-exp-btn title="Unduh"><?= $svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>') ?></button>
              <div class="fin-exp-pop" data-exp-pop>
                <button type="button" class="fin-exp-item" data-exp="pdf"><?= $svg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>', 14) ?><span>PDF</span></button>
                <button type="button" class="fin-exp-item" data-exp="csv"><?= $svg('<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/>', 14) ?><span>CSV</span></button>
                <div class="fin-exp-sep" role="separator"></div>
                <button type="button" class="fin-exp-item" data-exp="receipts" title="Unduh file asli bukti transaksi (.zip)"><?= $svg('<path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>', 14) ?><span>Bukti (.zip)</span></button>
                <button type="button" class="fin-exp-item" data-exp="receipts-pdf" title="Susun semua bukti transaksi ke 1 dokumen PDF"><?= $svg('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>', 14) ?><span>Bukti (.pdf)</span></button>
              </div>
            </div>
            <button type="button" class="fin-add-btn" id="btn-add" title="Tambah transaksi"><?= $svg('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>', 20, 2.6) ?></button>
          </div>

          <!-- Hero Bento: Interactive Line Chart + Saldo + Masuk/Keluar -->
          <div class="fin-bento">
            <div class="fin-chart-card fin-anim" style="--i:2">
              <div class="fin-chart-head">
                <div class="fin-chart-title-wrap">
                  <span class="fin-chart-title">Tren Arus Kas</span>
                  <span class="fin-chart-gran" id="chart-gran">Harian</span>
                </div>
                <div class="fin-chart-legend" id="chart-legend">
                  <button type="button" class="fin-leg-btn active" data-ds="0"><i class="in"></i>Masuk</button>
                  <button type="button" class="fin-leg-btn active" data-ds="1"><i class="out"></i>Keluar</button>
                </div>
              </div>
              <div class="fin-chart-canvas-wrap">
                <canvas id="fin-line-chart"></canvas>
              </div>
            </div>

            <div class="fin-kpi fin-kpi-hero fin-anim" style="--i:3">
              <div class="fin-kpi-top"><span class="fin-kpi-dot bal"><?= $svg('<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>', 13, 2.4) ?></span>Saldo</div>
              <div class="fin-kpi-hero-body">
                <div class="fin-kpi-val" id="kpi-bal">Rp 0</div>
                <div class="fin-kpi-sub" id="kpi-bal-sub">&nbsp;</div>
              </div>
            </div>

            <div class="fin-kpi fin-kpi-compact fin-anim" style="--i:4">
              <div class="fin-kpi-top"><span class="fin-kpi-dot in"><?= $svg('<line x1="17" y1="7" x2="7" y2="17"/><polyline points="17 17 7 17 7 7"/>', 13, 2.6) ?></span>Masuk</div>
              <div class="fin-kpi-val in" id="kpi-in">Rp 0</div>
              <div class="fin-kpi-sub" id="kpi-in-sub">&nbsp;</div>
            </div>

            <div class="fin-kpi fin-kpi-compact fin-anim" style="--i:5">
              <div class="fin-kpi-top"><span class="fin-kpi-dot out"><?= $svg('<line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>', 13, 2.6) ?></span>Keluar</div>
              <div class="fin-kpi-val out" id="kpi-out">Rp 0</div>
              <div class="fin-kpi-sub" id="kpi-out-sub">&nbsp;</div>
            </div>
          </div>

          <!-- Content -->
          <div class="fin-card fin-anim" style="--i:6"><div id="fin-content"></div></div>

          <!-- Transaction drawer -->
          <div class="fin-overlay" id="fin-overlay"></div>
          <aside class="fin-drawer" id="fin-drawer" aria-hidden="true">
            <div class="fin-drawer-head">
              <h3 id="drawer-title">Transaksi baru</h3>
              <button type="button" class="fin-icon-btn" data-close title="Tutup"><?= $svg('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>', 16) ?></button>
            </div>
            <form id="fin-form" class="fin-drawer-body" autocomplete="off">
              <div class="fin-dir" id="f-dir">
                <button type="button" class="in" data-v="in"><?= $svg('<line x1="17" y1="7" x2="7" y2="17"/><polyline points="17 17 7 17 7 7"/>', 15, 2.4) ?>Masuk</button>
                <button type="button" class="out active" data-v="out"><?= $svg('<line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>', 15, 2.4) ?>Keluar</button>
              </div>

              <div class="fin-amount-wrap"><span>Rp</span><input type="text" inputmode="numeric" id="f-amount" class="fin-input" placeholder="0" required></div>

              <div class="fin-grid2">
                <div><label class="fin-label" for="f-date">Tanggal</label><input type="date" id="f-date" class="fin-input" required></div>
                <div><label class="fin-label" for="f-account">Rekening</label><select id="f-account" class="fin-input"></select></div>
              </div>

              <div>
                <label class="fin-label" for="f-cat">Kategori <span style="font-weight:500">(opsional)</span></label>
                <input type="text" id="f-cat" class="fin-input" maxlength="80" placeholder="Ketik kategori...">
                <div class="fin-chips" id="f-cats" style="margin-top:8px;display:none"></div>
              </div>

              <div><label class="fin-label" for="f-client">Client <span style="font-weight:500">(opsional)</span></label>
                <select id="f-client" class="fin-input">
                  <option value="0">—</option>
                  <?php foreach ($clients as $c): ?><option value="<?= intval($c['id']) ?>"><?= htmlspecialchars($c['name']) ?></option><?php endforeach; ?>
                </select>
              </div>

              <div><label class="fin-label" for="f-desc">Keterangan</label><textarea id="f-desc" class="fin-input" maxlength="250" placeholder="Catatan singkat"></textarea></div>

              <!-- Kopra transfer -->
              <div id="kopra-wrap">
                <label class="fin-label" for="f-charge">Biaya transfer (Kopra) <span style="font-weight:500">(opsional)</span></label>
                <select id="f-charge" class="fin-input">
                  <option value="">— Tanpa biaya transfer</option>
                  <option value="OUR">OUR — Ditanggung pengirim</option>
                  <option value="BEN">BEN — Ditanggung penerima</option>
                </select>
                <div id="kopra-fields" style="display:none;margin-top:10px">
                  <label class="fin-label" for="f-fee">Nominal biaya transfer</label>
                  <div class="fin-amount-wrap"><span style="font-size:12px">Rp</span><input type="text" inputmode="numeric" id="f-fee" class="fin-input" placeholder="0" style="height:42px;font-size:15px;padding-left:36px"></div>
                  <div class="fin-hint" id="kopra-hint" style="margin-top:8px"></div>
                </div>
              </div>

              <!-- Tax -->
              <div class="fin-opt" id="opt-tax">
                <div class="fin-opt-head" data-toggle="opt-tax"><span>Kena pajak<small>untuk rekap SPT</small></span><span class="fin-switch"></span></div>
                <div class="fin-opt-body"><div class="fin-opt-inner"><div class="fin-opt-pad">
                  <div class="fin-grid2">
                    <div><label class="fin-label" for="f-taxtype">Jenis</label>
                      <select id="f-taxtype" class="fin-input">
                        <?php foreach (fin_tax_types() as $k => $t): ?><option value="<?= $k ?>"><?= htmlspecialchars($t['label']) ?></option><?php endforeach; ?>
                      </select></div>
                    <div><label class="fin-label" for="f-taxrate">Tarif %</label><input type="text" inputmode="decimal" id="f-taxrate" class="fin-input"></div>
                  </div>
                  <div class="fin-hint" id="tax-hint"></div>
                </div></div></div>
              </div>

              <!-- Receipt -->
              <div>
                <label class="fin-label">Bukti transaksi</label>
                <div class="fin-drop" id="f-drop">
                  <span class="thumb" id="drop-thumb"><?= $svg('<path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>', 20) ?></span>
                  <span class="name" id="drop-name">Klik, tarik, atau Ctrl+V gambar</span>
                  <button type="button" class="rm" id="drop-paste" title="Tempel gambar dari clipboard"><?= $svg('<rect x="9" y="2" width="6" height="4" rx="1"/><path d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2"/>', 15) ?></button>
                  <button type="button" class="rm" id="drop-rm" style="display:none" title="Hapus"><?= $svg('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>', 16) ?></button>
                </div>
                <input type="file" id="f-file" accept=".jpg,.jpeg,.png,.webp,.pdf" hidden>
              </div>
            </form>
            <div class="fin-drawer-foot">
              <button type="button" class="fin-btn" data-close>Batal</button>
              <button type="submit" form="fin-form" class="fin-btn primary" id="btn-save">Simpan</button>
            </div>
          </aside>

          <!-- Accounts drawer -->
          <aside class="fin-drawer" id="fin-acc-drawer" aria-hidden="true">
            <div class="fin-drawer-head">
              <h3 id="acc-title">Rekening</h3>
              <div style="display:flex;gap:6px">
                <button type="button" class="fin-icon-btn" id="acc-add" title="Tambah rekening"><?= $svg('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>', 16, 2.4) ?></button>
                <button type="button" class="fin-icon-btn" data-close title="Tutup"><?= $svg('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>', 16) ?></button>
              </div>
            </div>
            <div class="fin-drawer-body" id="acc-list"></div>
            <form class="fin-drawer-body" id="acc-form" style="display:none" autocomplete="off">
              <input type="hidden" id="a-id">
              <div><label class="fin-label" for="a-name">Nama</label><input class="fin-input" id="a-name" placeholder="Mis. Mandiri Kopra" required></div>
              <div><label class="fin-label">Tipe</label>
                <div class="fin-chips" id="a-type">
                  <button type="button" class="fin-chip active" data-v="bank">Bank</button>
                  <button type="button" class="fin-chip" data-v="ewallet">E-wallet</button>
                  <button type="button" class="fin-chip" data-v="cash">Kas</button>
                </div></div>
              <div><label class="fin-label" for="a-info">No. rekening / info</label><input class="fin-input" id="a-info" placeholder="Opsional"></div>
              <div><label class="fin-label" for="a-open">Saldo awal</label>
                <div class="fin-amount-wrap"><span style="font-size:12px">Rp</span><input type="text" inputmode="numeric" id="a-open" class="fin-input" placeholder="0" style="padding-left:36px"></div></div>
              <div class="fin-opt" id="opt-ads">
                <div class="fin-opt-head" data-toggle="opt-ads"><span>Rekening saldo Ads<small>tandai untuk saldo iklan</small></span><span class="fin-switch"></span></div>
              </div>
              <div style="display:flex;gap:10px;margin-top:auto">
                <button type="button" class="fin-btn" id="acc-cancel">Batal</button>
                <button type="submit" class="fin-btn primary">Simpan</button>
              </div>
            </form>
          </aside>

          <!-- Confirm dialog -->
          <div class="fin-dialog" id="fin-dialog">
            <div class="fin-dialog-box">
              <h4 id="dlg-title">Hapus?</h4>
              <p id="dlg-text"></p>
              <div class="fin-dialog-actions">
                <button type="button" class="fin-btn" id="dlg-cancel">Batal</button>
                <button type="button" class="fin-btn solid-danger" id="dlg-ok">Hapus</button>
              </div>
            </div>
          </div>

<script>window.FIN_CFG = <?= json_encode($finCfg, JSON_UNESCAPED_UNICODE) ?>;</script>
<script src="assets/js/finance.js?v=13"></script>
<?php require BASE_PATH . '/includes/finance_bottom.php'; ?>
