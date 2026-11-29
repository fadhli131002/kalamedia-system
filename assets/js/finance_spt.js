/* Finance: SPT Bulanan (assets/js/finance_spt.js) */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const rp = (n) => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
  const dash = (n) => (Number(n) ? rp(n) : '<span class="muted">–</span>');
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const now = new Date();
  const state = { year: now.getFullYear(), month: now.getMonth() + 1, data: null, loadedYear: 0 };

  function countUp(el, to) {
    const from = el._v || 0; el._v = to;
    if (reduceMotion || from === to) { el.textContent = rp(to); return; }
    const t0 = performance.now(), dur = 450;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = rp(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step); else el.textContent = rp(to);
    };
    requestAnimationFrame(step);
  }

  async function load() {
    if (state.loadedYear !== state.year) {
      const res = await (await fetch('api/finance.php?action=spt&year=' + state.year)).json();
      if (!res.success) { if (typeof showToast === 'function') showToast(res.message || 'Gagal memuat', 'danger'); return; }
      state.data = res; state.loadedYear = state.year;
    }
    render();
  }

  function swap(el) { el.classList.remove('fin-swap'); void el.offsetWidth; el.classList.add('fin-swap'); }

  function render() {
    const d = state.data, m = d.months[state.month - 1];
    $('#m-label').textContent = MONTHS[state.month - 1] + ' ' + state.year;
    countUp($('#k-in'), m.in); countUp($('#k-out'), m.out);
    countUp($('#k-tin'), m.tax_in); countUp($('#k-tout'), m.tax_out);

    const typeBody = $('#t-types');
    typeBody.innerHTML = Object.keys(d.types).map((k) => {
      const t = m.types[k];
      return `<tr><td>${d.types[k].label}</td><td>${dash(t.base_in)}</td><td class="in">${dash(t.tax_in)}</td><td>${dash(t.base_out)}</td><td class="out">${dash(t.tax_out)}</td></tr>`;
    }).join('');
    swap(typeBody);

    const yearBody = $('#t-year');
    yearBody.innerHTML = d.months.map((r) => `<tr class="clickable${r.month === state.month ? ' is-current' : ''}" data-m="${r.month}">
      <td>${SHORT[r.month - 1]} ${state.year}</td><td class="in">${dash(r.in)}</td><td class="out">${dash(r.out)}</td><td>${dash(r.tax_in)}</td><td>${dash(r.tax_out)}</td></tr>`).join('');
  }

  function shift(delta) {
    let m = state.month + delta, y = state.year;
    if (m < 1) { m = 12; y--; } else if (m > 12) { m = 1; y++; }
    state.month = m; state.year = y; load();
  }

  $('#m-prev').addEventListener('click', () => shift(-1));
  $('#m-next').addEventListener('click', () => shift(1));
  $('#t-year').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-m]'); if (tr) { state.month = Number(tr.dataset.m); render(); } });
  if (window.FIN_PDF) {
    window.FIN_PDF.bindMenu('#fin-export', {
      pdf: () => window.FIN_PDF.spt({ data: state.data, year: state.year, month: state.month }),
      csv: () => { window.location.href = 'api/finance.php?action=export_spt&year=' + state.year; },
    });
  }
  load();
})();
