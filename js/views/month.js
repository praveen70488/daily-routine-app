/* views/month.js — Excel-like grid: routine items (rows, grouped by section) × days (columns).
   v1.3: three periods — Week, Month, Custom range (start → end date). Route stays #month. */
(function () {
  const DR = window.DR;
  const { h } = DR;
  // let ym = null; // {y, m}   (v1.2: month only)
  let anchor = '';  // a date inside the shown week/month

  const ui = () => DR.store.local.ui;
  const saveUi = () => DR.store.persistLocal();

  // Returns { keys, title, prev(), next() } for the chosen period.
  function period(t) {
    const mode = ui().gridMode;
    if (!anchor) anchor = t;
    if (mode === 'week') {
      const start = DR.weekStartKey(anchor, DR.store.S().weekStart);
      const keys = [...Array(7)].map((_, i) => DR.addDays(start, i));
      const f = (k) => DR.fmtDate(k, { day: 'numeric', month: 'short' });
      return { keys, title: `${f(keys[0])} – ${f(keys[6])} ${DR.parseKey(keys[6]).getFullYear()}`, step: 7, unit: 'week' };
    }
    if (mode === 'range') {
      let a = ui().rangeStart || DR.addDays(t, -9), b = ui().rangeEnd || t;
      if (b < a) [a, b] = [b, a];
      const keys = [];
      for (let k = a; k <= b && keys.length < DR.CONFIG.MAX_RANGE_DAYS; k = DR.addDays(k, 1)) keys.push(k);
      const f = (k) => DR.fmtDate(k, { day: 'numeric', month: 'short', year: 'numeric' });
      return { keys, title: `${f(keys[0])} – ${f(keys[keys.length - 1])}`, step: 0, unit: 'range' };
    }
    const d = DR.parseKey(anchor), y = d.getFullYear(), m = d.getMonth();
    const keys = [...Array(DR.daysInMonth(y, m))].map((_, i) => DR.dateKey(new Date(y, m, i + 1)));
    return { keys, title: d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }), step: 0, unit: 'month' };
  }
  function move(dir) {
    const mode = ui().gridMode;
    if (mode === 'week') anchor = DR.addDays(anchor, 7 * dir);
    else { const d = DR.parseKey(anchor); anchor = DR.dateKey(new Date(d.getFullYear(), d.getMonth() + dir, 1)); }
    DR.app.render();
  }
  function controls(t, p) {
    const mode = ui().gridMode;
    const seg = h('div.seg', { role: 'group', 'aria-label': 'Grid period' },
      [['week', 'Week'], ['month', 'Month'], ['range', 'Custom']].map(([v, label]) =>
        h('button', { type: 'button', 'aria-pressed': String(mode === v), onclick: () => { ui().gridMode = v; anchor = t; saveUi(); DR.app.render(); } }, label)));
    let bar;
    if (mode === 'range') {
      const setR = (key) => (e) => { if (e.target.value) { ui()[key] = e.target.value; saveUi(); DR.app.render(); } };
      bar = h('div.date-nav', null,
        h('label.field.compact', null, h('span', null, 'From'), h('input', { type: 'date', value: p.keys[0], onchange: setR('rangeStart') })),
        h('label.field.compact', null, h('span', null, 'To'), h('input', { type: 'date', value: p.keys[p.keys.length - 1], onchange: setR('rangeEnd') })),
        h('button.btn.small.ghost', { type: 'button', onclick: () => exportCSV(p.keys, p.title) }, 'Export CSV'));
    } else {
      const label = mode === 'week' ? 'week' : 'month';
      bar = h('div.date-nav', null,
        h('button.icon-btn', { type: 'button', 'aria-label': 'Previous ' + label, onclick: () => move(-1) }, '‹'),
        h('h2.month-title', null, p.title),
        h('button.icon-btn', { type: 'button', 'aria-label': 'Next ' + label, onclick: () => move(1) }, '›'),
        p.keys.includes(t) ? null : h('button.btn.small.ghost', { type: 'button', onclick: () => { anchor = t; DR.app.render(); } }, mode === 'week' ? 'This week' : 'This month'),
        h('button.btn.small.ghost', { type: 'button', onclick: () => exportCSV(p.keys, p.title) }, 'Export CSV'));
    }
    return [seg, bar, mode === 'range' ? h('p.muted.hint', null, `Max ${DR.CONFIG.MAX_RANGE_DAYS} days. Showing ${p.title}.`) : null];
  }

  async function onCell(k, it) {
    const st = DR.store;
    if (it.type === 'count') {
      const v = await DR.numberDialog(`${it.text} — ${DR.fmtDate(k, { day: 'numeric', month: 'short' })}`, st.val(k, it.id) || 0, it.step, `target ${it.target} ${it.unit || ''}`);
      // if (v !== undefined) st.setVal(k, it.id, v);
      // } else st.setVal(k, it.id, st.val(k, it.id) !== true);  (v1.5)
      if (v !== undefined) DR.app.setVal(k, it, v);
    } else DR.app.setVal(k, it, st.val(k, it.id) !== true);
  }

  function render(root) {
    const st = DR.store, t = st.today();
    // v1.2 month-only setup replaced by period() / controls() above.
    const p = period(t), keys = p.keys, n = keys.length, title = p.title;
    const wd = DR.weekdayNames(p.unit === 'week' ? 'short' : 'narrow');
    const nav = controls(t, p);

    const thead = h('thead', null, h('tr', null,
      h('th.corner', { scope: 'col' }, 'Routine'),
      keys.map((k, i) => { const d = DR.parseKey(k); return h('th' + (k === t ? '.is-today' : ''), { scope: 'col' },
        (i === 0 || d.getDate() === 1) && p.unit === 'range' ? h('span.mo', null, d.toLocaleDateString(undefined, { month: 'short' })) : null,
        h('span.wd', null, wd[d.getDay()]), h('span', null, d.getDate())); })));

    const rows = [];
    for (const s of st.sections()) {
      const items = s.items.filter((i) => i.active).map((i) => Object.assign({ section: s }, i));
      if (!items.length) continue;
      const nowB = keys.includes(t) ? st.currentBlock() : null; // v1.4: highlight the running section
      // rows.push(h('tr.sec-row', null,  (v1.3)
      rows.push(h('tr.sec-row' + (nowB && !nowB.upcoming && nowB.section.id === s.id ? '.now' : ''), null, h('th', { scope: 'rowgroup', colspan: n + 1 }, h('span.sticky-label', null, (s.icon ? s.icon + ' ' : '') + s.name + (s.time ? ' · ' + DR.fmtTime(s.time) : '')))));
      for (const it of items) {
        rows.push(h('tr', null, h('th.row-head', { scope: 'row', title: it.text }, it.text),
          keys.map((k) => {
            const sched = it.freq === 'weekly' ? it.active && (!it.since || k >= it.since) : st.isScheduled(k, it);
            if (!sched || k < st.S().startDate && !st.val(k, it.id)) return h('td.off', null, h('span.sr', null, 'not scheduled'));
            const v = st.val(k, it.id), done = st.isDone(k, it);
            const txt = it.type === 'count' ? (v ? String(v) : '') : (done ? '✓' : '');
            return h('td', null, h('button.cell' + (done ? '.done' : v ? '.part' : ''), {
              type: 'button', disabled: k > t,
              'aria-label': `${it.text}, ${DR.fmtDate(k, { day: 'numeric', month: 'short' })}: ${done ? 'done' : 'not done'}`,
              onclick: () => onCell(k, it) }, txt));
          })));
      }
    }
    const scoreRow = h('tr.score-row', null, h('th.row-head', { scope: 'row' }, 'Day %'),
      // keys.map((k) => { const sc = st.dayScore(k); return h('td', null, k <= t && k >= st.S().startDate && sc.total ? sc.pct : ''); }));  (v1.5)
      keys.map((k) => { const sc = st.dayScore(k); return h('td', { title: sc.rest ? 'Rest day' : null }, sc.rest ? '😴' : k <= t && k >= st.S().startDate && sc.total ? sc.pct : ''); })); // v1.6: rest day

    const table = h('table.grid' + (p.unit === 'week' ? '.wide' : ''), null, h('caption#month-cap.sr', null, 'Routine grid for ' + title), thead, h('tbody', null, rows, scoreRow));
    const wrap = h('div.grid-wrap', { tabindex: '0', role: 'region', 'aria-labelledby': 'month-cap' }, table);
    root.replaceChildren(...nav.filter(Boolean), h('p.muted.hint', null, 'Tap a cell to tick or untick. Number items open a box to type the value.'), wrap);
    const todayTh = wrap.querySelector('th.is-today');
    if (todayTh && p.unit !== 'week') wrap.scrollLeft = Math.max(0, todayTh.offsetLeft - wrap.clientWidth / 2);
  }

  function exportCSV(keys, title) {
    const st = DR.store;
    const q = (s) => '"' + String(s).replace(/"/g, '""') + '"';
    // const lines = [[q(st.S().title + ' — ' + title), ...keys.map((k) => DR.parseKey(k).getDate())].join(',')];
    const lines = [[q(st.S().title + ' — ' + title), ...keys].join(',')];
    for (const s of st.sections()) {
      lines.push(q(s.name));
      for (const it of s.items.filter((i) => i.active)) {
        lines.push([q(it.text), ...keys.map((k) => { const v = st.val(k, it.id); return it.type === 'count' ? (v || '') : (v === true ? '✓' : ''); })].join(','));
      }
    }
    // lines.push([q('Day %'), ...keys.map((k) => st.dayScore(k).total ? st.dayScore(k).pct : '')].join(','));  (v1.5)
    lines.push([q('Day %'), ...keys.map((k) => { const sc = st.dayScore(k); return sc.rest ? 'Rest' : sc.total ? sc.pct : ''; })].join(','));
    // DR.download(`routine-${keys[0].slice(0, 7)}.csv`, ...)  (v1.2)
    DR.download(`routine-${keys[0]}_to_${keys[keys.length - 1]}.csv`, '﻿' + lines.join('\r\n'), 'text/csv');
  }

  // DR.views.month = { title: 'Month', render };
  DR.views.month = { title: 'Grid', render };
})();
