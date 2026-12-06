/* Finance PDF Exporter (Cashflow & SPT Bulanan/Tahunan) */
(function () {
  'use strict';

  const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rp = (n) => 'Rp ' + Math.round(Math.abs(Number(n) || 0)).toLocaleString('id-ID');
  const rpSign = (n) => (Number(n) < 0 ? '−' : Number(n) > 0 ? '+' : '') + rp(n);
  const dash = (n, cls) => (Number(n) ? `<span class="${cls || ''}">${rp(n)}</span>` : '<span class="muted">–</span>');
  const fmtDate = (s) => {
    if (!s) return '—';
    const [y, m, d] = s.split('-').map(Number);
    return d + ' ' + MONTHS[m - 1].slice(0, 3) + ' ' + y;
  };
  const nowStamp = () => {
    const d = new Date();
    return d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear() + ', ' +
      String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };
  const toast = (m, t) => (typeof showToast === 'function' ? showToast(m, t || 'info') : null);

  function headerHtml(title, periodText, metaLines) {
    const B = window.FIN_BRAND || {};
    const logo = B.logo ? `<img src="${B.logo}" alt="${esc(B.name || '')}" class="fin-pdf-logo">` : '';
    const addr = esc(B.address || '').replace(/\n/g, '<br>');
    const metas = (metaLines || []).filter(Boolean).map((l) => `<div>${esc(l)}</div>`).join('');
    return `
      <div class="fin-pdf-head">
        <div class="fin-pdf-brand">
          ${logo}
          <div>
            <div class="fin-pdf-co">${esc(B.name || 'PT Kala Kausa Prima')}</div>
            <div class="fin-pdf-addr">${addr}</div>
          </div>
        </div>
        <div class="fin-pdf-docmeta">
          <div class="fin-pdf-doctitle">${esc(title)}</div>
          <div class="fin-pdf-period">${esc(periodText)}</div>
          <div class="fin-pdf-submeta">${metas}<div>Dicetak: ${esc(nowStamp())}</div></div>
        </div>
      </div>`;
  }

  function footerHtml(label) {
    const B = window.FIN_BRAND || {};
    return `
      <div class="fin-pdf-foot">
        <span>${esc(B.name || 'PT Kala Kausa Prima')} &bull; ${esc(label)}</span>
        <span>${esc(B.website || 'kalamediacreative.com')}</span>
      </div>`;
  }

  function ensureHtml2Pdf() {
    if (typeof html2pdf !== 'undefined') return Promise.resolve(true);
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
      s.onload = () => resolve(typeof html2pdf !== 'undefined');
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  }

  async function waitImages(root) {
    const imgs = Array.from(root.querySelectorAll('img'));
    await Promise.all(imgs.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise((res) => {
        img.addEventListener('load', res, { once: true });
        img.addEventListener('error', res, { once: true });
      });
    }));
  }

  async function savePdf(innerHtml, filename) {
    toast('Menyiapkan dokumen PDF...', 'info');
    if (!(await ensureHtml2Pdf())) {
      toast('Gagal memuat modul PDF, periksa koneksi Anda.', 'danger');
      return;
    }
    const wrap = document.createElement('div');
    wrap.className = 'fin-pdf-doc';
    wrap.innerHTML = innerHtml;
    await waitImages(wrap);

    const opt = {
      margin: [10, 10, 12, 10],
      filename: filename,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, logging: false, scrollY: 0, scrollX: 0, backgroundColor: '#FFFFFF' },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['css', 'legacy'], avoid: ['tr', '.fin-pdf-avoid'] },
    };

    try {
      await html2pdf().set(opt).from(wrap).save();
      toast('PDF berhasil diunduh', 'success');
    } catch (e) {
      console.error(e);
      toast('Gagal membuat PDF', 'danger');
    }
  }

  /* ---------- 1. Cashflow PDF ---------- */
  async function exportCashflow(ctx) {
    const data = ctx.data;
    if (!data) return toast('Data belum siap', 'warning');
    const s = data.summary || { in: 0, out: 0, net: 0, balance: 0 };
    const rows = data.transactions || [];
    const clients = data.per_client || [];
    const taxTypes = ctx.taxTypes || {};

    const metas = [`Rekening: ${ctx.accountLabel || 'Semua rekening'}`];
    const extras = [ctx.clientLabel, ctx.categoryLabel, ctx.dirLabel].filter(Boolean);
    if (extras.length) metas.push('Filter: ' + extras.join(' · '));

    const cIn = rows.filter((r) => r.direction === 'in').length;
    const cOut = rows.length - cIn;
    const netCls = s.net > 0 ? 'in' : s.net < 0 ? 'out' : '';

    const kpiHtml = `
      <div class="fin-pdf-kpis fin-pdf-avoid">
        <div class="fin-pdf-kpi">
          <div class="fin-pdf-kpi-lbl">Pemasukan</div>
          <div class="fin-pdf-kpi-val in">+${rp(s.in)}</div>
          <div class="fin-pdf-kpi-sub">${cIn} transaksi</div>
        </div>
        <div class="fin-pdf-kpi">
          <div class="fin-pdf-kpi-lbl">Pengeluaran</div>
          <div class="fin-pdf-kpi-val out">−${rp(s.out)}</div>
          <div class="fin-pdf-kpi-sub">${cOut} transaksi</div>
        </div>
        <div class="fin-pdf-kpi">
          <div class="fin-pdf-kpi-lbl">Arus Kas Bersih</div>
          <div class="fin-pdf-kpi-val ${netCls}">${rpSign(s.net)}</div>
          <div class="fin-pdf-kpi-sub">Selisih periode</div>
        </div>
        <div class="fin-pdf-kpi">
          <div class="fin-pdf-kpi-lbl">Saldo Akhir</div>
          <div class="fin-pdf-kpi-val bal">${s.balance < 0 ? '−' : ''}${rp(s.balance)}</div>
          <div class="fin-pdf-kpi-sub">${esc(ctx.accountLabel || 'Semua rekening')}</div>
        </div>
      </div>`;

    const hasNamedClient = clients.some((c) => c.client_id > 0);
    let clientSec = '';
    if (clients.length && (hasNamedClient || ctx.view === 'client')) {
      const cRows = clients.map((c) => {
        const net = c.in - c.out;
        return `<tr>
          <td class="left bold">${esc(c.name)}</td>
          <td class="center muted">${c.count}</td>
          <td class="in">${c.in ? '+' + rp(c.in) : '<span class="muted">–</span>'}</td>
          <td class="out">${c.out ? '−' + rp(c.out) : '<span class="muted">–</span>'}</td>
          <td class="bold ${net > 0 ? 'in' : net < 0 ? 'out' : ''}">${rpSign(net)}</td>
        </tr>`;
      }).join('');
      clientSec = `
        <div class="fin-pdf-sec-title">Ringkasan per Client</div>
        <table class="fin-pdf-tbl">
          <thead><tr><th class="left">Client</th><th class="center" style="width:70px">Transaksi</th><th style="width:120px">Masuk</th><th style="width:120px">Keluar</th><th style="width:125px">Net</th></tr></thead>
          <tbody>${cRows}</tbody>
        </table>`;
    }

    let txnBody = '';
    if (!rows.length) {
      txnBody = `<tr><td colspan="5" class="empty">Tidak ada transaksi pada periode / filter ini.</td></tr>`;
    } else {
      // Chronological ascending for clean financial statement reading
      const ordered = rows.slice().reverse();
      txnBody = ordered.map((r) => {
        const title = r.description || r.category || (r.direction === 'in' ? 'Pemasukan' : 'Pengeluaran');
        const tags = [r.category, r.client_name].filter(Boolean);
        if (r.charge_type) {
          const fee = Number(r.fee_amount) || 0;
          tags.push(r.charge_type === 'OUR' ? `OUR (biaya ${rp(fee)})` : `BEN (diterima ${rp(Number(r.amount) - fee)})`);
        }
        if (r.tax_type && taxTypes[r.tax_type]) {
          tags.push(`${taxTypes[r.tax_type].label} ${Number(r.tax_rate)}% (${rp(r.tax_amount)})`);
        }
        return `<tr>
          <td class="left nowrap">${fmtDate(r.txn_date)}</td>
          <td class="left">${esc(r.account_name || '—')}</td>
          <td class="left">
            <div class="bold">${esc(title)}</div>
            ${tags.length ? `<div class="sub">${esc(tags.join(' · '))}</div>` : ''}
          </td>
          <td class="in">${r.direction === 'in' ? '+' + rp(r.amount) : '<span class="muted">–</span>'}</td>
          <td class="out">${r.direction === 'out' ? '−' + rp(r.amount) : '<span class="muted">–</span>'}</td>
        </tr>`;
      }).join('');
    }

    const txnFoot = rows.length ? `<tfoot><tr>
      <td colspan="3" class="left">Total Periode (${rows.length} transaksi)</td>
      <td class="in">+${rp(s.in)}</td>
      <td class="out">−${rp(s.out)}</td>
    </tr></tfoot>` : '';

    const html =
      headerHtml('LAPORAN CASHFLOW', ctx.periodLabel || 'Semua Waktu', metas) +
      kpiHtml +
      clientSec +
      `<div class="fin-pdf-sec-title">Rincian Transaksi</div>
       <table class="fin-pdf-tbl">
         <thead><tr>
           <th class="left" style="width:82px">Tanggal</th>
           <th class="left" style="width:102px">Rekening</th>
           <th class="left">Keterangan</th>
           <th style="width:112px">Masuk</th>
           <th style="width:112px">Keluar</th>
         </tr></thead>
         <tbody>${txnBody}</tbody>
         ${txnFoot}
       </table>` +
      footerHtml('Laporan Arus Kas Internal');

    const slug = (ctx.periodSlug || new Date().toISOString().slice(0, 10)).replace(/[^a-zA-Z0-9_-]/g, '_');
    await savePdf(html, `Cashflow_${slug}.pdf`);
  }

  /* ---------- 2. SPT Bulanan / Tahunan PDF ---------- */
  async function exportSpt(ctx) {
    const d = ctx.data;
    if (!d) return toast('Data SPT belum siap', 'warning');
    const mode = ctx.mode === 'year' ? 'year' : 'month';
    const year = ctx.year;
    const mIdx = (ctx.month || 1) - 1;

    // Aggregate totals either for single month or full year
    let totIn = 0, totOut = 0, totTaxIn = 0, totTaxOut = 0;
    const aggTypes = {};
    Object.keys(d.types).forEach((k) => { aggTypes[k] = { base_in: 0, tax_in: 0, base_out: 0, tax_out: 0 }; });

    const sourceMonths = mode === 'year' ? d.months : [d.months[mIdx]];
    sourceMonths.forEach((m) => {
      if (!m) return;
      totIn += Number(m.in) || 0;
      totOut += Number(m.out) || 0;
      totTaxIn += Number(m.tax_in) || 0;
      totTaxOut += Number(m.tax_out) || 0;
      Object.keys(d.types).forEach((k) => {
        const t = (m.types && m.types[k]) || {};
        aggTypes[k].base_in += Number(t.base_in) || 0;
        aggTypes[k].tax_in += Number(t.tax_in) || 0;
        aggTypes[k].base_out += Number(t.base_out) || 0;
        aggTypes[k].tax_out += Number(t.tax_out) || 0;
      });
    });

    const periodText = mode === 'year' ? `Tahun Pajak ${year} (Januari – Desember)` : `Masa Pajak: ${MONTHS[mIdx]} ${year}`;
    const docTitle = mode === 'year' ? 'REKAP SPT TAHUNAN' : 'REKAP SPT BULANAN';

    const kpiHtml = `
      <div class="fin-pdf-kpis fin-pdf-avoid">
        <div class="fin-pdf-kpi">
          <div class="fin-pdf-kpi-lbl">Pemasukan Bruto</div>
          <div class="fin-pdf-kpi-val in">${rp(totIn)}</div>
          <div class="fin-pdf-kpi-sub">${mode === 'year' ? 'Akumulasi 12 bulan' : MONTHS[mIdx] + ' ' + year}</div>
        </div>
        <div class="fin-pdf-kpi">
          <div class="fin-pdf-kpi-lbl">Pengeluaran</div>
          <div class="fin-pdf-kpi-val out">${rp(totOut)}</div>
          <div class="fin-pdf-kpi-sub">Total biaya tercatat</div>
        </div>
        <div class="fin-pdf-kpi">
          <div class="fin-pdf-kpi-lbl">Pajak Pemasukan</div>
          <div class="fin-pdf-kpi-val">${rp(totTaxIn)}</div>
          <div class="fin-pdf-kpi-sub">PPN Keluaran / PPh Final</div>
        </div>
        <div class="fin-pdf-kpi">
          <div class="fin-pdf-kpi-lbl">Pajak Pengeluaran</div>
          <div class="fin-pdf-kpi-val">${rp(totTaxOut)}</div>
          <div class="fin-pdf-kpi-sub">PPN Masukan / PPh 21 &amp; 23</div>
        </div>
      </div>`;

    let sumBaseIn = 0, sumBaseOut = 0;
    const typeRows = Object.keys(d.types).map((k) => {
      const info = d.types[k], t = aggTypes[k];
      sumBaseIn += t.base_in; sumBaseOut += t.base_out;
      return `<tr>
        <td class="left bold">${esc(info.label)}</td>
        <td class="center muted">${String(info.rate).replace('.', ',')}%</td>
        <td>${dash(t.base_in)}</td>
        <td class="in">${dash(t.tax_in, 'in')}</td>
        <td>${dash(t.base_out)}</td>
        <td class="out">${dash(t.tax_out, 'out')}</td>
      </tr>`;
    }).join('');

    const typeSec = `
      <div class="fin-pdf-sec-title">Rincian Per Jenis Pajak (${mode === 'year' ? 'Tahun ' + year : MONTHS[mIdx] + ' ' + year})</div>
      <table class="fin-pdf-tbl">
        <thead><tr>
          <th class="left">Jenis Pajak</th>
          <th class="center" style="width:68px">Tarif</th>
          <th style="width:118px">DPP Masuk</th>
          <th style="width:112px">Pajak Masuk</th>
          <th style="width:118px">DPP Keluar</th>
          <th style="width:112px">Pajak Keluar</th>
        </tr></thead>
        <tbody>${typeRows}</tbody>
        <tfoot><tr>
          <td colspan="2" class="left">Total Pajak Terutang / Terpotong</td>
          <td>${dash(sumBaseIn)}</td>
          <td class="in">${rp(totTaxIn)}</td>
          <td>${dash(sumBaseOut)}</td>
          <td class="out">${rp(totTaxOut)}</td>
        </tr></tfoot>
      </table>`;

    let yIn = 0, yOut = 0, yTin = 0, yTout = 0;
    const mRows = d.months.map((r) => {
      yIn += r.in; yOut += r.out; yTin += r.tax_in; yTout += r.tax_out;
      const cur = r.month === (mIdx + 1) ? ' class="cur"' : '';
      return `<tr${cur}>
        <td class="left bold">${MONTHS[r.month - 1]} ${year}</td>
        <td class="in">${dash(r.in, 'in')}</td>
        <td class="out">${dash(r.out, 'out')}</td>
        <td>${dash(r.tax_in)}</td>
        <td>${dash(r.tax_out)}</td>
      </tr>`;
    }).join('');
    const yearSec = `
      <div class="fin-pdf-sec-title">Rekapitulasi Setahun (${year})</div>
      <table class="fin-pdf-tbl">
        <thead><tr>
          <th class="left">Bulan</th>
          <th style="width:130px">Pemasukan</th>
          <th style="width:130px">Pengeluaran</th>
          <th style="width:125px">Pajak Masuk</th>
          <th style="width:125px">Pajak Keluar</th>
        </tr></thead>
        <tbody>${mRows}</tbody>
        <tfoot><tr>
          <td class="left">Total Setahun (${year})</td>
          <td class="in">${rp(yIn)}</td>
          <td class="out">${rp(yOut)}</td>
          <td>${rp(yTin)}</td>
          <td>${rp(yTout)}</td>
        </tr></tfoot>
      </table>`;

    const html =
      headerHtml(docTitle, periodText, ['Rekapitulasi dari transaksi bertanda pajak']) +
      kpiHtml +
      typeSec +
      yearSec +
      footerHtml('Rekapitulasi Pajak Perusahaan Internal');

    const fname = mode === 'year'
      ? `SPT_Tahunan_${year}.pdf`
      : `SPT_Bulanan_${MONTHS[mIdx]}_${year}.pdf`;
    await savePdf(html, fname);
  }

  /* ---------- 3. Batch Receipts Compiled into PDF ---------- */
  async function exportReceiptsPdf(ctx) {
    const data = ctx.data;
    if (!data) return toast('Data belum siap', 'warning');
    const items = (data.transactions || []).filter((r) => !!r.receipt_file).slice().reverse();
    if (!items.length) return toast('Tidak ada bukti transaksi pada filter ini', 'warning');

    const metas = [`Rekening: ${ctx.accountLabel || 'Semua rekening'}`];
    if (ctx.categoryLabel) metas.push('Kategori: ' + ctx.categoryLabel);
    const extras = [ctx.clientLabel, ctx.dirLabel].filter(Boolean);
    if (extras.length) metas.push('Filter: ' + extras.join(' · '));
    metas.push(`Total lampiran: ${items.length} bukti`);

    const cards = items.map((r, idx) => {
      const title = r.description || r.category || (r.direction === 'in' ? 'Pemasukan' : 'Pengeluaran');
      const tags = [r.category, r.client_name, r.account_name].filter(Boolean).join(' · ');
      const amtCls = r.direction === 'in' ? 'in' : 'out';
      const amtTxt = (r.direction === 'in' ? '+' : '−') + rp(r.amount);
      const isPdf = /\.pdf$/i.test(r.receipt_file);
      const media = isPdf
        ? `<div class="fin-pdf-rcpt-file">Lampiran dokumen PDF: <b>${esc(r.receipt_file)}</b><br><small>Gunakan unduh Bukti (.zip) untuk membuka file PDF asli</small></div>`
        : `<img src="assets/uploads/receipts/${encodeURIComponent(r.receipt_file)}" alt="" class="fin-pdf-rcpt-img">`;

      return `
        <div class="fin-pdf-rcpt fin-pdf-avoid">
          <div class="fin-pdf-rcpt-head">
            <div>
              <div class="fin-pdf-rcpt-title"><span class="fin-pdf-rcpt-num">#${idx + 1}</span> ${esc(title)}</div>
              <div class="fin-pdf-rcpt-meta">${fmtDate(r.txn_date)}${tags ? ' &bull; ' + esc(tags) : ''}</div>
            </div>
            <div class="fin-pdf-rcpt-amt ${amtCls}">${amtTxt}</div>
          </div>
          <div class="fin-pdf-rcpt-body">${media}</div>
        </div>`;
    }).join('');

    const html =
      headerHtml('LAMPIRAN BUKTI TRANSAKSI', ctx.periodLabel || 'Semua Waktu', metas) +
      `<div class="fin-pdf-rcpt-list">${cards}</div>` +
      footerHtml('Lampiran Bukti Transaksi Cashflow');

    const slug = (ctx.periodSlug || new Date().toISOString().slice(0, 10)).replace(/[^a-zA-Z0-9_-]/g, '_');
    await savePdf(html, `Bukti_Transaksi_${slug}.pdf`);
  }

  /* ---------- Shared Export Dropdown Binder ---------- */
  function bindExportMenu(wrapSelector, handlers) {
    const wrap = document.querySelector(wrapSelector);
    if (!wrap) return;
    const btn = wrap.querySelector('[data-exp-btn]');
    const pop = wrap.querySelector('[data-exp-pop]');
    const close = () => { pop.classList.remove('open'); btn.classList.remove('active'); };
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = !pop.classList.contains('open');
      pop.classList.toggle('open', open);
      btn.classList.toggle('active', open);
    });
    document.addEventListener('mousedown', (e) => { if (!wrap.contains(e.target)) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    pop.addEventListener('click', (e) => {
      const item = e.target.closest('[data-exp]');
      if (!item) return;
      close();
      const fn = handlers[item.dataset.exp];
      if (fn) fn();
    });
  }

  window.FIN_PDF = { cashflow: exportCashflow, spt: exportSpt, receipts: exportReceiptsPdf, bindMenu: bindExportMenu };
})();
