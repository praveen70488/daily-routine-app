/* views/month.js — Excel-like grid: routine items (rows) × days of the month (columns). */
(function () {
  const DR = window.DR;
  const { h } = DR;
  let ym = null; // {y, m}

  async function onCell(k, it) {
    const st = DR.store;
    if (it.type === 'count') {
      const v = await DR.numberDialog(`${it.text} — ${DR.fmtDate(k, { day: 'numeric', month: 'short' })}`, st.val(k, it.id) || 0, it.step, `target ${it.target} ${it.unit || ''}`);
      if (v !== undefined) st.setVal(k, it.id, v);
    } else st.setVal(k, it.id, st.val(k, it.id) !== true);
  }

  function render(root) {
    const st = DR.store, t = st.today();
    if (!ym) { const d = DR.parseKey(t); ym = { y: d.getFullYear(), m: d.getMonth() }; }
    const n = DR.daysInMonth(ym.y, ym.m);
    const keys = [...Array(n)].map((_, i) => DR.dateKey(new Date(ym.y, ym.m, i + 1)));
    const wd = DR.weekdayNames('narrow');
    const title = new Date(ym.y, ym.m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    const move = (d) => { const x = new Date(ym.y, ym.m + d, 1); ym = { y: x.getFullYear(), m: x.getMonth() }; DR.app.render(); };

    const nav = h('div.date-nav', null,
      h('button.icon-btn', { type: 'button', 'aria-label': 'Previous month', onclick: () => move(-1) }, '‹'),
      h('h2.month-title', null, title),
      h('button.icon-btn', { type: 'button', 'aria-label': 'Next month', onclick: () => move(1) }, '›'),
      h('button.btn.small', { type: 'button', onclick: () => exportCSV(keys, title) }, 'Export CSV'));

    const thead = h('thead', null, h('tr', null,
      h('th.corner', { scope: 'col' }, 'Routine'),
      keys.map((k) => { const d = DR.parseKey(k); return h('th' + (k === t ? '.is-today' : ''), { scope: 'col' },
        h('span.wd', null, wd[d.getDay()]), h('span', null, d.getDate())); })));

    const rows = [];
    for (const s of st.sections()) {
      const items = s.items.filter((i) => i.active).map((i) => Object.assign({ section: s }, i));
      if (!items.length) continue;
      rows.push(h('tr.sec-row', null, h('th', { scope: 'rowgroup', colspan: n + 1 }, h('span.sticky-label', null, (s.icon ? s.icon + ' ' : '') + s.name + (s.time ? ' · ' + DR.fmtTime(s.time) : '')))));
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
      keys.map((k) => { const sc = st.dayScore(k); return h('td', null, k <= t && k >= st.S().startDate && sc.total ? sc.pct : ''); }));

    const table = h('table.grid', null, h('caption#month-cap.sr', null, 'Routine grid for ' + title), thead, h('tbody', null, rows, scoreRow));
    const wrap = h('div.grid-wrap', { tabindex: '0', role: 'region', 'aria-labelledby': 'month-cap' }, table);
    root.replaceChildren(nav, h('p.muted.hint', null, 'Tap a cell to tick or untick. Number items open a box to type the value.'), wrap);
    const todayTh = wrap.querySelector('th.is-today');
    if (todayTh) wrap.scrollLeft = Math.max(0, todayTh.offsetLeft - wrap.clientWidth / 2);
  }

  function exportCSV(keys, title) {
    const st = DR.store;
    const q = (s) => '"' + String(s).replace(/"/g, '""') + '"';
    const lines = [[q(st.S().title + ' — ' + title), ...keys.map((k) => DR.parseKey(k).getDate())].join(',')];
    for (const s of st.sections()) {
      lines.push(q(s.name));
      for (const it of s.items.filter((i) => i.active)) {
        lines.push([q(it.text), ...keys.map((k) => { const v = st.val(k, it.id); return it.type === 'count' ? (v || '') : (v === true ? '✓' : ''); })].join(','));
      }
    }
    lines.push([q('Day %'), ...keys.map((k) => st.dayScore(k).total ? st.dayScore(k).pct : '')].join(','));
    DR.download(`routine-${keys[0].slice(0, 7)}.csv`, '﻿' + lines.join('\r\n'), 'text/csv');
  }

  DR.views.month = { title: 'Month', render };
})();
