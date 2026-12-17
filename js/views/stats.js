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
      // grid.append(h('span.heat-cell.b' + (before ? 'x' : bin(sc.pct)), {
      // style: { gridColumn: w + 2, gridRow: r + 1 },
      // title: `${DR.fmtDate(k, { weekday: 'short', day: 'numeric', month: 'short' })}: ${before ? 'not tracked' : sc.pct + '%'}`,  (v1.5)
      grid.append(h('span.heat-cell.b' + (before ? 'x' : sc.rest ? 'r' : bin(sc.pct)), { // v1.6: rest day = .br
        style: { gridColumn: w + 2, gridRow: r + 1 },
        title: `${DR.fmtDate(k, { weekday: 'short', day: 'numeric', month: 'short' })}: ${before ? 'not tracked' : sc.rest ? 'rest day' : sc.pct + '%'}`,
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

  /* v1.2 render (kept for reference)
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

  */

  // ---------- v1.3 ----------
  const pctTxt = (v) => (v == null ? '—' : v + '%');
  function delta(cur, prev) {
    if (cur == null || prev == null) return null;
    const d = cur - prev;
    return h('span.delta' + (d > 0 ? '.up' : d < 0 ? '.down' : ''), null, (d > 0 ? '▲ ' : d < 0 ? '▼ ' : '') + Math.abs(d) + ' pts vs last week');
  }
  const card = (title, ...body) => h('section.card', null, h('h2.card-title', null, title), body);

  function trend() { // daily % for the last 30 days as columns
    const st = DR.store, keys = st.rangeKeys(30);
    if (!keys.length) return null;
    const goal = st.S().goalPercent;
    return card('Daily % — last 30 days',
      h('div.cols', { role: 'img', 'aria-label': 'Daily completion, last 30 days', style: { '--goal': goal + '%' } },
        keys.map((k) => { const sc = st.dayScore(k);
          return h('span.col' + (sc.pct >= goal ? '.met' : ''), { title: `${DR.fmtDate(k, { weekday: 'short', day: 'numeric', month: 'short' })}: ${sc.pct}%`,
            style: { blockSize: Math.max(sc.pct, 2) + '%' }, onclick: () => { DR.views.today.setDate(k); location.hash = '#today'; } }); }),
        h('span.goal-line', { 'aria-hidden': 'true' })),
      h('p.muted.small', null, `Line = daily goal (${goal}%). Darker bars met the goal. Tap a bar to open that day.`));
  }
  function listBars(rows) {
    return h('ul.bars', null, rows.map((r) => h('li', { title: `${r.label}: ${pctTxt(r.pct)}` },
      h('span.bar-label', null, r.label),
      h('span.bar-track', null, h('span.bar-fill', { style: { inlineSize: (r.pct || 0) + '%' } })),
      h('span.bar-val', null, pctTxt(r.pct)))));
  }
  function render(root) {
    const st = DR.store, s = st.streaks(), today = st.dayScore(st.today());
    const wk = st.weekCompare(), tot = st.totals();
    const pick = h('select', { 'aria-label': 'Range', onchange: (e) => { range = Number(e.target.value); DR.app.render(); } },
      [7, 30, 90, 365].map((d) => h('option', { value: d, selected: d === range }, `Last ${d} days`)));
    const names = DR.weekdayNames('short');
    const items = st.allItems().filter((i) => i.active).map((i) => ({ label: i.text, pct: st.itemRate(i, range) })).sort((a, b) => a.pct - b.pct);
    const counts = st.allItems().filter((i) => i.active && i.type === 'count');
    const top = items.slice().reverse().slice(0, 3), low = items.slice(0, 3);

    root.replaceChildren(
      h('div.tiles', null,
        tile('Today', today.pct + '%', `${today.done}/${today.total} done`),
        tile('Streak', String(s.cur), `best ${s.best} · goal ${st.S().goalPercent}%`),
        tile('This week', pctTxt(wk.cur), delta(wk.cur, wk.prev) || 'average so far'),
        tile('This month', pctTxt(st.monthAvg()), 'average'),
        tile('Last 30 days', st.avgPct(30) + '%', 'average'),
        tile('100% days', String(s.perfect), `of ${tot.tracked} tracked`),
        // tile('Active days', String(tot.active), `${tot.zero} missed fully`),  (v1.5)
        tile('Active days', String(tot.active), `${tot.zero} missed fully` + (tot.rest ? ` · ${tot.rest} rest` : '')),
        tile('Total ticks', String(tot.ticks), 'since ' + DR.fmtDate(st.S().startDate, { day: 'numeric', month: 'short' }))),
      trend(),
      heatmap(),
      h('div.card-head.range-bar', null, h('h2.card-title', null, 'Breakdown'), pick),
      h('div.two-col', null,
        card('By section', listBars(st.sections().filter((x) => x.items.some((i) => i.active)).map((x) => ({ label: (x.icon ? x.icon + ' ' : '') + x.name, pct: st.sectionRate(x, range) })))),
        card('By weekday', listBars(st.weekdayAvg(range).map((w) => ({ label: names[w.dow], pct: w.pct }))))),
      h('div.two-col', null,
        card('Strongest', listBars(top)),
        card('Needs attention', listBars(low))),
      counts.length ? card('Number goals', h('ul.plain', null, counts.map((c) => { const x = st.countSummary(c, range);
        return h('li', null, h('b', null, c.text), h('span.muted', null, ` — avg ${x.avg} ${c.unit || ''}/day · target met ${x.met} of ${x.days} days`)); }))) : null,
      h('details.card.all-items', null, h('summary', null, h('h2.card-title', null, `All items (${items.length})`)),
        h('p.muted.small', null, 'Lowest first.'), listBars(items)));
  }

  DR.views.stats = { title: 'Stats', render };
})();
