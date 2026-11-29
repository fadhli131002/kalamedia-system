<?php
/**
 * Finance: SPT Bulanan (rekap pajak dari transaksi cashflow)
 */
require_once BASE_PATH . '/includes/finance_helpers.php';

$finTitle = 'SPT Bulanan';
$finActive = 'spt';
require BASE_PATH . '/includes/finance_top.php';

$svg = fn($d, $s = 18, $sw = 2) => '<svg width="' . $s . '" height="' . $s . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' . $sw . '" stroke-linecap="round" stroke-linejoin="round">' . $d . '</svg>';
?>
          <div class="fin-toolbar fin-anim" style="--i:1">
            <button type="button" class="fin-icon-btn" id="m-prev" title="Bulan sebelumnya"><?= $svg('<polyline points="15 18 9 12 15 6"/>', 16, 2.4) ?></button>
            <div class="fin-month-label" id="m-label">—</div>
            <button type="button" class="fin-icon-btn" id="m-next" title="Bulan berikutnya"><?= $svg('<polyline points="9 18 15 12 9 6"/>', 16, 2.4) ?></button>
            <span class="fin-spacer"></span>
            <div class="fin-exp" id="fin-export">
              <button type="button" class="fin-icon-btn" data-exp-btn title="Unduh"><?= $svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>') ?></button>
              <div class="fin-exp-pop" data-exp-pop>
                <button type="button" class="fin-exp-item" data-exp="pdf"><?= $svg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>', 14) ?><span>PDF</span></button>
                <button type="button" class="fin-exp-item" data-exp="csv"><?= $svg('<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/>', 14) ?><span>CSV</span></button>
              </div>
            </div>
          </div>

          <div class="fin-kpis cols-4">
            <div class="fin-kpi fin-anim" style="--i:2">
              <div class="fin-kpi-top"><span class="fin-kpi-dot in"><?= $svg('<line x1="17" y1="7" x2="7" y2="17"/><polyline points="17 17 7 17 7 7"/>', 13, 2.6) ?></span>Pemasukan</div>
              <div class="fin-kpi-val in" id="k-in">Rp 0</div>
            </div>
            <div class="fin-kpi fin-anim" style="--i:3">
              <div class="fin-kpi-top"><span class="fin-kpi-dot out"><?= $svg('<line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>', 13, 2.6) ?></span>Pengeluaran</div>
              <div class="fin-kpi-val out" id="k-out">Rp 0</div>
            </div>
            <div class="fin-kpi fin-anim" style="--i:4" title="Pajak atas transaksi pemasukan (mis. PPN keluaran, PPh Final)">
              <div class="fin-kpi-top"><span class="fin-kpi-dot bal"><?= $svg('<line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>', 13, 2.4) ?></span>Pajak Pemasukan</div>
              <div class="fin-kpi-val" id="k-tin">Rp 0</div>
            </div>
            <div class="fin-kpi fin-anim" style="--i:5" title="Pajak atas transaksi pengeluaran (mis. PPN masukan, PPh 21/23)">
              <div class="fin-kpi-top"><span class="fin-kpi-dot bal"><?= $svg('<line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>', 13, 2.4) ?></span>Pajak Pengeluaran</div>
              <div class="fin-kpi-val" id="k-tout">Rp 0</div>
            </div>
          </div>

          <div class="fin-section-title fin-anim" style="--i:6">Rincian per jenis pajak</div>
          <div class="fin-card fin-anim" style="--i:7"><div class="fin-scroll"><table class="fin-table">
            <thead><tr><th>Jenis</th><th>DPP Masuk</th><th>Pajak Masuk</th><th>DPP Keluar</th><th>Pajak Keluar</th></tr></thead>
            <tbody id="t-types"></tbody>
          </table></div></div>

          <div class="fin-section-title fin-anim" style="--i:8">Rekap setahun</div>
          <div class="fin-card fin-anim" style="--i:9"><div class="fin-scroll"><table class="fin-table">
            <thead><tr><th>Bulan</th><th>Pemasukan</th><th>Pengeluaran</th><th>Pajak Masuk</th><th>Pajak Keluar</th></tr></thead>
            <tbody id="t-year"></tbody>
          </table></div></div>

<script src="assets/js/finance_spt.js?v=3"></script>
<?php require BASE_PATH . '/includes/finance_bottom.php'; ?>
