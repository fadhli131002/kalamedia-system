/* Finance: Cashflow (assets/js/finance.js) */
(function () {
  'use strict';
  const CFG = window.FIN_CFG || { clients: [], categories: { in: [], out: [] }, taxTypes: {} };
  const API = 'api/finance.php';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ico = (d, s = 18, sw = 2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const I = {
    in: ico('<line x1="17" y1="7" x2="7" y2="17"/><polyline points="17 17 7 17 7 7"/>', 18, 2.4),
    out: ico('<line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>', 18, 2.4),
    fee: ico('<circle cx="12" cy="12" r="9"/><path d="M12 8v4l2 2"/>', 16),
    clip: ico('<path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>', 14),
    edit: ico('<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>', 15),
    trash: ico('<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>', 15),
    empty: ico('<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>', 40, 1.6),
    bank: ico('<line x1="3" y1="21" x2="21" y2="21"/><line x1="3" y1="10" x2="21" y2="10"/><polyline points="5 6 12 3 19 6"/><line x1="4" y1="10" x2="4" y2="21"/><line x1="20" y1="10" x2="20" y2="21"/><line x1="8" y1="14" x2="8" y2="17"/><line x1="12" y1="14" x2="12" y2="17"/><line x1="16" y1="14" x2="16" y2="17"/>', 18),
    ewallet: ico('<rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>', 18),
    cash: ico('<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>', 18),
    star: ico('<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>', 13, 2),
    file: ico('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>', 20),
  };

  /* ---------- helpers ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rp = (n) => 'Rp ' + Math.round(Math.abs(Number(n) || 0)).toLocaleString('id-ID');
  const rpSigned = (n) => (n < 0 ? '−' : '') + rp(n);
  const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const fmtDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); };
  const toast = (m, t) => (typeof showToast === 'function' ? showToast(m, t || 'info') : alert(m));
  const moneyVal = (el) => Number((el.value || '').replace(/\D/g, '')) || 0;
  const bindMoney = (el) => el.addEventListener('input', () => { const d = el.value.replace(/\D/g, ''); el.value = d ? Number(d).toLocaleString('id-ID') : ''; });
  const setMoney = (el, n) => { el.value = n ? Number(n).toLocaleString('id-ID') : ''; };
  const store = { get: (k, d) => { try { return localStorage.getItem('fin_' + k) || d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('fin_' + k, v); } catch (e) {} } };

  function countUp(el, to, signed) {
    const from = el._v || 0;
    el._v = to;
    const render = (v) => { el.textContent = signed ? rpSigned(v) : rp(v); };
    if (reduceMotion || from === to) return render(to);
    const t0 = performance.now(), dur = 450;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      render(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step); else render(to);
    };
    requestAnimationFrame(step);
  }

  async function api(action, params, method) {
    const opts = { method: method || 'GET' };
    let url = API + '?action=' + action;
    if (method === 'POST') { opts.body = params; }
    else if (params) { url += '&' + new URLSearchParams(params).toString(); }
    const res = await fetch(url, opts);
    return res.json();
  }

  /* ---------- state ---------- */
  const state = {
    accounts: [],
    view: 'list',
    f: { account_id: 0, preset: 'all', from: '', to: '', client_id: 0, categories: [], direction: '' },
    data: null,
    newId: 0,
    dir: 'out',
    cat: '',
    file: null,
    existingReceipt: '',
    removeReceipt: false,
  };

  function presetRange(p) {
    const now = new Date(), y = now.getFullYear(), m = now.getMonth();
    switch (p) {
      case 'today': return [ymd(now), ymd(now)];
      case '7d': { const s = new Date(now); s.setDate(s.getDate() - 6); return [ymd(s), ymd(now)]; }
      case 'this_month': return [ymd(new Date(y, m, 1)), ymd(new Date(y, m + 1, 0))];
      case 'last_month': return [ymd(new Date(y, m - 1, 1)), ymd(new Date(y, m, 0))];
      case '30d': { const s = new Date(now); s.setDate(s.getDate() - 29); return [ymd(s), ymd(now)]; }
      case '3m': { const s = new Date(y, m - 3, now.getDate() + 1); return [ymd(s), ymd(now)]; }
      case '6m': { const s = new Date(y, m - 6, now.getDate() + 1); return [ymd(s), ymd(now)]; }
      case 'year': return [y + '-01-01', y + '-12-31'];
      case 'all': return ['', ''];
      default: return null;
    }
  }

  /* ---------- date range picker ---------- */
  const PRESETS = [['all', 'Semua waktu'], ['custom', 'Kustom'], ['today', 'Hari ini'], ['7d', '7 hari terakhir'], ['30d', '30 hari terakhir'], ['this_month', 'Bulan ini'], ['last_month', 'Bulan lalu'], ['3m', '3 bulan terakhir'], ['6m', '6 bulan terakhir'], ['year', 'Tahun ini']];
  const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const DOW = ['Mg', 'Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb'];
  const longDate = (s) => { if (!s) return '—'; const [y, m, d] = s.split('-').map(Number); return d + ' ' + MONTHS[m - 1] + ' ' + y; };
  const shortDate = (s) => { const [y, m, d] = s.split('-').map(Number); return d + ' ' + MONTHS[m - 1].slice(0, 3) + ' ' + y; };
  const viewOf = (s) => { const d = s ? s.split('-').map(Number) : null; const n = new Date(); return { y: d ? d[0] : n.getFullYear(), m: d ? d[1] - 1 : n.getMonth() }; };
  const R = { from: '', to: '', preset: 'all', vf: null, open: false, step: 0, drag: null, swipe: null, lastShift: 0 };
  const monthKey = (v) => v.y * 12 + v.m;
  const shiftView = (v, d) => { const k = monthKey(v) + d; return { y: Math.floor(k / 12), m: ((k % 12) + 12) % 12 }; };
  const todayStr = ymd(new Date());

  function rangeLabel() {
    const f = state.f;
    if (!f.from && !f.to) return 'Semua waktu';
    return shortDate(f.from) + ' – ' + shortDate(f.to || f.from);
  }
  function updateRangeLabel() { $('#range-label').textContent = rangeLabel(); }

  function calHtml(v, side) {
    const first = new Date(v.y, v.m, 1).getDay(), days = new Date(v.y, v.m + 1, 0).getDate();
    let cells = '<div class="fin-cal-dow">' + DOW.map((d) => `<span>${d}</span>`).join('') + '</div><div class="fin-cal-grid">';
    for (let i = 0; i < first; i++) cells += '<span></span>';
    for (let d = 1; d <= days; d++) {
      const s = v.y + '-' + String(v.m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      cells += `<button type="button" class="fin-day${s === todayStr ? ' is-today' : ''}" data-date="${s}"><span>${d}</span></button>`;
    }
    cells += '</div>';
    const prev = side === 'l' ? `<button type="button" class="fin-cal-nav" data-nav="-1" title="Bulan sebelumnya">‹</button>` : '<span class="fin-cal-nav ph"></span>';
    const next = side === 'r' ? `<button type="button" class="fin-cal-nav" data-nav="1" title="Bulan berikutnya">›</button>` : '<span class="fin-cal-nav ph"></span>';
    return `<div class="fin-cal"><div class="fin-cal-head">${prev}<span class="fin-cal-month">${MONTHS[v.m]} ${v.y}</span>${next}</div>${cells}</div>`;
  }

  function paintDays() {
    document.querySelectorAll('#range-pop .fin-day').forEach((b) => {
      const s = b.dataset.date, st = s === R.from, en = s === R.to;
      b.classList.toggle('in-range', !!(R.from && R.to && s > R.from && s < R.to));
      b.classList.toggle('is-start', st);
      b.classList.toggle('is-end', en);
      b.classList.toggle('has-range', (st || en) && R.from !== R.to);
    });
    const a = $('#rp-from'), b = $('#rp-to');
    if (a) { a.textContent = longDate(R.from); b.textContent = longDate(R.to); }
  }

  function renderCals(dir) {
    const box = $('#range-cals');
    box.dataset.slide = dir || '';
    box.innerHTML = calHtml(R.vf, 'l') + calHtml(shiftView(R.vf, 1), 'r');
    paintDays();
  }

  function renderPop() {
    const side = PRESETS.map(([k, l]) => `<button type="button" class="fin-rp-preset${R.preset === k ? ' active' : ''}" data-preset="${k}">${l}</button>`).join('');
    $('#range-pop').innerHTML = `<div class="fin-rp-side">${side}</div>
      <div class="fin-rp-main">
        <div class="fin-rp-top">
          <div class="fin-rp-input"><span id="rp-from"></span><i>→</i><span id="rp-to"></span></div>
          <div class="fin-rp-btns"><button type="button" class="fin-rp-link" data-act="clear">Hapus filter</button><button type="button" class="fin-rp-link muted" data-act="cancel">Batal</button><button type="button" class="fin-rp-apply" data-act="apply">Terapkan</button></div>
        </div>
        <div class="fin-rp-hint">Klik atau seret untuk memilih rentang · geser / panah untuk ganti bulan</div>
        <div class="fin-rp-cals" id="range-cals"></div>
      </div>`;
    renderCals('');
  }

  function shiftMonth(d) {
    R.vf = shiftView(R.vf, d);
    renderCals(d > 0 ? 'next' : 'prev');
  }

  function openRange() {
    R.from = state.f.from; R.to = state.f.to; R.preset = state.f.preset; R.step = 0; R.drag = null;
    R.vf = viewOf(R.from);
    renderPop();
    R.open = true;
    $('#range-pop').classList.add('open');
    $('#range-btn').classList.add('active');
  }
  function closeRange() { R.open = false; R.drag = null; $('#range-pop').classList.remove('open'); $('#range-btn').classList.remove('active'); }

  function setRange(a, b) { if (a <= b) { R.from = a; R.to = b; } else { R.from = b; R.to = a; } }
  const dayAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.closest ? el.closest('#range-pop .fin-day') : null; };

  function bindRange() {
    updateRangeLabel();
    const pop = $('#range-pop');
    $('#range-btn').addEventListener('click', () => (R.open ? closeRange() : openRange()));
    document.addEventListener('mousedown', (e) => { if (R.open && !e.target.closest('#fin-range')) closeRange(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && R.open) closeRange(); });

    // Drag-to-select (mouse & touch) + swipe on the calendar header area
    pop.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      const d = e.target.closest('.fin-day');
      if (!d) { if (e.target.closest('.fin-rp-cals') && !e.target.closest('[data-nav]')) R.swipe = { x: e.clientX }; return; }
      e.preventDefault();
      const s = d.dataset.date;
      R.preset = 'custom';
      if (R.step === 1) { setRange(R.from, s); R.step = 0; paintDays(); refreshPresetActive(); return; }
      R.from = s; R.to = s;
      R.drag = { anchor: s, moved: false };
      paintDays(); refreshPresetActive();
    });
    document.addEventListener('pointermove', (e) => {
      if (R.drag) {
        const d = dayAt(e.clientX, e.clientY);
        if (d) {
          const s = d.dataset.date;
          if (s !== R.drag.anchor) R.drag.moved = true;
          setRange(R.drag.anchor, s); paintDays();
        }
        // auto-slide to next/previous month when dragging near the edges
        const box = $('#range-cals');
        if (box) {
          const r = box.getBoundingClientRect(), now = Date.now();
          if (now - R.lastShift > 650) {
            if (e.clientX < r.left + 18) { R.lastShift = now; shiftMonth(-1); }
            else if (e.clientX > r.right - 18) { R.lastShift = now; shiftMonth(1); }
          }
        }
      } else if (R.swipe) {
        const dx = e.clientX - R.swipe.x;
        if (Math.abs(dx) > 50) { R.swipe = null; shiftMonth(dx < 0 ? 1 : -1); }
      }
    });
    const endDrag = () => {
      if (R.drag) { R.step = R.drag.moved ? 0 : 1; R.drag = null; }
      R.swipe = null;
    };
    document.addEventListener('pointerup', endDrag);
    document.addEventListener('pointercancel', endDrag);

    // Horizontal wheel / trackpad swipe
    pop.addEventListener('wheel', (e) => {
      if (!e.target.closest('.fin-rp-cals')) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 18) {
        e.preventDefault();
        const now = Date.now();
        if (now - R.lastShift > 350) { R.lastShift = now; shiftMonth(e.deltaX > 0 ? 1 : -1); }
      }
    }, { passive: false });

    pop.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-nav]');
      if (nav) return shiftMonth(Number(nav.dataset.nav));
      const p = e.target.closest('[data-preset]');
      if (p) {
        R.preset = p.dataset.preset; R.step = 0;
        const r = presetRange(R.preset);
        if (r) { R.from = r[0]; R.to = r[1]; R.vf = viewOf(R.from); }
        return renderPop();
      }
      const a = e.target.closest('[data-act]');
      if (!a) return;
      if (a.dataset.act === 'cancel') return closeRange();
      if (a.dataset.act === 'clear') { R.from = ''; R.to = ''; R.preset = 'all'; R.step = 0; return renderPop(); }
      if (a.dataset.act === 'apply') {
        if (!R.from !== !R.to) { R.from = R.from || R.to; R.to = R.to || R.from; }
        state.f.from = R.from; state.f.to = R.to; state.f.preset = R.preset;
        closeRange(); updateRangeLabel(); load();
      }
    });
  }

  function refreshPresetActive() {
    document.querySelectorAll('#range-pop .fin-rp-preset').forEach((b) => b.classList.toggle('active', b.dataset.preset === R.preset));
  }

  /* ---------- load & render ---------- */
  function queryParams() {
    const f = state.f, p = {};
    if (f.account_id) p.account_id = f.account_id;
    if (f.from) p.from = f.from;
    if (f.to) p.to = f.to;
    if (f.client_id) p.client_id = f.client_id;
    if (f.categories && f.categories.length) p.categories = JSON.stringify(f.categories);
    if (f.direction) p.direction = f.direction;
    return p;
  }

  function showSkeleton() {
    $('#fin-content').innerHTML = '<div class="fin-skel"></div>'.repeat(5);
  }

  async function load(keepScroll) {
    if (!state.data) showSkeleton();
    let res;
    try { res = await api('list', queryParams()); } catch (e) { toast('Gagal memuat data', 'danger'); return; }
    if (!res.success) { toast(res.message || 'Gagal memuat data', 'danger'); return; }
    state.data = res;
    if (res.categories) {
      CFG.categories = res.categories;
      syncCategoryFilter();
    }
    renderKpis();
    renderChart();
    renderContent();
  }

  /* ---------- interactive modern line chart ---------- */
  let finChart = null;
  const shortAxisRp = (v) => {
    const n = Math.abs(Number(v) || 0);
    if (n >= 1e9) return (v / 1e9).toFixed(1).replace(/\.0$/, '').replace('.', ',') + 'M';
    if (n >= 1e6) return (v / 1e6).toFixed(1).replace(/\.0$/, '').replace('.', ',') + 'jt';
    if (n >= 1e3) return Math.round(v / 1e3) + 'rb';
    return String(Math.round(v));
  };
  const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

  function buildSeries() {
    const rows = (state.data && state.data.transactions) || [];
    let sStr = state.f.from, eStr = state.f.to;
    if (!sStr || !eStr) {
      if (rows.length) {
        const dates = rows.map((r) => r.txn_date).sort();
        sStr = sStr || dates[0];
        eStr = eStr || dates[dates.length - 1];
        if (sStr === eStr) {
          const d0 = parseYmd(sStr), d1 = parseYmd(eStr);
          d0.setDate(d0.getDate() - 3); d1.setDate(d1.getDate() + 3);
          sStr = ymd(d0); eStr = ymd(d1);
        }
      } else {
        const now = new Date();
        sStr = ymd(new Date(now.getFullYear(), now.getMonth(), 1));
        eStr = ymd(new Date(now.getFullYear(), now.getMonth() + 1, 0));
      }
    }
    const dStart = parseYmd(sStr), dEnd = parseYmd(eStr);
    const span = Math.max(1, Math.round((dEnd - dStart) / 86400000) + 1);
    const buckets = [], map = new Map();

    if (span <= 45) {
      $('#chart-gran').textContent = 'Harian';
      for (let d = new Date(dStart); d <= dEnd; d.setDate(d.getDate() + 1)) {
        const k = ymd(d);
        const b = { key: k, label: d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3), full: d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(), in: 0, out: 0 };
        buckets.push(b); map.set(k, b);
      }
      rows.forEach((r) => { const b = map.get(r.txn_date); if (b) b[r.direction === 'in' ? 'in' : 'out'] += Number(r.amount) || 0; });
    } else if (span <= 150) {
      $('#chart-gran').textContent = 'Mingguan';
      for (let d = new Date(dStart); d <= dEnd; d.setDate(d.getDate() + 7)) {
        const wEnd = new Date(Math.min(dEnd.getTime(), d.getTime() + 6 * 86400000));
        const b = { start: ymd(d), end: ymd(wEnd), label: d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3), full: shortDate(ymd(d)) + ' – ' + shortDate(ymd(wEnd)), in: 0, out: 0 };
        buckets.push(b);
      }
      rows.forEach((r) => {
        for (let i = 0; i < buckets.length; i++) {
          if (r.txn_date >= buckets[i].start && r.txn_date <= buckets[i].end) {
            buckets[i][r.direction === 'in' ? 'in' : 'out'] += Number(r.amount) || 0; break;
          }
        }
      });
    } else {
      $('#chart-gran').textContent = 'Bulanan';
      const sameYr = dStart.getFullYear() === dEnd.getFullYear();
      for (let y = dStart.getFullYear(), m = dStart.getMonth(); y < dEnd.getFullYear() || (y === dEnd.getFullYear() && m <= dEnd.getMonth()); ) {
        const k = y + '-' + String(m + 1).padStart(2, '0');
        const b = { key: k, label: MONTHS[m].slice(0, 3) + (sameYr ? '' : " '" + String(y).slice(2)), full: MONTHS[m] + ' ' + y, in: 0, out: 0 };
        buckets.push(b); map.set(k, b);
        if (++m > 11) { m = 0; y++; }
      }
      rows.forEach((r) => { const b = map.get(r.txn_date.slice(0, 7)); if (b) b[r.direction === 'in' ? 'in' : 'out'] += Number(r.amount) || 0; });
    }
    return buckets;
  }

  function chartPalette() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark' || document.body.classList.contains('dark-mode');
    return {
      dark,
      inCol: dark ? '#34D399' : '#12B76A',
      outCol: dark ? '#F87171' : '#F04438',
      grid: dark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(148, 163, 184, 0.16)',
      tick: dark ? '#64748B' : '#94A3B8',
      guide: dark ? 'rgba(148, 163, 184, 0.28)' : 'rgba(100, 116, 139, 0.25)',
      tipBg: dark ? '#151B2B' : '#FFFFFF',
      tipTitle: dark ? '#F8FAFC' : '#0F172A',
      tipBody: dark ? '#CBD5E1' : '#334155',
      tipBorder: dark ? 'rgba(255,255,255,0.12)' : '#E2E8F0',
      ptBg: dark ? '#0F1523' : '#FFFFFF',
    };
  }

  const crosshairPlugin = {
    id: 'finCrosshair',
    afterDatasetsDraw(chart) {
      const act = chart.tooltip && chart.tooltip.getActiveElements && chart.tooltip.getActiveElements();
      if (!act || !act.length) return;
      const x = act[0].element.x, { top, bottom } = chart.chartArea, ctx = chart.ctx;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, top); ctx.lineTo(x, bottom);
      ctx.lineWidth = 1;
      ctx.strokeStyle = chartPalette().guide;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.restore();
    },
  };

  function makeGrad(ctx, area, hex, topAlpha) {
    const g = ctx.createLinearGradient(0, area.top, 0, area.bottom);
    const r = parseInt(hex.slice(1, 3), 16), gr = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    g.addColorStop(0, `rgba(${r},${gr},${b},${topAlpha})`);
    g.addColorStop(1, `rgba(${r},${gr},${b},0)`);
    return g;
  }

  function renderChart() {
    const canvas = $('#fin-line-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    const buckets = buildSeries();
    const pal = chartPalette();
    const labels = buckets.map((b) => b.label);
    const inArr = buckets.map((b) => b.in);
    const outArr = buckets.map((b) => b.out);
    const maxVal = Math.max(0, ...inArr, ...outArr);

    if (finChart) {
      finChart.$buckets = buckets;
      finChart.data.labels = labels;
      finChart.data.datasets[0].data = inArr;
      finChart.data.datasets[0].borderColor = pal.inCol;
      finChart.data.datasets[0].pointBorderColor = pal.inCol;
      finChart.data.datasets[0].pointBackgroundColor = pal.ptBg;
      finChart.data.datasets[0].pointHoverBackgroundColor = pal.inCol;
      finChart.data.datasets[1].data = outArr;
      finChart.data.datasets[1].borderColor = pal.outCol;
      finChart.data.datasets[1].pointBorderColor = pal.outCol;
      finChart.data.datasets[1].pointBackgroundColor = pal.ptBg;
      finChart.data.datasets[1].pointHoverBackgroundColor = pal.outCol;
      finChart.options.scales.x.ticks.color = pal.tick;
      finChart.options.scales.y.ticks.color = pal.tick;
      finChart.options.scales.y.grid.color = pal.grid;
      finChart.options.scales.y.suggestedMax = maxVal > 0 ? maxVal * 1.15 : 1000000;
      const tp = finChart.options.plugins.tooltip;
      tp.backgroundColor = pal.tipBg; tp.titleColor = pal.tipTitle; tp.bodyColor = pal.tipBody; tp.borderColor = pal.tipBorder;
      finChart.update(reduceMotion ? 'none' : undefined);
      return;
    }

    finChart = new Chart(canvas, {
      type: 'line',
      plugins: [crosshairPlugin],
      data: {
        labels,
        datasets: [
          {
            label: 'Masuk',
            data: inArr,
            borderColor: pal.inCol,
            backgroundColor: (c) => (c.chart.chartArea ? makeGrad(c.chart.ctx, c.chart.chartArea, chartPalette().inCol, 0.24) : 'transparent'),
            borderWidth: 2.3,
            fill: true,
            tension: 0.42,
            pointRadius: 0,
            pointHitRadius: 16,
            pointHoverRadius: 5,
            pointBackgroundColor: pal.ptBg,
            pointBorderColor: pal.inCol,
            pointHoverBackgroundColor: pal.inCol,
            pointHoverBorderColor: '#FFFFFF',
            pointHoverBorderWidth: 2,
          },
          {
            label: 'Keluar',
            data: outArr,
            borderColor: pal.outCol,
            backgroundColor: (c) => (c.chart.chartArea ? makeGrad(c.chart.ctx, c.chart.chartArea, chartPalette().outCol, 0.20) : 'transparent'),
            borderWidth: 2.3,
            fill: true,
            tension: 0.42,
            pointRadius: 0,
            pointHitRadius: 16,
            pointHoverRadius: 5,
            pointBackgroundColor: pal.ptBg,
            pointBorderColor: pal.outCol,
            pointHoverBackgroundColor: pal.outCol,
            pointHoverBorderColor: '#FFFFFF',
            pointHoverBorderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: reduceMotion ? false : { duration: 520, easing: 'easeOutQuart' },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: pal.tipBg,
            titleColor: pal.tipTitle,
            bodyColor: pal.tipBody,
            borderColor: pal.tipBorder,
            borderWidth: 1,
            padding: 10,
            boxPadding: 5,
            usePointStyle: true,
            cornerRadius: 10,
            titleFont: { family: 'Inter, sans-serif', size: 11.5, weight: '700' },
            bodyFont: { family: 'Inter, sans-serif', size: 11.5, weight: '600' },
            footerFont: { family: 'Inter, sans-serif', size: 11, weight: '600' },
            footerColor: pal.tick,
            callbacks: {
              title: (items) => {
                const b = finChart && finChart.$buckets && finChart.$buckets[items[0].dataIndex];
                return b ? b.full : items[0].label;
              },
              label: (ctx) => ` ${ctx.dataset.label}: ${rp(ctx.raw)}`,
              footer: (items) => {
                if (items.length < 2) return '';
                const b = finChart && finChart.$buckets && finChart.$buckets[items[0].dataIndex];
                if (!b) return '';
                const net = b.in - b.out;
                return `Net: ${net >= 0 ? '+' : '−'}${rp(net)}`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { color: pal.tick, maxRotation: 0, autoSkip: true, maxTicksLimit: 6, font: { size: 10.5, weight: '500' } },
          },
          y: {
            beginAtZero: true,
            suggestedMax: maxVal > 0 ? maxVal * 1.15 : 1000000,
            border: { display: false, dash: [3, 3] },
            grid: { color: pal.grid, tickLength: 0 },
            ticks: { color: pal.tick, maxTicksLimit: 4, padding: 6, font: { size: 10.5, weight: '500' }, callback: shortAxisRp },
          },
        },
      },
    });
    finChart.$buckets = buckets;
  }

  function bindChart() {
    const leg = $('#chart-legend');
    if (leg) {
      leg.addEventListener('click', (e) => {
        const b = e.target.closest('[data-ds]');
        if (!b || !finChart) return;
        const idx = Number(b.dataset.ds);
        const vis = finChart.isDatasetVisible(idx);
        finChart.setDatasetVisibility(idx, !vis);
        b.classList.toggle('active', !vis);
        finChart.update();
      });
    }
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(() => { if (finChart && state.data) renderChart(); })
        .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    }
  }

  function renderKpis() {
    const s = state.data.summary, rows = state.data.transactions;
    countUp($('#kpi-in'), s.in);
    countUp($('#kpi-out'), s.out);
    countUp($('#kpi-bal'), s.balance, true);
    const cIn = rows.filter((r) => r.direction === 'in').length, cOut = rows.length - cIn;
    $('#kpi-in-sub').textContent = cIn + ' transaksi';
    $('#kpi-out-sub').textContent = cOut + ' transaksi';
    $('#kpi-bal-sub').textContent = 'Net periode ' + (s.net >= 0 ? '+' : '−') + rp(s.net);
  }

  function renderContent() {
    const box = $('#fin-content');
    box.classList.remove('fin-swap'); void box.offsetWidth; box.classList.add('fin-swap');
    box.innerHTML = state.view === 'client' ? clientHtml() : listHtml();
    if (state.view === 'client') {
      requestAnimationFrame(() => requestAnimationFrame(() => $$('.fin-bar i', box).forEach((b) => { b.style.width = b.dataset.w + '%'; })));
    }
    if (state.newId) setTimeout(() => { state.newId = 0; }, 1800);
  }

  function listHtml() {
    const rows = state.data.transactions;
    if (!rows.length) return `<div class="fin-empty">${I.empty}<div>Belum ada transaksi</div></div>`;
    return rows.map((r, i) => {
      const isFee = !!r.parent_id;
      const dir = r.direction;
      const extra = [];
      if (r.charge_type) {
        const fee = Number(r.fee_amount) || 0;
        extra.push(r.charge_type === 'OUR' ? `OUR · biaya ${rp(fee)}` : `BEN · diterima ${rp(Number(r.amount) - fee)}`);
      }
      if (r.tax_type && CFG.taxTypes[r.tax_type]) extra.push(`${CFG.taxTypes[r.tax_type].label} ${Number(r.tax_rate)}%`);
      const meta = [r.category, r.client_name].filter(Boolean).map(esc);
      const metaHtml = meta.join(' · ') + (extra.length ? (meta.length ? ' · ' : '') + `<b>${esc(extra.join(' · '))}</b>` : '') + `<span class="fin-mdate"> · ${fmtDate(r.txn_date)}</span>`;
      const title = r.description || r.category || (dir === 'in' ? 'Pemasukan' : 'Pengeluaran');
      const clip = r.receipt_file ? `<span class="fin-clip">${I.clip}</span>` : '';
      const actions = isFee ? '' : `<div class="fin-actions">
          ${r.receipt_file ? `<a class="fin-act" href="assets/uploads/receipts/${encodeURIComponent(r.receipt_file)}" target="_blank" rel="noopener" title="Lihat bukti">${I.clip}</a>` : ''}
          <button type="button" class="fin-act" data-edit="${r.id}" title="Edit">${I.edit}</button>
          <button type="button" class="fin-act danger" data-del="${r.id}" title="Hapus">${I.trash}</button>
        </div>`;
      return `<div class="fin-row${state.newId == r.id ? ' is-new' : ''}" style="--i:${Math.min(i, 20)}" data-id="${r.id}">
        <span class="fin-ico ${isFee ? 'fee' : dir}">${isFee ? I.fee : I[dir]}</span>
        <div style="min-width:0"><div class="fin-title">${esc(title)}${clip}</div><div class="fin-meta">${metaHtml}</div></div>
        <div class="fin-date">${fmtDate(r.txn_date)}<small>${esc(r.account_name || '')}</small></div>
        <div class="fin-amt ${dir}">${dir === 'in' ? '+' : '−'}${rp(r.amount)}</div>
        ${actions}
      </div>`;
    }).join('');
  }

  function clientHtml() {
    const list = state.data.per_client;
    if (!list.length) return `<div class="fin-empty">${I.empty}<div>Belum ada transaksi</div></div>`;
    const max = Math.max(...list.map((c) => c.in + c.out), 1);
    return list.map((c, i) => {
      const net = c.in - c.out;
      return `<div class="fin-client" style="--i:${Math.min(i, 20)}" data-client="${c.client_id || -1}">
        <div class="fin-client-head"><span class="fin-client-name">${esc(c.name)}</span>
          <span class="fin-client-net" style="color:var(--${net >= 0 ? 'fin-in' : 'fin-out'})">${net >= 0 ? '+' : '−'}${rp(net)}</span></div>
        <div class="fin-bar"><i class="in" data-w="${(c.in / max * 100).toFixed(1)}"></i><i class="out" data-w="${(c.out / max * 100).toFixed(1)}"></i></div>
        <div class="fin-client-foot"><span class="in">+${rp(c.in)}</span><span class="out">−${rp(c.out)}</span><span>${c.count} transaksi</span></div>
      </div>`;
    }).join('');
  }

  /* ---------- filters ---------- */
  function syncFilterInputs() {
    updateRangeLabel();
    $('#f-client-filter').value = String(state.f.client_id);
    syncCategoryFilter();
    $('#f-account-filter').value = String(state.f.account_id);
  }

  function bindFilters() {
    $('#f-account-filter').addEventListener('change', (e) => { state.f.account_id = Number(e.target.value); load(); });
    $('#f-client-filter').addEventListener('change', (e) => { state.f.client_id = Number(e.target.value); load(); });
    bindCategoryFilter();
    $('#f-dir-filter').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      $$('#f-dir-filter button').forEach((x) => x.classList.toggle('active', x === b));
      state.f.direction = b.dataset.v; load();
    });
    $('#f-view').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      $$('#f-view button').forEach((x) => x.classList.toggle('active', x === b));
      state.view = b.dataset.v; if (state.data) renderContent();
    });
    if (window.FIN_PDF) {
      window.FIN_PDF.bindMenu('#fin-export', {
        csv: () => { window.location.href = API + '?action=export_csv&' + new URLSearchParams(queryParams()).toString(); },
        receipts: async () => {
          const rows = (state.data && state.data.transactions) || [];
          if (!rows.some((r) => r.receipt_file)) {
            return toast('Tidak ada bukti transaksi pada filter ini', 'warning');
          }
          toast('Menyiapkan arsip bukti (.zip)...', 'info');
          try {
            const res = await fetch(API + '?action=export_receipts&' + new URLSearchParams(queryParams()).toString());
            const ct = res.headers.get('content-type') || '';
            if (ct.includes('application/json')) {
              const j = await res.json();
              return toast(j.message || 'Gagal mengunduh bukti', 'warning');
            }
            if (!res.ok) throw new Error('Gagal mengunduh arsip');
            const blob = await res.blob();
            const a = document.createElement('a');
            const url = URL.createObjectURL(blob);
            const catSlug = state.f.categories.length === 1 ? ('_' + state.f.categories[0].replace(/[^a-zA-Z0-9_-]+/g, '_')) : '';
            a.href = url;
            a.download = `bukti_transaksi${catSlug}_${ymd(new Date())}.zip`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            toast('Arsip bukti berhasil diunduh', 'success');
          } catch (err) {
            toast(err.message || 'Gagal mengunduh bukti', 'danger');
          }
        },
        'receipts-pdf': () => {
          const accSel = $('#f-account-filter'), cliSel = $('#f-client-filter');
          const catSlug = state.f.categories.length === 1 ? ('_' + state.f.categories[0].replace(/[^a-zA-Z0-9_-]+/g, '_')) : '';
          window.FIN_PDF.receipts({
            data: state.data,
            periodLabel: rangeLabel(),
            periodSlug: ((state.f.from && state.f.to) ? (state.f.from + '_' + state.f.to) : 'semua') + catSlug,
            accountLabel: accSel && accSel.selectedOptions[0] ? accSel.selectedOptions[0].textContent : 'Semua rekening',
            clientLabel: state.f.client_id ? (cliSel && cliSel.selectedOptions[0] ? cliSel.selectedOptions[0].textContent : '') : '',
            categoryLabel: state.f.categories.length ? state.f.categories.join(', ') : '',
            dirLabel: state.f.direction === 'in' ? 'Masuk saja' : state.f.direction === 'out' ? 'Keluar saja' : '',
          });
        },
        pdf: () => {
          const accSel = $('#f-account-filter'), cliSel = $('#f-client-filter');
          window.FIN_PDF.cashflow({
            data: state.data,
            taxTypes: CFG.taxTypes,
            view: state.view,
            periodLabel: rangeLabel(),
            periodSlug: (state.f.from && state.f.to) ? (state.f.from + '_' + state.f.to) : 'semua',
            accountLabel: accSel && accSel.selectedOptions[0] ? accSel.selectedOptions[0].textContent : 'Semua rekening',
            clientLabel: state.f.client_id ? (cliSel && cliSel.selectedOptions[0] ? cliSel.selectedOptions[0].textContent : '') : '',
            categoryLabel: state.f.categories.length ? state.f.categories.join(', ') : '',
            dirLabel: state.f.direction === 'in' ? 'Masuk saja' : state.f.direction === 'out' ? 'Keluar saja' : '',
          });
        },
      });
    }

    $('#fin-content').addEventListener('click', (e) => {
      const ed = e.target.closest('[data-edit]'); if (ed) return openTxn(Number(ed.dataset.edit));
      const dl = e.target.closest('[data-del]'); if (dl) return deleteTxn(Number(dl.dataset.del), dl.closest('.fin-row'));
      const cl = e.target.closest('[data-client]');
      if (cl) {
        state.f.client_id = Number(cl.dataset.client);
        state.view = 'list';
        $$('#f-view button').forEach((x) => x.classList.toggle('active', x.dataset.v === 'list'));
        syncFilterInputs(); load();
      }
    });
  }

  /* ---------- drawers ---------- */
  ['#fin-overlay', '#fin-drawer', '#fin-acc-drawer', '#fin-dialog'].forEach((s) => {
    const el = $(s);
    if (el && el.parentNode !== document.body) document.body.appendChild(el);
  });
  const overlay = $('#fin-overlay');
  function openDrawer(el) { overlay.classList.add('open'); el.classList.add('open'); el.setAttribute('aria-hidden', 'false'); }
  function closeDrawers() {
    overlay.classList.remove('open');
    $$('.fin-drawer').forEach((d) => { d.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); });
  }
  overlay.addEventListener('click', closeDrawers);
  $$('[data-close]').forEach((b) => b.addEventListener('click', closeDrawers));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeDrawers(); $('#fin-dialog').classList.remove('open'); } });

  function confirmDialog(title, text, ok) {
    return new Promise((resolve) => {
      const d = $('#fin-dialog');
      $('#dlg-title').textContent = title; $('#dlg-text').textContent = text; $('#dlg-ok').textContent = ok || 'Hapus';
      d.classList.add('open');
      const done = (v) => { d.classList.remove('open'); $('#dlg-ok').onclick = $('#dlg-cancel').onclick = null; resolve(v); };
      $('#dlg-ok').onclick = () => done(true);
      $('#dlg-cancel').onclick = () => done(false);
    });
  }

  /* ---------- transaction form ---------- */
  function fillAccountSelects() {
    const opts = state.accounts.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join('');
    $('#f-account').innerHTML = opts;
    $('#f-account-filter').innerHTML = '<option value="0">Semua rekening</option>' + opts;
    $('#f-account-filter').value = String(state.f.account_id);
  }

  function updateCategoryLabel() {
    const lbl = $('#catf-label'), btn = $('#catf-btn');
    if (!lbl || !btn) return;
    const sel = state.f.categories;
    if (!sel.length) lbl.textContent = 'Semua kategori';
    else if (sel.length === 1) lbl.textContent = sel[0];
    else lbl.textContent = sel.length + ' kategori';
    btn.classList.toggle('has-val', sel.length > 0);
  }

  function renderCategoryPop() {
    const pop = $('#catf-pop');
    if (!pop) return;
    const all = (CFG.categories && CFG.categories.all) || [];
    const selected = state.f.categories;
    if (!all.length) {
      pop.innerHTML = '<div class="fin-catf-empty">Belum ada kategori</div>';
      return;
    }
    const chkSvg = ico('<polyline points="20 6 9 17 4 12"/>', 12, 3);
    const items = all.map((c) => {
      const on = selected.includes(c);
      return `<button type="button" class="fin-catf-item${on ? ' on' : ''}" data-cat="${esc(c)}" role="checkbox" aria-checked="${on ? 'true' : 'false'}">
        <span class="fin-chk">${chkSvg}</span>
        <span class="fin-catf-name">${esc(c)}</span>
      </button>`;
    }).join('');
    pop.innerHTML = `<div class="fin-catf-head">
        <span>Pilih kategori</span>
        ${selected.length ? '<button type="button" class="fin-catf-reset" data-cat-reset>Reset</button>' : ''}
      </div>
      <div class="fin-catf-list">${items}</div>`;
  }

  function syncCategoryFilter() {
    const all = (CFG.categories && CFG.categories.all) || [];
    state.f.categories = state.f.categories.filter((c) => all.includes(c));
    updateCategoryLabel();
    if ($('#catf-pop') && $('#catf-pop').classList.contains('open')) renderCategoryPop();
  }

  function bindCategoryFilter() {
    const wrap = $('#fin-cat-filter'), btn = $('#catf-btn'), pop = $('#catf-pop');
    if (!wrap || !btn || !pop) return;
    const close = () => { pop.classList.remove('open'); btn.classList.remove('active'); };
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = !pop.classList.contains('open');
      if (open) renderCategoryPop();
      pop.classList.toggle('open', open);
      btn.classList.toggle('active', open);
    });
    document.addEventListener('mousedown', (e) => { if (pop.classList.contains('open') && !wrap.contains(e.target)) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && pop.classList.contains('open')) close(); });
    pop.addEventListener('click', (e) => {
      if (e.target.closest('[data-cat-reset]')) {
        state.f.categories = [];
        updateCategoryLabel();
        renderCategoryPop();
        load();
        return;
      }
      const item = e.target.closest('[data-cat]');
      if (!item) return;
      const cat = item.dataset.cat;
      const idx = state.f.categories.indexOf(cat);
      if (idx >= 0) state.f.categories.splice(idx, 1);
      else state.f.categories.push(cat);
      updateCategoryLabel();
      renderCategoryPop();
      load();
    });
  }

  function renderCats() {
    const box = $('#f-cats');
    const list = (CFG.categories && CFG.categories[state.dir]) || [];
    if (!list.length) { box.style.display = 'none'; box.innerHTML = ''; return; }
    box.style.display = '';
    const cur = (state.cat || '').trim().toLowerCase();
    box.innerHTML = list.map((c) => `<button type="button" class="fin-chip${c.toLowerCase() === cur ? ' active' : ''}" data-v="${esc(c)}">${esc(c)}</button>`).join('');
  }

  function setDir(d) {
    state.dir = d;
    $$('#f-dir button').forEach((b) => b.classList.toggle('active', b.dataset.v === d));
    renderCats();
    const kop = $('#kopra-wrap');
    kop.style.display = d === 'out' ? '' : 'none';
    if (d !== 'out') { $('#f-charge').value = ''; }
    syncKopraVisibility();
    updateHints();
  }

  function syncKopraVisibility() {
    const ch = $('#f-charge').value;
    $('#kopra-fields').style.display = (state.dir === 'out' && (ch === 'OUR' || ch === 'BEN')) ? '' : 'none';
  }

  function setOpt(id, on) { $('#' + id).classList.toggle('on', !!on); updateHints(); }

  function updateHints() {
    const amt = moneyVal($('#f-amount')), fee = moneyVal($('#f-fee'));
    const ch = $('#f-charge').value;
    if (ch === 'OUR' || ch === 'BEN') {
      $('#kopra-hint').innerHTML = ch === 'OUR'
        ? `Total debit <b>${rp(amt + fee)}</b> · biaya dicatat sebagai baris terpisah`
        : `Penerima menerima <b>${rp(Math.max(0, amt - fee))}</b> · biaya ditanggung penerima`;
    }
    const tt = CFG.taxTypes[$('#f-taxtype').value] || { rate: 0 };
    const rate = parseFloat(($('#f-taxrate').value || '').replace(',', '.'));
    const r = isNaN(rate) ? tt.rate : rate;
    $('#tax-hint').innerHTML = `Pajak <b>${rp(amt * r / 100)}</b> (${r}% dari nominal)`;
  }

  function setFile(file) {
    state.file = file || null;
    const thumb = $('#drop-thumb'), name = $('#drop-name'), rm = $('#drop-rm');
    if (file) {
      name.textContent = file.name; rm.style.display = '';
      thumb.innerHTML = file.type.startsWith('image/') ? `<img src="${URL.createObjectURL(file)}" alt="">` : I.file;
    } else if (state.existingReceipt && !state.removeReceipt) {
      name.textContent = state.existingReceipt; rm.style.display = '';
      thumb.innerHTML = /\.pdf$/i.test(state.existingReceipt) ? I.file : `<img src="assets/uploads/receipts/${encodeURIComponent(state.existingReceipt)}" alt="">`;
    } else {
      name.textContent = 'Klik, tarik, atau Ctrl+V gambar'; rm.style.display = 'none'; thumb.innerHTML = I.clip.replace('width="14" height="14"', 'width="20" height="20"');
    }
  }

  function clipBlobToFile(blob) {
    const mime = (blob && blob.type) || 'image/png';
    const ext = mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : mime === 'application/pdf' ? 'pdf' : 'png';
    const d = new Date();
    const stamp = String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0') + String(d.getSeconds()).padStart(2, '0');
    return new File([blob], `paste_${stamp}.${ext}`, { type: mime });
  }

  function applyPastedBlob(blob) {
    const f = clipBlobToFile(blob);
    state.removeReceipt = false;
    setFile(f);
    const drop = $('#f-drop');
    drop.classList.add('drag');
    setTimeout(() => drop.classList.remove('drag'), 320);
    toast('Gambar ditempel dari clipboard', 'success');
  }

  function resetForm() {
    $('#fin-form').reset();
    $('#f-id') && ($('#f-id').value = '');
    state.cat = ''; state.file = null; state.existingReceipt = ''; state.removeReceipt = false;
    $('#f-taxrate').value = '';
    $('#f-charge').value = '';
    $('#opt-tax').classList.remove('on');
    syncKopraVisibility();
    setFile(null);
  }

  function newTxn() {
    resetForm();
    state._editId = 0;
    $('#drawer-title').textContent = 'Transaksi baru';
    $('#f-date').value = store.get('date', ymd(new Date()));
    const accId = Number(store.get('account', 0)) || (state.accounts[0] && state.accounts[0].id);
    if (accId) $('#f-account').value = String(accId);
    setDir('out');
    openDrawer($('#fin-drawer'));
    setTimeout(() => $('#f-amount').focus(), 320);
  }

  async function openTxn(id) {
    const res = await api('txn_get', { id });
    if (!res.success) return toast(res.message, 'danger');
    const t = res.transaction;
    resetForm();
    state._editId = id;
    $('#drawer-title').textContent = 'Edit transaksi';
    $('#f-date').value = t.txn_date;
    $('#f-account').value = String(t.account_id);
    $('#f-client').value = String(t.client_id || 0);
    $('#f-desc').value = t.description || '';
    setMoney($('#f-amount'), Number(t.amount));
    state.cat = t.category || '';
    $('#f-cat').value = state.cat;
    setDir(t.direction === 'in' ? 'in' : 'out');
    if (t.charge_type) {
      $('#f-charge').value = t.charge_type;
      setMoney($('#f-fee'), Number(t.fee_amount));
      syncKopraVisibility();
    }
    if (t.tax_type) {
      setOpt('opt-tax', true);
      $('#f-taxtype').value = t.tax_type;
      $('#f-taxrate').value = String(Number(t.tax_rate)).replace('.', ',');
    }
    state.existingReceipt = t.receipt_file || '';
    setFile(null);
    updateHints();
    openDrawer($('#fin-drawer'));
  }

  async function saveTxn(e) {
    e.preventDefault();
    const amount = moneyVal($('#f-amount'));
    if (amount <= 0) { toast('Nominal wajib diisi', 'warning'); $('#f-amount').focus(); return; }
    const fd = new FormData();
    if (state._editId) fd.append('id', state._editId);
    fd.append('account_id', $('#f-account').value);
    fd.append('direction', state.dir);
    fd.append('amount', amount);
    fd.append('txn_date', $('#f-date').value);
    fd.append('category', ($('#f-cat').value || '').trim());
    fd.append('client_id', $('#f-client').value);
    fd.append('description', $('#f-desc').value.trim());
    const ch = $('#f-charge').value;
    if (state.dir === 'out' && (ch === 'OUR' || ch === 'BEN')) {
      fd.append('charge_type', ch);
      fd.append('fee_amount', moneyVal($('#f-fee')));
    }
    if ($('#opt-tax').classList.contains('on')) {
      fd.append('tax_type', $('#f-taxtype').value);
      fd.append('tax_rate', ($('#f-taxrate').value || '').replace(',', '.'));
    }
    if (state.file) fd.append('receipt_file', state.file);
    if (state.removeReceipt) fd.append('remove_receipt', '1');

    const btn = $('#btn-save'); btn.disabled = true;
    try {
      const res = await api('txn_save', fd, 'POST');
      if (!res.success) throw new Error(res.message || 'Gagal menyimpan');
      store.set('account', $('#f-account').value); store.set('date', $('#f-date').value);
      state.newId = res.id;
      closeDrawers();
      toast('Tersimpan', 'success');
      await refreshAccounts();
      await load();
    } catch (err) { toast(err.message, 'danger'); }
    btn.disabled = false;
  }

  async function deleteTxn(id, rowEl) {
    if (!await confirmDialog('Hapus transaksi?', 'Transaksi ini akan dihapus dari cashflow.')) return;
    const fd = new FormData(); fd.append('id', id);
    const res = await api('txn_delete', fd, 'POST');
    if (!res.success) return toast(res.message, 'danger');
    if (rowEl) { rowEl.classList.add('is-leaving'); await new Promise((r) => setTimeout(r, reduceMotion ? 0 : 260)); }
    await refreshAccounts();
    load();
  }

  function bindForm() {
    $('#btn-add').addEventListener('click', newTxn);
    $('#fin-form').addEventListener('submit', saveTxn);
    $('#f-dir').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setDir(b.dataset.v); });
    $('#f-cat').addEventListener('input', (e) => {
      state.cat = e.target.value.trim();
      const cur = state.cat.toLowerCase();
      $$('#f-cats .fin-chip').forEach((c) => c.classList.toggle('active', c.dataset.v.toLowerCase() === cur));
    });
    $('#f-cats').addEventListener('click', (e) => {
      const b = e.target.closest('.fin-chip'); if (!b) return;
      const same = (state.cat || '').trim().toLowerCase() === b.dataset.v.toLowerCase();
      state.cat = same ? '' : b.dataset.v;
      $('#f-cat').value = state.cat;
      renderCats();
    });
    $('#f-charge').addEventListener('change', () => {
      syncKopraVisibility();
      updateHints();
      if ($('#f-charge').value) setTimeout(() => $('#f-fee').focus(), 40);
    });
    $$('[data-toggle]').forEach((h) => h.addEventListener('click', () => {
      const el = $('#' + h.dataset.toggle);
      const on = el.classList.toggle('on');
      updateHints();
      if (on) setTimeout(() => el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' }), 200);
    }));
    bindMoney($('#f-amount')); bindMoney($('#f-fee')); bindMoney($('#a-open'));
    ['#f-amount', '#f-fee', '#f-taxrate'].forEach((s) => $(s).addEventListener('input', updateHints));
    $('#f-taxtype').addEventListener('change', () => { $('#f-taxrate').value = ''; $('#f-taxrate').placeholder = String(CFG.taxTypes[$('#f-taxtype').value].rate).replace('.', ','); updateHints(); });
    $('#f-taxrate').placeholder = String(CFG.taxTypes[$('#f-taxtype').value].rate).replace('.', ',');

    const drop = $('#f-drop'), input = $('#f-file');
    drop.addEventListener('click', (e) => { if (!e.target.closest('.rm')) input.click(); });
    input.addEventListener('change', () => { if (input.files[0]) { state.removeReceipt = false; setFile(input.files[0]); } });
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('drag'); }));
    drop.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (f) { state.removeReceipt = false; setFile(f); } });
    $('#drop-rm').addEventListener('click', (e) => {
      e.stopPropagation(); input.value = '';
      if (state.file) { state.file = null; } else { state.removeReceipt = true; }
      setFile(null);
    });
    $('#drop-paste').addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!navigator.clipboard || !navigator.clipboard.read) return toast('Tekan Ctrl+V untuk menempel gambar', 'info');
      try {
        const items = await navigator.clipboard.read();
        for (const it of items) {
          const imgType = it.types.find((t) => t.startsWith('image/'));
          if (imgType) return applyPastedBlob(await it.getType(imgType));
        }
        toast('Tidak ada gambar di clipboard', 'warning');
      } catch (_) {
        toast('Tekan Ctrl+V langsung untuk menempel gambar', 'info');
      }
    });
    document.addEventListener('paste', (e) => {
      if (!$('#fin-drawer').classList.contains('open')) return;
      const cd = e.clipboardData;
      if (!cd) return;
      const items = Array.from(cd.items || []);
      const imgItem = items.find((i) => i.kind === 'file' && (i.type.startsWith('image/') || i.type === 'application/pdf'));
      const blob = imgItem ? imgItem.getAsFile() : Array.from(cd.files || []).find((f) => f.type.startsWith('image/') || f.type === 'application/pdf');
      if (!blob) return;
      e.preventDefault();
      applyPastedBlob(blob);
    });
  }

  /* ---------- accounts ---------- */
  async function refreshAccounts() {
    const res = await api('accounts');
    if (res.success) { state.accounts = res.accounts; fillAccountSelects(); if ($('#fin-acc-drawer').classList.contains('open')) renderAccounts(); }
  }

  const typeIcon = (t) => I[t] || I.bank;

  function renderAccounts() {
    $('#acc-form').style.display = 'none';
    const list = $('#acc-list'); list.style.display = '';
    $('#acc-title').textContent = 'Rekening';
    list.innerHTML = state.accounts.map((a, i) => `
      <div class="fin-acc" style="--i:${i}">
        <span class="fin-acc-ico">${typeIcon(a.type)}</span>
        <div class="fin-acc-main">
          <div class="fin-acc-name">${esc(a.name)}${Number(a.is_ads) ? `<span class="fin-star" title="Saldo Ads">${I.star}</span>` : ''}</div>
          <div class="fin-acc-info">${esc(a.account_info || (a.type === 'cash' ? 'Kas' : a.type === 'ewallet' ? 'E-wallet' : 'Bank'))}</div>
        </div>
        <div class="fin-acc-bal">${rpSigned(a.balance)}</div>
        <div style="display:flex;gap:2px">
          <button type="button" class="fin-act" data-acc-edit="${a.id}" title="Edit">${I.edit}</button>
          <button type="button" class="fin-act danger" data-acc-del="${a.id}" title="Hapus">${I.trash}</button>
        </div>
      </div>`).join('');
  }

  function openAccForm(acc) {
    $('#acc-list').style.display = 'none';
    $('#acc-form').style.display = '';
    $('#acc-title').textContent = acc ? 'Edit rekening' : 'Rekening baru';
    $('#a-id').value = acc ? acc.id : '';
    $('#a-name').value = acc ? acc.name : '';
    $('#a-info').value = acc ? (acc.account_info || '') : '';
    setMoney($('#a-open'), acc ? Number(acc.opening_balance) : 0);
    $$('#a-type .fin-chip').forEach((c) => c.classList.toggle('active', c.dataset.v === (acc ? acc.type : 'bank')));
    $('#opt-ads').classList.toggle('on', !!(acc && Number(acc.is_ads)));
    setTimeout(() => $('#a-name').focus(), 50);
  }

  function bindAccounts() {
    $('#btn-accounts').addEventListener('click', async () => { await refreshAccounts(); renderAccounts(); openDrawer($('#fin-acc-drawer')); });
    $('#acc-add').addEventListener('click', () => openAccForm(null));
    $('#acc-cancel').addEventListener('click', renderAccounts);
    $('#a-type').addEventListener('click', (e) => { const b = e.target.closest('.fin-chip'); if (b) $$('#a-type .fin-chip').forEach((c) => c.classList.toggle('active', c === b)); });
    $('#acc-list').addEventListener('click', async (e) => {
      const ed = e.target.closest('[data-acc-edit]');
      if (ed) return openAccForm(state.accounts.find((a) => a.id == ed.dataset.accEdit));
      const dl = e.target.closest('[data-acc-del]');
      if (dl) {
        if (!await confirmDialog('Hapus rekening?', 'Rekening yang masih punya transaksi tidak bisa dihapus.')) return;
        const fd = new FormData(); fd.append('id', dl.dataset.accDel);
        const res = await api('account_delete', fd, 'POST');
        if (!res.success) return toast(res.message, 'danger');
        if (state.f.account_id == dl.dataset.accDel) { state.f.account_id = 0; }
        await refreshAccounts(); syncFilterInputs(); load();
      }
    });
    $('#acc-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData();
      fd.append('id', $('#a-id').value);
      fd.append('name', $('#a-name').value.trim());
      fd.append('type', $('#a-type .fin-chip.active').dataset.v);
      fd.append('account_info', $('#a-info').value.trim());
      fd.append('opening_balance', moneyVal($('#a-open')));
      if ($('#opt-ads').classList.contains('on')) fd.append('is_ads', '1');
      const res = await api('account_save', fd, 'POST');
      if (!res.success) return toast(res.message, 'danger');
      toast('Rekening tersimpan', 'success');
      await refreshAccounts(); renderAccounts(); syncFilterInputs(); load();
    });
  }

  /* ---------- init ---------- */
  async function init() {
    bindFilters(); bindRange(); bindChart(); bindForm(); bindAccounts();
    await refreshAccounts();
    syncFilterInputs();
    load();
  }
  init();
})();
