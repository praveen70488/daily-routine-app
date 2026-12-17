/* views/today.js — the daily checklist for one date (default: today). */
(function () {
  const DR = window.DR;
  const { h } = DR;
  let current = ''; // date key being viewed
  let lastToday = ''; // v2.9: 'today' at the last render

  /* v1.3:
  function currentSectionId(k) {
    if (!DR.store.S().highlightCurrent || k !== DR.store.today()) return '';
    const now = new Date(); const hm = DR.pad(now.getHours()) + ':' + DR.pad(now.getMinutes());
    let id = '';
    for (const s of DR.store.sections()) if (s.time && s.time <= hm && s.items.some((i) => i.active)) id = s.id;
    return id;
  } */
  // v1.4: uses DR.store.currentBlock(); only on today, only once the block has started.
  function currentSectionId(k) {
    if (k !== DR.store.today()) return '';
    const b = DR.store.currentBlock();
    return b && !b.upcoming ? b.section.id : '';
  }

  // Big highlighted "Now" card at the top of Today.
  // (v1.4 version, kept for reference)
  // function nowCard(k) {
  //   if (k !== DR.store.today()) return null;
  //   const b = DR.store.currentBlock();
  //   if (!b) return null;
  //   const s = b.section;
  //   const range = DR.fmtTime(b.start) + (b.end ? ' – ' + DR.fmtTime(b.end) : ' onwards');
  //   const left = b.total - b.done;
  //   return h('section.card.now-card', { 'aria-label': b.upcoming ? 'Next activity' : 'Current activity' },
  //     h('span.now-label', null, b.upcoming ? 'Up next' : '▶ Now'),
  //     h('div.now-main', null,
  //       h('span.now-icon', { 'aria-hidden': 'true' }, s.icon || '•'),
  //       h('div', null,
  //         h('strong.now-name', null, s.name),
  //         h('span.now-meta', null, range + ' · ' + (left ? `${left} of ${b.total} left` : 'all done ✓')))),
  //     b.next ? h('span.now-next', null, `Next: ${b.next.icon || ''} ${b.next.name} at ${DR.fmtTime(b.next.time)}`) : null,
  //     h('button.btn.small', { type: 'button', onclick: () => { const el = document.getElementById('sec-' + s.id); if (el) el.closest('section').scrollIntoView({ behavior: 'smooth', block: 'center' }); } }, 'Go to list'));
  // }

  // (v1.5 version, kept for reference)
  // // v1.5: compact Now card — the whole card is a button (goes to the list); pending tasks slide up one by one.
  // function nowCard(k) {
  //   if (k !== DR.store.today()) return null;
  //   const b = DR.store.currentBlock();
  //   if (!b) return null;
  //   const s = b.section;
  //   const range = DR.fmtTime(b.start) + (b.end ? ' – ' + DR.fmtTime(b.end) : ' onwards');
  //   const left = b.total - b.done;
  //   const tasks = (b.pending || []).map((x) => '→ ' + x.text + (x.time ? ' · ' + DR.fmtTime(x.time) : ''));
  //   const go = () => { const el = document.getElementById('sec-' + s.id); if (el) el.closest('section').scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  //   return h('button.card.now-card', { type: 'button', onclick: go,
  //     'aria-label': `${b.upcoming ? 'Up next' : 'Now'}: ${s.name}, ${range}, ${left ? `${left} of ${b.total} left: ${b.pending.map((x) => x.text).join(', ')}` : 'all done'}. Go to list.` },
  //     h('span.now-main', null,
  //       h('span.now-icon', null, s.icon || '•'),
  //       h('span.now-body', null,
  //         h('span.now-label', null, b.upcoming ? 'Up next' : '▶ Now'),
  //         h('strong.now-name', null, s.name),
  //         h('span.now-meta', null, range + ' · ' + (left ? `${left} of ${b.total} left` : 'all done ✓'))),
  //       h('span.now-go', null, '›')),
  //     DR.app.ticker(tasks.length ? tasks : ['All done ✓']),
  //     b.next ? h('span.now-next', null, `Next: ${b.next.icon || ''} ${b.next.name} at ${DR.fmtTime(b.next.time)}`) : null);
  // }

  // v1.6: compact Now card with the "Go to list" button back; pending tasks still slide up one by one.
  function nowCard(k) {
    if (k !== DR.store.today()) return null;
    const b = DR.store.currentBlock();
    if (!b) return null;
    const s = b.section;
    const range = DR.fmtTime(b.start) + (b.end ? ' – ' + DR.fmtTime(b.end) : ' onwards');
    const left = b.total - b.done;
    const tasks = (b.pending || []).map((x) => '→ ' + x.text + (x.time ? ' · ' + DR.fmtTime(x.time) : ''));
    const go = () => { const el = document.getElementById('sec-' + s.id); if (el) el.closest('section').scrollIntoView({ behavior: 'smooth', block: 'center' }); };
    return h('section.card.now-card', { 'aria-label': b.upcoming ? 'Next activity' : 'Current activity' },
      h('div.now-main', null,
        h('span.now-icon', { 'aria-hidden': 'true' }, s.icon || '•'),
        h('div.now-body', null,
          h('span.now-label', null, b.upcoming ? 'Up next' : '▶ Now'),
          h('strong.now-name', null, s.name),
          // h('span.now-meta', null, range + ' · ' + (left ? `${left} of ${b.total} left` : 'all done ✓'))),  (v1.6)
          h('span.now-meta', null, range + ' · ', h('span.nowrap', null, left ? `${left} of ${b.total} left` : `${b.total}/${b.total} ✓`))), // v2.6: no "all done" twice, ✓ stays on the line
        h('button.btn.small', { type: 'button', onclick: go }, 'Go to list')),
      // DR.app.ticker(tasks.length ? tasks : ['All done ✓']),  (v1.6)
      DR.app.ticker(tasks.length ? tasks : [DR.coach.t('say.blockDone', { sec: s.name })]), // v2.6: one friendly line when the block is finished
      left ? h('span.sr', null, 'Left: ' + b.pending.map((x) => x.text).join(', ')) : null,
      b.next ? h('span.now-next', null, `Next: ${b.next.icon || ''} ${b.next.name} at ${DR.fmtTime(b.next.time)}`) : null);
  }

  // v1.7: on the first days of a new week, a short card with last week's result (once per week, this device).
  function reportCard(k) {
    const st = DR.store; if (k !== st.today()) return null;
    const ws = DR.weekStartKey(k, st.S().weekStart), ui = st.local.ui;
    if (ui.reportSeen === ws) return null;
    const r = st.weekReport(DR.addDays(ws, -7));
    if (!r.scored) return null;
    const close = () => { ui.reportSeen = ws; st.persistLocal(); };
    const d = r.prev == null || r.avg == null ? '' : ` (${r.avg - r.prev >= 0 ? '▲' : '▼'} ${Math.abs(r.avg - r.prev)} pts)`;
    return h('section.card.report-card', { 'aria-label': 'Last week' },
      // h('p', null, h('strong', null, `📊 Last week: ${r.avg}% average${d}`), h('br'),  (v2.0)
      h('p', null, h('strong', null, DR.coach.t('report', { pct: r.avg }) + d), h('br'),
        h('span.muted', null, `Goal met ${r.goalDays} of ${r.scored} days · ${r.perfect} perfect day${r.perfect === 1 ? '' : 's'}` + (r.top[0] ? ` · Best habit: ${r.top[0].label}` : ''))),
      h('div.btn-row', null,
        h('button.btn.small', { type: 'button', onclick: () => { close(); location.hash = '#stats'; setTimeout(() => { const el = document.getElementById('week-report'); if (el) el.scrollIntoView({ block: 'start' }); }, 60); } }, 'Open report'),
        h('button.btn.small.ghost', { type: 'button', onclick: () => { close(); DR.app.render(); } }, 'Dismiss')));
  }

  // function ring(pct) {
  //   return h('div.ring', { style: { '--p': pct }, role: 'img', 'aria-label': `${pct}% done` },
  //     h('span', null, pct + '%'));
  // }  (v2.0)
  function ring(pct) { // v2.1: mood emoji under the %
    return h('div.ring', { style: { '--p': pct }, role: 'img', 'aria-label': `${pct}% done` },
      h('span', null, pct + '%', h('small.mood', null, DR.coach.mood(pct))));
  }

  // v2.1: human greeting — "Good morning, {name}", a progress-aware coach line and the thought of the day.
  function greetCard(k) {
    const C = DR.coach, isToday = k === DR.store.today(), g = C.greeting(), style = DR.store.S().greetStyle || 'compact';
    if (style === 'off') return null; // v2.3: Buddy bot says the greeting instead
    if (style === 'compact') return h('p.greet-line', null, h('span', { 'aria-hidden': 'true' }, isToday ? g.emoji + ' ' : '📅 '), C.coachLine(k)); // v2.3: one line
    return h('section.card.greet-card', { 'aria-label': 'Greeting' },
      h('span.greet-emoji', { 'aria-hidden': 'true' }, isToday ? g.emoji : '📅'),
      h('div.greet-body', null,
        isToday ? h('h2.greet-title', null, g.title) : null,
        isToday ? h('p.muted.greet-sub', null, g.sub) : null,
        h('p.coach', null, C.coachLine(k)),
        isToday ? h('p.thought', null, h('span', { 'aria-hidden': 'true' }, '💭 '), C.thought()) : null));
  }

  function itemRow(k, it, future) {
    const st = DR.store;
    const v = st.val(k, it.id);
    let done = st.isDone(k, it);
    let extra = null, weekOther = false; // v2.9: weekly item done on another day of this week
    if (it.freq === 'weekly') {
      const on = st.weeklyDoneOn(k, it);
      // if (on && on !== k) { done = true; extra = h('small.muted', null, ' · done on ' + DR.fmtDate(on, { weekday: 'short', day: 'numeric' })); }  (v1.x: struck through next to an empty box — confusing)
      if (on && on !== k) { weekOther = true; extra = h('span.week-chip', null, DR.coach.t('say.weekDone', { day: DR.fmtDate(on, { weekday: 'short', day: 'numeric' }) })); } // v2.9
      else extra = h('small.muted', null, ' · weekly');
    }
    const label = h('span.item-text', null, it.text, extra);
    const time = it.time ? h('span.item-time', null, DR.fmtTime(it.time)) : null;

    if (it.type === 'count') {
      const n = Number(v || 0), step = Number(it.step) || 1;
      // const set = (x) => st.setVal(k, it.id, Math.max(0, DR.round(x, 2)));  (v1.5)
      const set = (x) => DR.app.setVal(k, it, Math.max(0, DR.round(x, 2)));
      return h('li.item.count' + (done ? '.done' : ''), null,
        h('div.item-main', null, label, time),
        h('div.counter', null,
          h('button.icon-btn', { type: 'button', disabled: future || n <= 0, 'aria-label': 'Decrease ' + it.text, onclick: () => set(n - step) }, '−'),
          h('output', null, `${n} / ${it.target} ${it.unit || ''}`),
          h('button.icon-btn', { type: 'button', disabled: future, 'aria-label': 'Increase ' + it.text, onclick: () => set(n + step) }, '+')));
    }
    const cb = h('input', { type: 'checkbox', checked: v === true, disabled: future,
      // onchange: (e) => st.setVal(k, it.id, e.target.checked) });  (v1.5)
      onchange: (e) => DR.app.setVal(k, it, e.target.checked) });
    // return h('li.item' + (done ? '.done' : ''), null,  (v1.x)
    return h('li.item' + (done ? '.done' : '') + (weekOther ? '.week-done' : ''), null,
      h('label.item-main', null, cb, label, time));
  }

  function render(root) {
    const st = DR.store, S = st.S();
    const t = st.today();
    // if (!current) current = t;  (v1.x: stayed on yesterday after midnight)
    if (!current || current === lastToday) current = t; // v2.9: was on today → move to the new day at midnight
    lastToday = t;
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
        score.rest ? null : h('p', null, `${score.done} of ${score.total} done`, S.motto ? h('span.motto', null, ' · ' + S.motto) : null),
        future ? h('p.warn-text', null, 'Future date — ticking opens on that day.') : null,
        // v1.6: rest / sick / travel day
        score.rest ? h('p.rest-text', null, '😴 Rest day — not scored, streak is kept.') : null,
        h('button.btn.small.ghost', { type: 'button', 'aria-pressed': String(!!score.rest),
          onclick: () => st.setRest(k, !score.rest) }, score.rest ? 'Undo rest day' : 'Mark as rest day')),
      // ring(score.pct));  (v1.5)
      score.rest ? h('div.ring.rest', { role: 'img', 'aria-label': 'Rest day' }, h('span', null, '😴')) : ring(score.pct));

    // const list = st.sections().map((s) => {  (v1.6)
    const list = st.sectionsFor(k).map((s) => { // v1.7: weekend times, section days
      const items = s.items.map((i) => Object.assign({ section: s }, i)).filter((i) => i.freq === 'weekly' ? i.active && (!i.since || k >= i.since) : st.isScheduled(k, i));
      if (!items.length) return null;
      const d = items.filter((i) => st.isDone(k, i) || (i.freq === 'weekly' && st.weeklyDoneOn(k, i))).length;
      // return h('section.card.section' + (s.id === cur ? '.now' : ''), { 'aria-labelledby': 'sec-' + s.id },  (v1.5)
      return h('section.card.section' + (s.id === cur && !score.rest ? '.now' : '') + (score.rest ? '.rest' : ''), { 'aria-labelledby': 'sec-' + s.id },
        h('header.section-head', null,
          h('h3', { id: 'sec-' + s.id }, h('span.sec-icon', { 'aria-hidden': 'true' }, s.icon || '•'), s.name),
          h('span.muted', null, (s.time ? DR.fmtTime(s.time) + ' · ' : '') + `${d}/${items.length}`),
          s.id === cur ? h('span.badge', null, 'Now') : null,
          d === items.length ? h('span.sec-done', { title: 'Section complete', 'aria-label': 'Section complete' }, '🎯') : null), // v2.1
        h('ul.items', null, items.map((it) => itemRow(k, it, future))));
    });

    const e = st.entry(k);
    const note = h('section.card', null,
      h('label.field', null, h('span', null, 'Note for the day'),
        /* v1.3 saved only when leaving the box:
        h('textarea', { rows: 3, placeholder: 'How did the day go? (optional)', value: (e && e.note) || '',
          onchange: (ev) => st.setNote(k, ev.target.value) }))); */
        // v1.4: saves while typing (short pause), without redrawing the page under your fingers.
        h('textarea', { rows: 3, placeholder: 'How did the day go? (optional)', value: (e && e.note) || '',
          oninput: DR.debounce((ev) => { DR.app.skipRender = true; st.setNote(k, ev.target.value); }, DR.CONFIG.INPUT_SAVE_MS),
          onchange: (ev) => { DR.app.skipRender = true; st.setNote(k, ev.target.value); } })));

    // root.replaceChildren(nav, head, ...list.filter(Boolean), note);  (v1.3)
    // root.replaceChildren(nav, nowCard(k) || '', head, ...list.filter(Boolean), note);  (v1.5)
    // root.replaceChildren(nav, (k === t && DR.app.backupCard()) || '', score.rest ? '' : nowCard(k) || '', head, ...list.filter(Boolean), note);  (v1.6)
    // (v2.0 order had no greeting)
    // root.replaceChildren(greetCard(k), nav, (k === t && DR.app.backupCard()) || '', reportCard(k) || '', score.rest ? '' : nowCard(k) || '', head, ...list.filter(Boolean), note);  (v2.1)
    root.replaceChildren(greetCard(k) || '', nav, (k === t && DR.app.backupCard()) || '', reportCard(k) || '', score.rest ? '' : nowCard(k) || '', (k === t && DR.run && DR.run.todayCard()) || '', head, ...list.filter(Boolean), note); // v2.2: Running card
    if (!list.some(Boolean)) root.append(h('p.empty', null, 'No routine items for this day. Add them in Settings → Routine.'));
  }

  DR.views = DR.views || {};
  // DR.views.today = { title: 'Today', render, setDate: (k) => { current = k; } };  (v1.x)
  DR.views.today = { title: 'Today', render, setDate: (k) => { current = k; }, get current() { return current; } }; // v2.9: + current
})();
