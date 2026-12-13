/* views/stats.js — stat tiles, last-12-weeks heatmap, per-item completion bars. */
(function () {
  const DR = window.DR;
  const { h } = DR;
  let range = 30; // days for per-item bars

  const tile = (label, value, sub) => h('div.tile', null, h('span.tile-label', null, label), h('span.tile-value', null, value), sub ? h('span.tile-sub', null, sub) : null);
  const bin = (pct) => pct >= 100 ? 4 : pct >= 75 ? 3 : pct >= 50 ? 2 : pct > 0 ? 1 : 0;

  function heatmap() {
    const st = DR.store, t = st.today(), ws = st.S().weekStart;
    const weeks = 12;
    const first = DR.addDays(DR.weekStartKey(t, ws), -7 * (weeks - 1));
    const names = DR.weekdayNames('narrow');
    const grid = h('div.heat', { role: 'img', 'aria-label': 'Daily completion for the last 12 weeks' });
    for (let r = 0; r < 7; r++) grid.append(h('span.heat-day', { 'aria-hidden': 'true', style: { gridRow: r + 1 } }, names[(ws + r) % 7]));
    for (let w = 0; w < weeks; w++) for (let r = 0; r < 7; r++) {
      const k = DR.addDays(first, w * 7 + r);
      if (k > t) continue;
      const sc = st.dayScore(k), before = k < st.S().startDate;
      grid.append(h('span.heat-cell.b' + (before ? 'x' : bin(sc.pct)), {
        style: { gridColumn: w + 2, gridRow: r + 1 },
        title: `${DR.fmtDate(k, { weekday: 'short', day: 'numeric', month: 'short' })}: ${before ? 'not tracked' : sc.pct + '%'}`,
        onclick: () => { DR.views.today.setDate(k); location.hash = '#today'; } }));
    }
    const legend = h('div.heat-legend', null, h('span', null, '0%'),
      [0, 1, 2, 3, 4].map((b) => h('span.heat-cell.b' + b, { 'aria-hidden': 'true' })), h('span', null, '100%'));
    return h('section.card', null, h('h2.card-title', null, 'Last 12 weeks'), grid, legend);
  }

  function bars() {
    const st = DR.store;
    const items = st.allItems().filter((i) => i.active).map((i) => ({ it: i, pct: st.itemRate(i, range) }))
      .sort((a, b) => a.pct - b.pct);
    const pick = h('select', { 'aria-label': 'Range', onchange: (e) => { range = Number(e.target.value); DR.app.render(); } },
      [7, 30, 90, 365].map((d) => h('option', { value: d, selected: d === range }, `Last ${d} days`)));
    return h('section.card', null,
      h('div.card-head', null, h('h2.card-title', null, 'Each item'), pick),
      h('p.muted', null, 'Lowest first, so you see what needs attention.'),
      h('ul.bars', null, items.map(({ it, pct }) => h('li', { title: `${it.text}: ${pct}%` },
        h('span.bar-label', null, it.text),
        h('span.bar-track', null, h('span.bar-fill', { style: { inlineSize: pct + '%' } })),
        h('span.bar-val', null, pct + '%')))));
  }

  function render(root) {
    const st = DR.store, s = st.streaks(), today = st.dayScore(st.today());
    root.replaceChildren(
      h('div.tiles', null,
        tile('Current streak', s.cur + (s.cur === 1 ? ' day' : ' days'), `goal ≥ ${st.S().goalPercent}% a day`),
        tile('Best streak', s.best + (s.best === 1 ? ' day' : ' days')),
        tile('Today', today.pct + '%', `${today.done}/${today.total} done`),
        tile('Last 7 days', st.avgPct(7) + '%', 'average'),
        tile('Last 30 days', st.avgPct(30) + '%', 'average'),
        tile('100% days', String(s.perfect), 'since ' + DR.fmtDate(st.S().startDate, { day: 'numeric', month: 'short', year: 'numeric' }))),
      heatmap(), bars());
  }

  DR.views.stats = { title: 'Stats', render };
})();
