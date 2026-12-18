/* views/settings.js — every setting of the app: general, look, routine editor,
   reminders (.ics), PIN lock, GitHub sync, backup/reset, about. */
(function () {
  const DR = window.DR;
  const { h } = DR;
  // const open = new Set(['general']);  (v1.2)
  // const open = new Set(['general', 'routine', 'remind']);  (v1.3)
  // const open = new Set(['status', 'general', 'routine', 'remind']); // which groups are expanded (kept across re-renders)  (v3.5)
  const open = new Set(); // v3.6: every group starts closed; the ones you open stay open while the app runs

  // Field edits save without re-rendering (keeps focus); structure changes re-render.
  const quiet = (fn) => { DR.app.skipRender = true; fn(); };

  function group(id, title, ...body) {
    return h('details.card.group', { open: open.has(id), ontoggle: (e) => e.target.open ? open.add(id) : open.delete(id) },
      h('summary', null, h('h2', null, title)), h('div.group-body', null, body));
  }
  const field = (label, input, help) => h('label.field', null, h('span', null, label), input, help ? h('small.muted', null, help) : null);
  function settingInput(key, attrs, conv) {
    const S = DR.store.S();
    const type = (attrs && attrs.type) || 'text';
    const el = h('input', Object.assign({ value: S[key], checked: type === 'checkbox' ? !!S[key] : null }, attrs));
    el.addEventListener('change', () => {
      let v = type === 'checkbox' ? el.checked : el.value;
      if (conv) v = conv(v);
      quiet(() => DR.store.setSetting(key, v));
      if (key === 'accent' || key === 'fontScale') DR.app.applyLook();
      if (key === 'title') DR.app.applyTitle();
    });
    if (type === 'text') el.addEventListener('input', DR.debounce(() => el.dispatchEvent(new Event('change')), DR.CONFIG.INPUT_SAVE_MS)); // v1.4: save while typing
    return el;
  }
  const num = (min, max) => (v) => Math.min(max, Math.max(min, Number(v) || 0));

  // ---------- General ----------
  function general() {
    const S = DR.store.S();
    const ws = h('select', { onchange: (e) => quiet(() => DR.store.setSetting('weekStart', Number(e.target.value))) },
      DR.weekdayNames('long').map((n, i) => h('option', { value: i, selected: S.weekStart === i }, n)));
    return group('general', 'General',
      field('App title', settingInput('title', { maxlength: 60 })),
      field('Motto', settingInput('motto', { maxlength: 140 })),
      field('Tracking start date', settingInput('startDate', { type: 'date' }), 'Stats and streaks count from this date.'),
      field('Week starts on', ws),
      field('Time format', h('select', { onchange: (e) => { DR.store.setSetting('timeFormat', e.target.value); } },
        [['12h', '12-hour (4:00 AM)'], ['24h', '24-hour (04:00)']].map(([v, t]) => h('option', { value: v, selected: (S.timeFormat || '12h') === v }, t)))),
      field('Day starts at (hour)', settingInput('dayStartHour', { type: 'number', min: 0, max: 6 }, num(0, 6)), 'Example: 3 means 2 AM still counts as the previous day.'),
      field('Daily goal %', settingInput('goalPercent', { type: 'number', min: 1, max: 100 }, num(1, 100)), 'A day at or above this % keeps your streak alive.'),
      // h('label.check', null, settingInput('highlightCurrent', { type: 'checkbox' }), ' Highlight the current time block on Today'));  (v1.4)
      h('label.check', null, settingInput('highlightCurrent', { type: 'checkbox' }), ' Highlight the current time block on Today'),
      field('Now ticker speed (seconds)', settingInput('tickerSeconds', { type: 'number', min: 0, max: 30 }, num(0, 30)), 'Pending tasks of the current block slide up one by one in the Now strip and card. 0 = off.'),
      h('div.field', null, h('span', null, 'Weekend days (use "Weekend time")'), dayChips(S, 'weekendDays', () => quiet(() => DR.store.setSetting('weekendDays', S.weekendDays)))), // v1.7
      // v1.6
      h('label.check', null, settingInput('undoToast', { type: 'checkbox' }), ' Show "Undo" after each tick'),
      h('label.check', null, settingInput('haptics', { type: 'checkbox' }), ' Short vibration on tick (Android)'),
      h('label.check', null, settingInput('tickSound', { type: 'checkbox' }), ' Sound when you tick or untick an item, and a small emoji on a tick ✨'), // v3.6
      // h('label.check', null, settingInput('celebrate', { type: 'checkbox' }), ' Celebrate a 100% day (confetti)')); // v1.8
      // v2.0: celebrations at every step, at 100% and for each extra tick after 100%
      h('label.check', null, settingInput('celebrate', { type: 'checkbox' }), ' Celebrations (falling petals, hearts, smileys…)'),
      // v2.3: Buddy bot + greeting size
      h('label.check', null, settingInput('bot', { type: 'checkbox' }), ' Show Buddy 🤖 (tap to talk, drag to move, double-tap to send it home)'),
      h('label.check', null, settingInput('splash', { type: 'checkbox' }), ' Welcome animation when the app opens ✨'), // v2.7
      h('label.check', null, settingInput('botDance', { type: 'checkbox' }), ' Buddy dances on achievements 💃'), // v3.0
      h('label.check', null, settingInput('danceMusic', { type: 'checkbox' }), ' …with a short light tune 🎶'), // v3.0
      h('label.check', null, settingInput('petalTouch', { type: 'checkbox' }), ' Touch falling petals to burst them 🌸'), // v3.0
      h('label.check', null, settingInput('tapSound', { type: 'checkbox' }), ' …with a different sound on every tap (notes go up, like a tune) 🎵'), // v3.5
      field('Falling speed', h('select', { onchange: (e) => DR.store.setSetting('fallSpeed', e.target.value) },
        [['slow', 'Slow motion (time to tap)'], ['normal', 'Normal'], ['fast', 'Fast']].map(([v, t]) => h('option', { value: v, selected: (S.fallSpeed || 'slow') === v }, t))),
        'While they fall, a "⏩ Clear" button finishes them at once.'), // v3.5
      h('label.check', null, settingInput('installBar', { type: 'checkbox' }), ' Show the "Install app" bar when opened in a browser 📲'), // v3.0
      // v2.8: fresh quotes from the internet (kept on this device for offline use)
      h('label.check', null, settingInput('onlineQuotes', { type: 'checkbox' }), ' Fresh quotes from the internet for Buddy 💬 (only when online; saved for offline)'),
      h('div.btn-row', null,
        h('span.muted.small', null, DR.variety && DR.variety.quotes().length ? `${DR.variety.quotes().length.toLocaleString()} quotes saved on this device` : 'No quotes saved yet'),
        h('button.btn.small.ghost', { type: 'button', onclick: async (e) => { e.target.disabled = true; const ok = DR.variety && await DR.variety.refresh(true); DR.toast(DR.coach.t(ok ? 'say.quotesOk' : 'say.quotesFail', { n: DR.variety ? DR.variety.quotes().length : 0 }), ok ? 'ok' : 'warn'); DR.app.render(); } }, 'Get quotes now')),
      field('Buddy sound', h('select', { onchange: (e) => DR.store.setSetting('botVoice', e.target.value) },
        // [['beep', 'Beep-boop 🔊'], ['speak', 'Speak the message (phone voice) 🗣️'], ['off', 'Silent 🔇']]
        [['beep', 'Beep-boop 🔊'], ['speak', 'Speaks aloud 🗣️'], ['off', 'Silent 🔇']].map(([v, t]) => h('option', { value: v, selected: (S.botVoice || 'speak') === v }, t)))),
      h('div.btn-row', null, h('button.btn.small.ghost', { type: 'button', onclick: () => DR.bot && DR.bot.testVoice() }, 'Test Buddy 🔊')), // v3.1
      field('Greeting on Today', h('select', { onchange: (e) => DR.store.setSetting('greetStyle', e.target.value) },
        [['compact', 'One line (small)'], ['full', 'Full card'], ['off', 'Off — Buddy says it']].map(([v, t]) => h('option', { value: v, selected: (S.greetStyle || 'compact') === v }, t)))),
      h('label.check', null, settingInput('runTracker', { type: 'checkbox' }), ' Show the Running card on Today (GPS run + add km)'), // v2.2
      field('Step counting', h('select', { onchange: (e) => DR.store.setSetting('stepMode', e.target.value) },
        // [['normal', 'Normal — counts easily (recommended)'], ['strict', 'Strict — ignores more shaking']]  (v2.9: too wide on 320px phones)
        [['normal', 'Normal (recommended)'], ['strict', 'Strict']].map(([v, t]) => h('option', { value: v, selected: (S.stepMode || 'normal') === v }, t))),
        'Normal starts after 4 steps in a rhythm. Strict waits for 8 and, with good GPS, never counts more steps than the distance allows.'), // v2.9
      field('Step length (cm)', settingInput('strideCm', { type: 'number', min: 30, max: 200 }, num(30, 200)), 'Used only to estimate steps when the phone has no motion sensor. Running ≈ 100, walking ≈ 70.'), // v2.5
      h('label.check', null, settingInput('runAutoLock', { type: 'checkbox' }), ' Lock touch automatically when a run starts 🔒'), // v2.6
      h('label.check', null, settingInput('runLockSound', { type: 'checkbox' }), ' Pop sound + vibration when the locked run screen is touched'), // v2.6
      field('Celebrate every (%)', h('select', { onchange: (e) => DR.store.setSetting('celebrateStep', Number(e.target.value)) },
        [[10, 'Every 10%'], [20, 'Every 20%'], [25, 'Every 25%'], [50, 'Every 50%'], [0, 'Only at 100%']].map(([v, t]) => h('option', { value: v, selected: Number(S.celebrateStep) === v }, t))),
        'After 100%, every extra tick (more water, a weekly task) also celebrates.'),
      field('Celebration style', h('select', { onchange: (e) => DR.store.setSetting('celebrateStyle', e.target.value) },
        [['random', 'Random — different every time'], ...Object.entries(DR.CONFIG.CELEBRATIONS).map(([k, c]) => [k, c.label])]
          .map(([v, t]) => h('option', { value: v, selected: (S.celebrateStyle || 'random') === v }, t)))),
      h('button.btn.small.ghost', { type: 'button', onclick: () => DR.app.celebrate('full') }, 'Preview celebration'));
  }

  // ---------- v2.1: Profile (name is required; used in greetings, cheers, notifications, picture) ----------
  function profileGroup() {
    const S = DR.store.S(), p = Object.assign({ name: '', goal: '', birthday: '' }, S.profile);
    const save = () => quiet(() => DR.store.setSetting('profile', Object.assign({}, p)));
    const inp = (key, attrs, check) => { const el = h('input', Object.assign({ value: p[key] || '' }, attrs));
      // v2.4: el.addEventListener('change', () => { const v = el.value.trim(); if (check && !check(v)) { el.value = p[key]; DR.toast('Name cannot be empty 🙂', 'warn'); return; } p[key] = v; save(); });
      el.addEventListener('change', () => { const v = el.value.trim(); if (check && !check(v)) { el.value = p[key]; DR.toast(DR.coach.t('say.nameEmpty'), 'warn'); return; } p[key] = v; save(); });
      if (!attrs.type) el.addEventListener('input', DR.debounce(() => { if (!check || check(el.value.trim())) el.dispatchEvent(new Event('change')); }, DR.CONFIG.INPUT_SAVE_MS));
      return el; };
    return group('profile', `Profile — ${DR.coach.name() || 'you'} 🙂`,
      field('Name *', inp('name', { maxlength: DR.CONFIG.NAME_MAX, required: true, autocomplete: 'given-name' }, (v) => !!v), 'Used in greetings, celebrations, reminders and the share picture.'),
      field('Goal (optional)', inp('goal', { maxlength: 80, placeholder: 'e.g. Fit body & clear skin' }), 'The coach reminds you of it on Today.'),
      field('Birthday (optional)', inp('birthday', { type: 'date' }), 'A birthday wish and celebration on the day 🎂'),
      field('Message language', h('select', { onchange: (e) => DR.store.setSetting('msgLang', e.target.value) },
        [['hinglish', 'Hinglish'], ['english', 'English']].map(([v, t]) => h('option', { value: v, selected: (S.msgLang || 'hinglish') === v }, t)))));
  }

  // ---------- Appearance ----------
  function appearance() {
    const cur = localStorage.getItem(DR.CONFIG.THEME_KEY) || 'system';
    const sysDark = matchMedia('(prefers-color-scheme: dark)').matches;
    // const theme = h('select', { onchange: (e) => DR.app.setTheme(e.target.value) },  (v1.2)
    const theme = h('select', { onchange: (e) => { DR.app.setTheme(e.target.value); DR.app.updateThemeBtn(); } },
      // [['system', `System (currently ${sysDark ? 'dark' : 'light'})`], ['light', 'Light'], ['dark', 'Dark']]  (v1.2)
      [['system', `System (currently ${sysDark ? 'dark' : 'light'})`], ['light', 'Light'], ['dark', 'Dark'], [DR.CONFIG.NINJA.THEME_VALUE, DR.CONFIG.NINJA.NAME]] // v3.4
        .map(([v, t]) => h('option', { value: v, selected: v === cur }, t)));
    // return group('look', 'Appearance',
    //   field('Theme', theme, 'Saved on this device only.'),
    //   field('Accent colour', settingInput('accent', { type: 'color' })),
    //   field('Text size %', settingInput('fontScale', { type: 'number', min: 80, max: 140, step: 5 }, num(80, 140))));  (v1.8)
    // v1.9: ready-made colours, custom picker, and reset buttons
    const S = DR.store.S(), D = DR.DEFAULT_SETTINGS;
    const setAccent = (v) => { DR.store.setSetting('accent', v); DR.app.applyLook(); };
    const swatches = h('fieldset.swatches', null, h('legend', null, 'Colour'),
      DR.CONFIG.ACCENT_PRESETS.map(([name, hex]) => h('label.swatch', { title: name },
        h('input', { type: 'radio', name: 'accent', value: hex, checked: S.accent.toLowerCase() === hex, onchange: () => setAccent(hex) }),
        h('span.dot', { style: { '--c': hex }, 'aria-hidden': 'true' }), h('span.swatch-name', null, name))));
    const custom = DR.CONFIG.ACCENT_PRESETS.some(([, x]) => x === S.accent.toLowerCase()) ? '' : ' (custom colour in use)';
    return group('look', 'Appearance',
      // field('Theme', theme, 'Saved on this device only.'),  (v1.2)
      field('Theme', theme, `Saved on this device only. ${DR.CONFIG.NINJA.NAME} has its own neon-green colours (the accent below is not used there).`), // v3.4
      // v3.6: the three ninja options sit in a box that is shown only while Cyber Ninja is the theme (CSS .ninja-only)
      h('div.ninja-only', null,
      h('label.check', null, settingInput('ninjaRain', { type: 'checkbox' }), ` Code rain in the background (${DR.CONFIG.NINJA.NAME} only; off when the phone asks for less motion)`), // v3.4
      h('label.check', null, settingInput('ninjaSound', { type: 'checkbox' }), ` Hacker sounds in the background 🎧 (${DR.CONFIG.NINJA.NAME} only; endless random typing, beeps, modem, glitch, sonar — starts after your next tap)`), // v3.5
      field('Hacker sound volume %', settingInput('ninjaSoundVol', { type: 'range', min: 0, max: 100, step: 5 }, num(0, 100)), 'Gets quieter while Buddy speaks and stops when the app is hidden.')), // v3.5
      swatches,
      field('Or pick any colour' + custom, settingInput('accent', { type: 'color' }), 'Very dark or very light colours make buttons hard to read — the ready-made ones above are safe.'),
      field('Text size %', settingInput('fontScale', { type: 'number', min: 80, max: 140, step: 5 }, num(80, 140))),
      h('div.btn-row', null,
        // v2.4: h('button.btn.small.ghost', { type: 'button', disabled: S.accent.toLowerCase() === D.accent, onclick: () => { setAccent(D.accent); DR.toast('Colour reset', 'ok'); } }, 'Reset colour'),
        h('button.btn.small.ghost', { type: 'button', disabled: S.accent.toLowerCase() === D.accent, onclick: () => { setAccent(D.accent); DR.toast(DR.coach.t('say.colourReset'), 'ok'); } }, 'Reset colour'),
        // v2.4: h('button.btn.small.ghost', { type: 'button', disabled: Number(S.fontScale) === D.fontScale, onclick: () => { DR.store.setSetting('fontScale', D.fontScale); DR.app.applyLook(); DR.toast('Text size reset', 'ok'); } }, 'Reset text size')));
        h('button.btn.small.ghost', { type: 'button', disabled: Number(S.fontScale) === D.fontScale, onclick: () => { DR.store.setSetting('fontScale', D.fontScale); DR.app.applyLook(); DR.toast(DR.coach.t('say.textReset'), 'ok'); } }, 'Reset text size')));
  }

  // ---------- Routine editor ----------
  function move(arr, i, d) { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; DR.store.routineChanged(); }
  function bind(obj, key, attrs, conv) {
    const type = (attrs && attrs.type) || 'text';
    const el = h('input', Object.assign({ value: obj[key] ?? '', checked: type === 'checkbox' ? !!obj[key] : null }, attrs));
    el.addEventListener('change', () => {
      let v = type === 'checkbox' ? el.checked : el.value; if (conv) v = conv(v);
      obj[key] = v; quiet(() => DR.store.routineChanged());
    });
    if (type === 'text') el.addEventListener('input', DR.debounce(() => el.dispatchEvent(new Event('change')), DR.CONFIG.INPUT_SAVE_MS)); // v1.4: save while typing
    return el;
  }
  const ctrl = (arr, i, label, onDelete) => h('div.row-ctrl', null,
    h('button.icon-btn', { type: 'button', 'aria-label': 'Move up ' + label, disabled: i === 0, onclick: () => move(arr, i, -1) }, '↑'),
    h('button.icon-btn', { type: 'button', 'aria-label': 'Move down ' + label, disabled: i === arr.length - 1, onclick: () => move(arr, i, 1) }, '↓'),
    h('button.icon-btn.danger', { type: 'button', 'aria-label': 'Delete ' + label, onclick: onDelete }, '✕'));

  // v1.7: weekday chips bound to an array property (e.g. section.days, settings.weekendDays)
  function dayChips(obj, key, onSave) {
    return h('div.days', null, DR.weekdayNames('short').map((n, d) =>
      h('label.chip', null, h('input', { type: 'checkbox', checked: (obj[key] || []).includes(d), onchange: (e) => {
        obj[key] = (obj[key] || []).filter((x) => x !== d); if (e.target.checked) obj[key].push(d);
        obj[key].sort(); onSave(); } }), n)));
  }

  function itemEditor(sec, it, i) {
    const days = h('div.days', { hidden: it.freq !== 'days' }, DR.weekdayNames('short').map((n, d) =>
      h('label.chip', null, h('input', { type: 'checkbox', checked: (it.days || []).includes(d), onchange: (e) => {
        it.days = (it.days || []).filter((x) => x !== d); if (e.target.checked) it.days.push(d);
        quiet(() => DR.store.routineChanged()); } }), n)));
    const countBox = h('div.inline', { hidden: it.type !== 'count' },
      field('Target', bind(it, 'target', { type: 'number', min: 0, step: 'any' }, Number)),
      field('Unit', bind(it, 'unit', { maxlength: 12, placeholder: 'L, km, pages' })),
      field('Step', bind(it, 'step', { type: 'number', min: 0.1, step: 'any' }, Number)));
    const type = h('select', { onchange: (e) => { it.type = e.target.value; countBox.hidden = it.type !== 'count'; quiet(() => DR.store.routineChanged()); } },
      [['check', 'Tick ✓'], ['count', 'Number (e.g. water)']].map(([v, t]) => h('option', { value: v, selected: it.type === v }, t)));
    const freq = h('select', { onchange: (e) => { it.freq = e.target.value; days.hidden = it.freq !== 'days'; quiet(() => DR.store.routineChanged()); } },
      [['daily', 'Every day'], ['days', 'Selected weekdays'], ['weekly', 'Once a week (any day)']].map(([v, t]) => h('option', { value: v, selected: it.freq === v }, t)));
    return h('li.item-edit', null,
      h('div.inline', null, field('Item', bind(it, 'text', { maxlength: 200, required: true })), ctrl(sec.items, i, it.text, async () => {
        if (await DR.confirmDialog('Delete item?', `"${it.text}" will be removed. Past ticks stay in your data.`, 'Delete')) { sec.items.splice(i, 1); DR.store.routineChanged(); }
      })),
      h('div.inline', null,
        field('Time (optional)', bind(it, 'time', { type: 'time' })),
        field('Weekend time', bind(it, 'wkTime', { type: 'time' })), // v1.7
        field('Type', type), field('Repeat', freq),
        h('label.check', null, bind(it, 'active', { type: 'checkbox' }), ' Active')),
      countBox, days);
  }

  function routine() {
    const secs = DR.store.sections();
    const list = secs.map((s, i) => h('details.sec-edit', { open: open.has(s.id), ontoggle: (e) => e.target.open ? open.add(s.id) : open.delete(s.id) },
      h('summary', null, (s.icon || '•') + ' ' + s.name + ` (${s.items.length})`),
      h('div.inline', null,
        field('Icon', bind(s, 'icon', { maxlength: 4, size: 3 })),
        field('Section name', bind(s, 'name', { maxlength: 80 })),
        field('Time (optional)', bind(s, 'time', { type: 'time' })),
        field('Weekend time', bind(s, 'wkTime', { type: 'time' })), // v1.7
        ctrl(secs, i, s.name, async () => {
          if (await DR.confirmDialog('Delete section?', `"${s.name}" and its ${s.items.length} items will be removed.`, 'Delete')) { secs.splice(i, 1); DR.store.routineChanged(); }
        })),
      // v1.7: section only on some days; duplicate (e.g. a separate weekend version)
      h('div.field', null, h('span', null, 'Show this section on (none ticked = every day)'), dayChips(s, 'days', () => quiet(() => DR.store.routineChanged()))),
      h('button.btn.small.ghost', { type: 'button', onclick: () => {
        const c = DR.clone(s); c.id = DR.uid('s'); c.name = s.name + ' (copy)';
        c.items.forEach((x) => { x.id = DR.uid('i'); x.since = DR.store.today(); });
        // v2.4: secs.splice(i + 1, 0, c); open.add(c.id); DR.store.routineChanged(); DR.toast('Section copied — pick its days above', 'ok'); } }, 'Duplicate section'),
        secs.splice(i + 1, 0, c); open.add(c.id); DR.store.routineChanged(); DR.toast(DR.coach.t('say.sectionCopied'), 'ok'); } }, 'Duplicate section'),
      h('ol.item-list', null, s.items.map((it, j) => itemEditor(s, it, j))),
      h('button.btn.small', { type: 'button', onclick: () => {
        s.items.push({ id: DR.uid('i'), text: 'New item', time: '', type: 'check', target: 1, unit: '', step: 1, freq: 'daily', days: [], active: true, since: DR.store.today() });
        open.add(s.id); DR.store.routineChanged(); } }, '+ Add item')));
    return group('routine', 'Routine (sections & items)',
      h('p.muted', null, 'Changes save automatically. New items count from today, so old days are not marked as missed.'),
      h('p.muted', null, 'Weekend time (optional) replaces the time on weekend days — set which days are the weekend in Settings → General.'),
      list,
      h('button.btn', { type: 'button', onclick: () => {
        const id = DR.uid('s'); secs.push({ id, name: 'New section', time: '', icon: '⭐', items: [] }); open.add(id); DR.store.routineChanged(); } }, '+ Add section'));
  }

  // ---------- Reminders (.ics) ----------
  function buildICS() {
    const st = DR.store, S = st.S();
    const esc = (s) => String(s).replace(/[\\;,]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
    const by = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    const start = st.today().replace(/-/g, '');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Daily Routine//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:' + esc(S.title)];
    let n = 0;
    // for (const s of st.sections()) {
    //   const items = s.items.filter((i) => i.active && i.freq !== 'weekly');
    //   const timed = items.filter((i) => i.time);
    //   const groups = timed.map((i) => ({ time: i.time, title: i.text, freq: i.freq, days: i.days }));
    //   const untimed = items.filter((i) => !i.time);
    //   if (s.time && untimed.length) groups.push({ time: s.time, title: s.name, desc: untimed.map((i) => '• ' + i.text).join('\n'), freq: 'daily' });
    //   for (const g of groups) {
    //     if (g.freq === 'days' && !(g.days || []).length) continue;
    //     const rule = g.freq === 'days' ? 'RRULE:FREQ=WEEKLY;BYDAY=' + g.days.map((d) => by[d]).join(',') : 'RRULE:FREQ=DAILY';
    //     out.push('BEGIN:VEVENT', `UID:${DR.uid('ev')}-${n++}@daily-routine`, 'DTSTAMP:' + stamp,
    //       `DTSTART:${start}T${g.time.replace(':', '')}00`, 'DURATION:PT15M', rule, 'SUMMARY:' + esc(g.title));
    //     if (g.desc) out.push('DESCRIPTION:' + esc(g.desc));
    //     if (S.reminderMinutes >= 0) out.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(g.title), `TRIGGER:-PT${Number(S.reminderMinutes) || 0}M`, 'END:VALARM');
    //     out.push('END:VEVENT');
    //   }
    // }
    // (v1.6)
    // v1.7: one event per time; weekend times and section days become separate BYDAY rules.
    const wkd = S.weekendDays || [];
    const all = [0, 1, 2, 3, 4, 5, 6];
    const emit = (time, days, title, desc) => {
      if (!time || !days.length) return;
      const rule = days.length === 7 ? 'RRULE:FREQ=DAILY' : 'RRULE:FREQ=WEEKLY;BYDAY=' + days.map((d) => by[d]).join(',');
      out.push('BEGIN:VEVENT', `UID:${DR.uid('ev')}-${n++}@daily-routine`, 'DTSTAMP:' + stamp,
        `DTSTART:${start}T${time.replace(':', '')}00`, 'DURATION:PT15M', rule, 'SUMMARY:' + esc(title));
      if (desc) out.push('DESCRIPTION:' + esc(desc));
      if (S.reminderMinutes >= 0) out.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(title), `TRIGGER:-PT${Number(S.reminderMinutes) || 0}M`, 'END:VALARM');
      out.push('END:VEVENT');
    };
    const split = (time, wkTime, days, title, desc) => {
      if (!wkTime || wkTime === time) return emit(time, days, title, desc);
      emit(time, days.filter((d) => !wkd.includes(d)), title, desc);
      emit(wkTime, days.filter((d) => wkd.includes(d)), title, desc);
    };
    for (const s of st.sections()) {
      const secDays = s.days && s.days.length ? s.days : all;
      const items = s.items.filter((i) => i.active && i.freq !== 'weekly');
      for (const i of items.filter((x) => x.time)) {
        const days = i.freq === 'days' ? secDays.filter((d) => (i.days || []).includes(d)) : secDays;
        split(i.time, i.wkTime, days, i.text);
      }
      const untimed = items.filter((i) => !i.time);
      if (s.time && untimed.length) split(s.time, s.wkTime, secDays, s.name, untimed.map((i) => '• ' + i.text).join('\n'));
    }
    out.push('END:VCALENDAR');
    return { text: out.join('\r\n'), count: n };
  }
  // ---------- v1.4 Reminders: calendar (always works) + app notifications (while app is alive) ----------
  function reminders() {
    const N = DR.notify, on = DR.store.local.notify.enabled && N.permission() === 'granted';
    const next = on ? N.nextInfo() : null;
    return group('remind', 'Reminders & notifications',
      h('h3.sub', null, '1. Phone calendar reminders (recommended)'),
      h('p.muted', null, 'Ring at each routine time even when this app is closed and the phone is locked. They use your phone\'s own calendar, so the app uses no battery for them.'),
      field('Alert minutes before', settingInput('reminderMinutes', { type: 'number', min: 0, max: 120 }, num(0, 120))),
      h('button.btn', { type: 'button', onclick: () => {
        const r = buildICS();
        // v2.4: if (!r.count) return DR.toast('Add times to sections or items first.', 'warn');
        if (!r.count) return DR.toast(DR.coach.t('say.noTimes'), 'warn');
        // v2.4: DR.download('daily-routine-reminders.ics', r.text, 'text/calendar'); DR.toast(`${r.count} reminders created`, 'ok');
        DR.download('daily-routine-reminders.ics', r.text, 'text/calendar'); DR.toast(DR.coach.t('say.remindersMade', { n: r.count }), 'ok');
      } }, 'Download calendar reminders (.ics)'),
      h('h3.sub', null, '2. App notifications (optional)'),
      h('p.muted', null, 'Shown only while the app is open or still running in the background. Phones stop web apps soon after you leave them, so these can be missed — keep calendar reminders on for anything important. Only items not yet ticked are reminded.'),
      h('p', null, 'Status: ', h('b', null, !N.supported() ? 'Not supported in this browser' : on ? 'ON' : N.permission() === 'denied' ? 'Blocked in browser settings' : 'OFF'),
        next ? h('span.muted', null, ` · next at ${DR.fmtTime(next.at)}: ${next.title}`) : null),
      h('div.btn-row', null,
        on ? h('button.btn.ghost', { type: 'button', onclick: () => { N.disable(); DR.app.render(); } }, 'Turn off')
           // v2.4: : h('button.btn', { type: 'button', onclick: async () => { try { await N.enable(); DR.toast('Notifications on', 'ok'); } catch (e) { DR.toast(e.message, 'err'); } DR.app.render(); } }, 'Turn on notifications'),
           : h('button.btn', { type: 'button', onclick: async () => { try { await N.enable(); DR.toast(DR.coach.t('say.notifOn'), 'ok'); } catch (e) { DR.toast(e.message, 'err'); } DR.app.render(); } }, 'Turn on notifications'),
        on ? h('button.btn.ghost', { type: 'button', onclick: () => N.test().catch((e) => DR.toast(e.message, 'err')) }, 'Send test') : null),
      pushPart()); // v3.2
  }

  // ---------- v3.2 Phone push (arrives even when the app is closed; sent by a GitHub Action) ----------
  let newPrivKey = ''; // shown once after making keys; kept only in memory
  function pushPart() {
    const P = DR.push, S = DR.store.S();
    if (!P) return null;
    const info = P.setupInfo(), L = DR.store.local.push, syncOn = DR.sync.ready();
    const copy = (text) => navigator.clipboard.writeText(text).then(() => DR.toast(DR.coach.t('say.pushCopied'), 'ok'), () => DR.toast(text, 'info'));
    const val = (label, text) => h('p.push-val', null, label + ': ', h('code', null, text || '—'), text ? h('button.btn.small.ghost', { type: 'button', onclick: () => copy(text) }, 'Copy') : null);
    const status = !P.supported() ? 'Not supported in this browser' : L.on ? 'ON on this phone' : 'OFF on this phone';
    return h('div.push-part', null,
      h('h3.sub', null, '3. Phone push — even when the app is closed (v3.2)'),
      // v3.2: 'A free GitHub Action checks every few minutes …'
      h('p.muted', null, 'A free GitHub Action starts every 30 minutes, looks at the coming reminders and sends each one to this phone\'s notification bar a few minutes before its time. Needs GitHub sync on. Full steps: Help → "Phone push set-up".'), // v3.3
      h('p', null, 'Status: ', h('b', null, status), L.lastError ? h('span.muted', null, ' · last error: ' + L.lastError) : null,
        L.lastPlan ? h('span.muted', null, ' · list updated ' + new Date(L.lastPlan).toLocaleString()) : null),
      !syncOn ? h('p.warn-text', null, '⚠️ Turn on GitHub sync first (Settings → Sync).') : null,
      // field('Send push minutes early', settingInput('pushLead', …))  (v3.2)
      field('Extra minutes early (push only)', settingInput('pushExtra', { type: 'number', min: 0, max: 30 }, num(0, 30)), 'Push comes at the "Alert minutes before" time above (e.g. 9:30 task → 9:25). Add extra minutes here only if pushes arrive late. 0 = none.'), // v3.3
      h('div.btn-row', null,
        h('button.btn.small' + (S.pushKey ? '.ghost' : ''), { type: 'button', onclick: async () => {
          if (S.pushKey && !(await DR.confirmDialog('Make new push keys?', 'The old private key stops working. You must paste the new one into GitHub and turn push on again on every phone.', 'Make new keys'))) return;
          try { newPrivKey = await P.makeKeys(); DR.toast(DR.coach.t('say.pushKeyMade'), 'ok'); } catch (e) { DR.toast(e.message, 'err'); }
          DR.app.render();
        } }, S.pushKey ? 'Make new push keys' : '🔑 Make push keys'),
        S.pushKey ? h('span.muted.small', null, 'Key ready ✓') : null),
      newPrivKey ? h('div.push-secret.card', null,
        h('p', null, h('b', null, 'Private key — copy it now. It is shown only once and is not saved anywhere by the app.')),
        val('VAPID_PRIVATE_KEY', newPrivKey),
        h('button.btn.small', { type: 'button', onclick: () => { newPrivKey = ''; DR.app.render(); } }, 'I saved it in GitHub — hide')) : null,
      h('details.push-gh', null, h('summary', null, 'Values for GitHub (copy into the app repo settings)'),
        info.appRepo ? h('p.muted.small', null, 'App repo: ', h('code', null, info.appRepo), ' → Settings → Secrets and variables → Actions.') : null,
        h('p.small', null, h('b', null, 'Variables:')),
        val('PUSH_DATA_REPO', info.dataRepo), val('PUSH_DATA_FILE', info.file), val('PUSH_DATA_BRANCH', info.branch),
        h('p.small', null, h('b', null, 'Secrets:'), ' VAPID_PRIVATE_KEY (from "Make push keys"), PUSH_DATA_TOKEN (a read-only token for the data repo).')),
      h('div.btn-row', null,
        L.on ? h('button.btn.ghost', { type: 'button', onclick: async () => { await P.disable(); DR.toast(DR.coach.t('say.pushOff'), 'ok'); DR.app.render(); } }, 'Turn off push')
             : h('button.btn', { type: 'button', disabled: !P.supported(), onclick: async (e) => { e.target.disabled = true; try { await P.enable(); DR.toast(DR.coach.t('say.pushOn'), 'ok'); } catch (err) { DR.toast(err.message, 'err'); } DR.app.render(); } }, '🔔 Turn on push on this phone'),
        L.on ? h('button.btn.ghost', { type: 'button', onclick: async () => { try { await P.publish({ force: true }); DR.toast(DR.coach.t('say.pushSaved'), 'ok'); } catch (err) { DR.toast(DR.coach.t('say.pushFail', { err: err.message }), 'err'); } DR.app.render(); } }, 'Update reminder list now') : null),
      h('p.muted.small', null, 'Test: on GitHub open the app repo → Actions → "Push reminders" → Run workflow. A test push arrives in about a minute.'));
  }
  /* v1.3 Reminders:
  function reminders() {
    return group('remind', 'Reminders',
      h('p.muted', null, 'Web apps cannot ring alarms reliably on every phone. Download a calendar file and open it — your phone calendar will remind you at each routine time.'),
      field('Alert minutes before', settingInput('reminderMinutes', { type: 'number', min: 0, max: 120 }, num(0, 120))),
      h('button.btn', { type: 'button', onclick: () => {
        const r = buildICS();
        // v2.4: if (!r.count) return DR.toast('Add times to sections or items first.', 'warn');
        if (!r.count) return DR.toast(DR.coach.t('say.noTimes'), 'warn');
        // v2.4: DR.download('daily-routine-reminders.ics', r.text, 'text/calendar'); DR.toast(`${r.count} reminders created`, 'ok');
        DR.download('daily-routine-reminders.ics', r.text, 'text/calendar'); DR.toast(DR.coach.t('say.remindersMade', { n: r.count }), 'ok');
      } }, 'Download calendar reminders (.ics)'));
  }
  */

  // ---------- v1.4: App status (online / offline / saving / battery) ----------
  function statusGroup() {
    const st = DR.store, sw = 'serviceWorker' in navigator && navigator.serviceWorker.controller;
    const row = (k, v, ok) => h('li', null, h('span', null, k), h('b' + (ok === false ? '.warn-text' : ''), null, v));
    const s = st.local.sync;
    const persisted = h('b', null, '…');
    if (navigator.storage && navigator.storage.persisted) navigator.storage.persisted().then((p) => { persisted.textContent = p ? 'Yes' : 'Not guaranteed (keep sync or backups)'; }).catch(() => { persisted.textContent = 'Unknown'; });
    else persisted.textContent = 'Unknown';
    return group('status', 'App status — online or offline?',
      h('ul.status-list', null,
        row('Internet right now', navigator.onLine ? 'Online' : 'Offline', navigator.onLine),
        row('Works without internet', sw ? 'Yes — ready offline' : location.protocol.startsWith('http') ? 'After the next reload' : 'Open from the https link to enable', !!sw),
        row('Your data is saved', st.saveError ? 'NOT saved: ' + st.saveError : 'Automatically on this device, after every tap', !st.saveError),
        row('Last saved', st.lastSaved ? new Date(st.lastSaved).toLocaleTimeString() : 'Not changed yet this session'),
        h('li', null, h('span', null, 'Protected from browser clean-up'), persisted),
        row('GitHub sync', st.demo ? 'Paused (demo)' : s.enabled ? (s.lastError ? 'Error: ' + s.lastError : s.lastSync ? 'On · last ' + new Date(s.lastSync).toLocaleString() : 'On · not synced yet') : 'Off (data only on this device)', !s.lastError),
        row('Battery', 'Uses nothing when closed — the app does not run in the background')),
      h('p.muted', null, 'Offline: everything works (ticks, grid, stats, settings). Only GitHub sync needs internet; it catches up automatically when you are back online.'));
  }

  // ---------- Security ----------
  function security() {
    const on = DR.lock.enabled();
    const pin = h('input', { type: 'password', inputmode: 'numeric', autocomplete: 'new-password', pattern: '[0-9]{4,8}', maxlength: 8, placeholder: '4–8 digits' });
    return group('security', 'PIN lock (this device)',
      h('p.muted', null, on ? 'PIN lock is ON.' : 'PIN lock is OFF.', ' The PIN hides the app on this device. It is not encryption.'),
      field(on ? 'New PIN' : 'Set PIN', pin),
      h('div.btn-row', null,
        h('button.btn', { type: 'button', onclick: async () => {
          // v2.4: if (!/^\d{4,8}$/.test(pin.value)) return DR.toast('PIN must be 4–8 digits.', 'warn');
          if (!/^\d{4,8}$/.test(pin.value)) return DR.toast(DR.coach.t('say.pinBad'), 'warn');
          // v2.4: await DR.lock.setPin(pin.value); DR.toast('PIN saved', 'ok'); DR.app.render(); } }, on ? 'Change PIN' : 'Turn on PIN'),
          await DR.lock.setPin(pin.value); DR.toast(DR.coach.t('say.pinSaved'), 'ok'); DR.app.render(); } }, on ? 'Change PIN' : 'Turn on PIN'),
        on ? h('button.btn.ghost', { type: 'button', onclick: async () => {
          if (await DR.confirmDialog('Turn off PIN?', 'Anyone with this device can open the app.', 'Turn off')) { await DR.lock.setPin(''); DR.app.render(); } } }, 'Turn off PIN') : null,
        on ? h('button.btn.ghost', { type: 'button', onclick: () => DR.lock.lock() }, 'Lock now') : null),
      field('Auto-lock after (minutes in background)', settingInput('autoLockMinutes', { type: 'number', min: 0, max: 120 }, num(0, 120)), '0 = lock every time you leave the app.'));
  }

  // ---------- GitHub sync ----------
  function sync() {
    const L = DR.store.local, s = L.sync;
    const save = () => DR.store.persistLocal();
    const inp = (key, attrs) => { const el = h('input', Object.assign({ value: s[key] || '' }, attrs));
      el.addEventListener('change', () => { s[key] = el.value.trim(); save(); }); return el; };
    const chk = (key) => h('input', { type: 'checkbox', checked: !!s[key], onchange: (e) => { s[key] = e.target.checked; save(); if (key === 'enabled' && s.enabled) DR.sync.syncNow({ manual: true }); } });
    const status = h('p.sync-status', { 'aria-live': 'polite' });
    const upd = () => { status.textContent = s.lastError ? '⚠ ' + s.lastError
      : s.lastSync ? 'Last sync: ' + new Date(s.lastSync).toLocaleString() : 'Not synced yet.'; status.classList.toggle('warn-text', !!s.lastError); };
    upd();
    const onStatus = () => { if (!status.isConnected) return document.removeEventListener('dr-sync-status', onStatus); upd(); };
    document.addEventListener('dr-sync-status', onStatus);
    return group('sync', 'GitHub sync (private repo)',
      h('p.muted', null, 'Optional. Saves your data to a file in your PRIVATE GitHub repo, so all your devices stay in sync and only people with access to that repo can see it. See the guide, section “Private data sync”.'),
      h('label.check', null, chk('enabled'), ' Turn on sync'),
      h('div.inline', null, field('GitHub username / org (owner)', inp('owner', { autocapitalize: 'off', spellcheck: false })), field('Private data repo name', inp('repo', { autocapitalize: 'off', spellcheck: false }))),
      h('div.inline', null, field('Branch', inp('branch', { autocapitalize: 'off' })), field('File path', inp('path', { autocapitalize: 'off' }))),
      field('Access token', inp('token', { type: 'password', autocomplete: 'off', spellcheck: false, placeholder: 'github_pat_…' }), 'Fine-grained token, only this repo, Contents: Read and write. Saved on this device only, never uploaded.'),
      h('label.check', null, chk('autoSync'), ' Sync automatically (on open and after each change)'),
      h('div.btn-row', null,
        h('button.btn.ghost', { type: 'button', onclick: async () => {
          try { DR.toast(await DR.sync.test(), 'ok'); } catch (e) { DR.toast(e.message, 'err'); } } }, 'Test connection'),
        h('button.btn', { type: 'button', onclick: () => DR.sync.syncNow({ manual: true }) }, 'Sync now')),
      status);
  }

  // ---------- v1.7: Body tracker measures ----------
  function bodyGroup() {
    const S = DR.store.S(), list = S.measures || (S.measures = []);
    const save = () => quiet(() => DR.store.setSetting('measures', list));
    const row = (m, i) => h('li.inline', null,
      field('Name', (() => { const el = h('input', { value: m.name, maxlength: 30 }); el.addEventListener('change', () => { m.name = el.value.trim() || m.name; save(); }); return el; })()),
      field('Unit', (() => { const el = h('input', { value: m.unit, maxlength: 8, size: 5 }); el.addEventListener('change', () => { m.unit = el.value.trim(); save(); }); return el; })()),
      h('button.icon-btn.danger', { type: 'button', 'aria-label': 'Delete ' + m.name, onclick: async () => {
        if (await DR.confirmDialog('Delete measurement?', `"${m.name}" leaves the list. Saved values stay in your data.`, 'Delete')) { list.splice(i, 1); DR.store.setSetting('measures', list); } } }, '✕'));
    return group('body', 'Body tracker',
      h('p.muted', null, 'Measurements you log in Stats → Body. Add, rename or remove them here.'),
      h('ul.plain', null, list.map(row)),
      h('button.btn.small', { type: 'button', onclick: () => { list.push({ id: DR.uid('m'), name: 'New', unit: 'cm' }); DR.store.setSetting('measures', list); } }, '+ Add measurement'));
  }

  // ---------- Data ----------
  function dataGroup() {
    // const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async (e) => {  (v1.5)
    const file = h('input', { type: 'file', accept: 'application/json,.json,text/plain,.txt', hidden: true, onchange: async (e) => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      // v2.4: if (f.size > DR.CONFIG.MAX_IMPORT_BYTES) return DR.toast('File too large.', 'err');
      if (f.size > DR.CONFIG.MAX_IMPORT_BYTES) return DR.toast(DR.coach.t('say.fileBig'), 'err');
      if (!(await DR.confirmDialog('Restore backup?', 'This replaces the routine, settings and ticks on this device with the backup.', 'Restore'))) return;
      // v2.4: try { DR.store.importJSON(await f.text()); DR.app.applyLook(); DR.app.applyTitle(); DR.toast('Backup restored', 'ok'); } catch (err) { DR.toast('Import failed: ' + err.message, 'err'); }
      // v2.4: try { DR.store.importJSON(await f.text()); DR.app.applyLook(); DR.app.applyTitle(); DR.toast(DR.coach.t('say.restored'), 'ok'); } catch (err) { DR.toast('Import failed: ' + err.message, 'err'); }
      try { DR.store.importJSON(await f.text()); DR.app.applyLook(); DR.app.applyTitle(); DR.toast(DR.coach.t('say.restored'), 'ok'); } catch (err) { DR.toast(DR.coach.t('say.importFail', { err: err.message }), 'err'); }
    } });
    const danger = (label, title, msg, fn) => h('button.btn.ghost.danger', { type: 'button', onclick: async () => {
      // v2.4: if (await DR.confirmDialog(title, msg, label)) { fn(); DR.app.applyLook(); DR.app.applyTitle(); DR.toast('Done', 'ok'); } } }, label);
      if (await DR.confirmDialog(title, msg, label)) { fn(); DR.app.applyLook(); DR.app.applyTitle(); DR.toast(DR.coach.t('say.done'), 'ok'); } } }, label);
    return group('data', 'Backup & reset',
      // v1.6: share to Drive/WhatsApp/Files, last backup time and a reminder
      h('p.muted', null, `Ticks are saved on this device only (plus GitHub, if sync is on). Clearing browser data or uninstalling removes them, so keep a backup. Last backup on this device: ${DR.app.lastBackupText()}.`),
      h('div.btn-row', null,
        h('button.btn', { type: 'button', onclick: DR.app.shareBackup }, 'Share backup (Drive / WhatsApp / Files)')),
      field('Backup reminder (days)', settingInput('backupReminderDays', { type: 'number', min: 0, max: 60 }, num(0, 60)), 'Today shows a reminder when the last backup is older than this. Not shown while GitHub sync is on. 0 = off.'),
      h('div.btn-row', null,
        // h('button.btn', { type: 'button', onclick: () => DR.download(`daily-routine-backup-${DR.store.today()}.json`, DR.store.exportJSON(), 'application/json') }, 'Download backup (.json)'),  (v1.5)
        h('button.btn.ghost', { type: 'button', onclick: DR.app.downloadBackup }, 'Download backup (.json)'),
        h('button.btn.ghost', { type: 'button', onclick: () => file.click() }, 'Restore from backup'), file),
      h('div.btn-row', null,
        danger('Reset routine', 'Reset routine to default?', 'Your sections and items go back to the original routine. Ticks stay.', () => DR.store.resetRoutine()),
        danger('Reset settings', 'Reset settings to default?', 'Title, motto, goal, colours etc. go back to default.', () => DR.store.resetSettings()),
        danger('Delete all data', 'Delete ALL data on this device?', 'Routine, ticks, settings, PIN and sync setup on this device will be erased. Download a backup first. (Data in your GitHub repo is not deleted.)', () => DR.store.clearAll())));
  }

  // ---------- Demo (v1.3) ----------
  function demoGroup() {
    const on = DR.store.demo;
    return group('demo', 'Demo mode',
      h('p.muted', null, on
        ? 'Demo is ON: you are seeing sample data. Your real data is safe and comes back when you exit.'
        : `See how Today, Grid and Stats look with ${DR.CONFIG.DEMO_DAYS} days of sample ticks. Your real data is not changed and sync is paused during the demo.`),
      h('button.btn' + (on ? '.ghost' : ''), { type: 'button', onclick: () => DR.app.setDemo(!on) }, on ? 'Exit demo' : 'Start demo'));
  }

  // v2.4: '2026' or '2026–2027'
  function copyYears() { const a = DR.CONFIG.COPYRIGHT_YEAR, b = new Date().getFullYear(); return b > a ? a + '–' + b : String(a); }

  function about() {
    return group('about', 'About & help',
      h('p', null, `Daily Routine v${DR.CONFIG.APP_VERSION}`),
      h('p.muted', null, `Made by ${DR.CONFIG.APP_AUTHOR} · © ${copyYears()} ${DR.CONFIG.APP_AUTHOR}. All rights reserved.`), // v2.4
      // h('p', null, h('a', { href: DR.CONFIG.GUIDE_URL, target: '_blank', rel: 'noopener' }, 'Open the user guide (English / Hinglish)')));
      h('div.btn-row', null,
        h('a.btn', { href: '#help' }, 'Open user guide here'),
        h('a.btn.ghost', { href: DR.CONFIG.GUIDE_URL, target: '_blank', rel: 'noopener' }, 'Open in new tab')));
  }

  function render(root) {
    // root.replaceChildren(general(), appearance(), routine(), reminders(), security(), sync(), dataGroup(), about());  (v1.2)
    // root.replaceChildren(general(), appearance(), demoGroup(), security(), sync(), dataGroup(), about());  (v1.3)
    // root.replaceChildren(statusGroup(), general(), appearance(), demoGroup(), security(), sync(), dataGroup(), about());  (v1.6)
    // root.replaceChildren(statusGroup(), general(), appearance(), bodyGroup(), demoGroup(), security(), sync(), dataGroup(), about());  (v2.0)
    root.replaceChildren(profileGroup(), statusGroup(), general(), appearance(), bodyGroup(), demoGroup(), security(), sync(), dataGroup(), about());
  }

  DR.views.settings = { title: 'Settings', render };
  // v1.3: routine editor + reminders moved to their own tab
  DR.views.routine = { title: 'Routine', render: (root) => root.replaceChildren(routine(), reminders()) };
})();
