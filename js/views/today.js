/* views/today.js — the daily checklist for one date (default: today). */
(function () {
  const DR = window.DR;
  const { h } = DR;
  let current = ''; // date key being viewed

  function currentSectionId(k) {
    if (!DR.store.S().highlightCurrent || k !== DR.store.today()) return '';
    const now = new Date(); const hm = DR.pad(now.getHours()) + ':' + DR.pad(now.getMinutes());
    let id = '';
    for (const s of DR.store.sections()) if (s.time && s.time <= hm && s.items.some((i) => i.active)) id = s.id;
    return id;
  }

  function ring(pct) {
    return h('div.ring', { style: { '--p': pct }, role: 'img', 'aria-label': `${pct}% done` },
      h('span', null, pct + '%'));
  }

  function itemRow(k, it, future) {
    const st = DR.store;
    const v = st.val(k, it.id);
    let done = st.isDone(k, it);
    let extra = null;
    if (it.freq === 'weekly') {
      const on = st.weeklyDoneOn(k, it);
      if (on && on !== k) { done = true; extra = h('small.muted', null, ' · done on ' + DR.fmtDate(on, { weekday: 'short', day: 'numeric' })); }
      else extra = h('small.muted', null, ' · weekly');
    }
    const label = h('span.item-text', null, it.text, extra);
    const time = it.time ? h('span.item-time', null, DR.fmtTime(it.time)) : null;

    if (it.type === 'count') {
      const n = Number(v || 0), step = Number(it.step) || 1;
      const set = (x) => st.setVal(k, it.id, Math.max(0, DR.round(x, 2)));
      return h('li.item.count' + (done ? '.done' : ''), null,
        h('div.item-main', null, label, time),
        h('div.counter', null,
          h('button.icon-btn', { type: 'button', disabled: future || n <= 0, 'aria-label': 'Decrease ' + it.text, onclick: () => set(n - step) }, '−'),
          h('output', null, `${n} / ${it.target} ${it.unit || ''}`),
          h('button.icon-btn', { type: 'button', disabled: future, 'aria-label': 'Increase ' + it.text, onclick: () => set(n + step) }, '+')));
    }
    const cb = h('input', { type: 'checkbox', checked: v === true, disabled: future,
      onchange: (e) => st.setVal(k, it.id, e.target.checked) });
    return h('li.item' + (done ? '.done' : ''), null,
      h('label.item-main', null, cb, label, time));
  }

  function render(root) {
    const st = DR.store, S = st.S();
    const t = st.today();
    if (!current) current = t;
    const k = current, future = k > t;
    const score = st.dayScore(k);
    const cur = currentSectionId(k);

    const nav = h('div.date-nav', null,
      h('button.icon-btn', { type: 'button', 'aria-label': 'Previous day', onclick: () => { current = DR.addDays(k, -1); DR.app.render(); } }, '‹'),
      h('input.date-input', { type: 'date', value: k, 'aria-label': 'Pick date',
        onchange: (e) => { if (e.target.value) { current = e.target.value; DR.app.render(); } } }),
      h('button.icon-btn', { type: 'button', 'aria-label': 'Next day', onclick: () => { current = DR.addDays(k, 1); DR.app.render(); } }, '›'),
      k !== t ? h('button.btn.small', { type: 'button', onclick: () => { current = t; DR.app.render(); } }, 'Today') : null);

    const head = h('section.card.today-head', null,
      h('div', null,
        h('h2', null, k === t ? 'Today' : DR.fmtDate(k, { weekday: 'long' })),
        h('p.muted', null, DR.fmtDate(k)),
        h('p', null, `${score.done} of ${score.total} done`, S.motto ? h('span.motto', null, ' · ' + S.motto) : null),
        future ? h('p.warn-text', null, 'Future date — ticking opens on that day.') : null),
      ring(score.pct));

    const list = st.sections().map((s) => {
      const items = s.items.map((i) => Object.assign({ section: s }, i)).filter((i) => i.freq === 'weekly' ? i.active && (!i.since || k >= i.since) : st.isScheduled(k, i));
      if (!items.length) return null;
      const d = items.filter((i) => st.isDone(k, i) || (i.freq === 'weekly' && st.weeklyDoneOn(k, i))).length;
      return h('section.card.section' + (s.id === cur ? '.now' : ''), { 'aria-labelledby': 'sec-' + s.id },
        h('header.section-head', null,
          h('h3', { id: 'sec-' + s.id }, h('span.sec-icon', { 'aria-hidden': 'true' }, s.icon || '•'), s.name),
          h('span.muted', null, (s.time ? DR.fmtTime(s.time) + ' · ' : '') + `${d}/${items.length}`),
          s.id === cur ? h('span.badge', null, 'Now') : null),
        h('ul.items', null, items.map((it) => itemRow(k, it, future))));
    });

    const e = st.entry(k);
    const note = h('section.card', null,
      h('label.field', null, h('span', null, 'Note for the day'),
        h('textarea', { rows: 3, placeholder: 'How did the day go? (optional)', value: (e && e.note) || '',
          onchange: (ev) => st.setNote(k, ev.target.value) })));

    root.replaceChildren(nav, head, ...list.filter(Boolean), note);
    if (!list.some(Boolean)) root.append(h('p.empty', null, 'No routine items for this day. Add them in Settings → Routine.'));
  }

  DR.views = DR.views || {};
  DR.views.today = { title: 'Today', render, setDate: (k) => { current = k; } };
})();
