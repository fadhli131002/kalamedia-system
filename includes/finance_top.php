<?php
/**
 * Finance page shell (top): <head>, sidebar, header, content wrapper.
 * Expects: $finTitle (string), $finActive ('cashflow'|'spt')
 */
$finTitle = $finTitle ?? 'Finance';
$finActive = $finActive ?? 'cashflow';
$finLogoPath = BASE_PATH . '/' . (defined('AGENCY_LOGO') ? AGENCY_LOGO : 'assets/img/Logo-1.webp');
$finBrand = [
    'name'    => defined('AGENCY_NAME') ? AGENCY_NAME : 'PT Kala Kausa Prima',
    'address' => defined('AGENCY_ADDRESS') ? AGENCY_ADDRESS : '',
    'email'   => defined('AGENCY_EMAIL') ? AGENCY_EMAIL : '',
    'website' => defined('AGENCY_WEBSITE') ? AGENCY_WEBSITE : '',
    'logo'    => is_file($finLogoPath) ? ('data:image/webp;base64,' . base64_encode(file_get_contents($finLogoPath))) : '',
];
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><?= htmlspecialchars($finTitle) ?> - PT Kala Kausa Prima</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="assets/css/style.css?v=saas-linear-2.8">
  <link rel="stylesheet" href="assets/css/finance.css?v=11">
  <?php render_tab_uid_script(); ?>
  <script>window.FIN_BRAND = <?= json_encode($finBrand, JSON_UNESCAPED_UNICODE) ?>;</script>
  <?php if ($finActive === 'cashflow'): ?>
  <script src="assets/js/chart.umd.min.js?v=4"></script>
  <?php endif; ?>
  <script src="assets/js/finance_pdf.js?v=4"></script>
</head>
<body>
  <div class="app-container">
    <?php require_once BASE_PATH . '/includes/sidebar.php'; ?>

    <main class="main-wrapper">
      <?php require_once BASE_PATH . '/includes/header.php'; ?>

      <div class="content-body">
        <div class="fin-page">
          <div class="fin-tabs fin-anim" style="--i:0">
            <a href="<?= url('finance?_slot=internal') ?>" class="fin-tab <?= $finActive === 'cashflow' ? 'active' : '' ?>">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>
              <span>Cashflow</span>
            </a>
            <a href="<?= url('finance-spt?_slot=internal') ?>" class="fin-tab <?= $finActive === 'spt' ? 'active' : '' ?>">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="15" x2="15" y2="15"/><line x1="9" y1="11" x2="12" y2="11"/></svg>
              <span>SPT Bulanan</span>
            </a>
          </div>
