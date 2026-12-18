/* bot.js — v2.3: "Buddy", a cartoon bot that floats on screen, talks in a speech bubble and can be dragged anywhere.
   Tap → says something new (greeting, coach line, thought) with a sound (beep or spoken voice, Settings → General).
   Position is saved on this device (local.ui.botPos). Jumps during celebrations (DR.bot.cheer). */
(function () {
  const DR = window.DR;
  let partying = false; // v3.0
  let el = null, bubble = null, hideT = 0, typeT = 0, lastPart = '', audio = null, turn = 0;
  const C = () => DR.CONFIG;
  const S = () => DR.store.S();

  // Full-body cartoon bot (accent-coloured). Eyes blink, one arm waves, antenna glows.
  const SVG = `
<svg viewBox="0 0 120 170" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="bb-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe7f3"/></linearGradient>
    <radialGradient id="bb-glow"><stop offset="0" stop-color="#fff7a8"/><stop offset="1" stop-color="#ffb703"/></radialGradient>
  </defs>
  <ellipse class="bb-shadow" cx="60" cy="163" rx="30" ry="5" fill="#000" opacity=".15"/>
  <g class="bb-all">
    <line x1="60" y1="10" x2="60" y2="24" stroke="#5b6472" stroke-width="3" stroke-linecap="round"/>
    <circle class="bb-bulb" cx="60" cy="9" r="6" fill="url(#bb-glow)"/>
    <rect x="22" y="22" width="76" height="58" rx="24" fill="url(#bb-body)" stroke="var(--accent)" stroke-width="4"/>
    <rect x="12" y="42" width="10" height="20" rx="5" fill="var(--accent)"/>
    <rect x="98" y="42" width="10" height="20" rx="5" fill="var(--accent)"/>
    <rect x="31" y="32" width="58" height="38" rx="16" fill="#1b2433"/>
    <g class="bb-eyes"><ellipse cx="48" cy="48" rx="6" ry="7" fill="#7ef0ff"/><ellipse cx="72" cy="48" rx="6" ry="7" fill="#7ef0ff"/>
      <circle cx="50" cy="46" r="2" fill="#fff"/><circle cx="74" cy="46" r="2" fill="#fff"/></g>
    <path class="bb-mouth" d="M50 60 Q60 67 70 60" stroke="#7ef0ff" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="38" cy="60" r="3.5" fill="#ff7aa8" opacity=".75"/><circle cx="82" cy="60" r="3.5" fill="#ff7aa8" opacity=".75"/>
    <rect x="52" y="80" width="16" height="7" rx="3" fill="#5b6472"/>
    <rect x="30" y="86" width="60" height="50" rx="18" fill="url(#bb-body)" stroke="var(--accent)" stroke-width="4"/>
    <path class="bb-heart" d="M60 118 l-9 -9 a5.5 5.5 0 0 1 9 -6 a5.5 5.5 0 0 1 9 6 z" fill="#ff4d7d"/>
    <g class="bb-arm-l"><path d="M32 96 Q14 108 18 126" stroke="var(--accent)" stroke-width="8" fill="none" stroke-linecap="round"/><circle cx="18" cy="128" r="7" fill="#ffffff" stroke="var(--accent)" stroke-width="3"/></g>
    <g class="bb-arm-r"><path d="M88 96 Q106 84 104 66" stroke="var(--accent)" stroke-width="8" fill="none" stroke-linecap="round"/><circle cx="104" cy="63" r="7" fill="#ffffff" stroke="var(--accent)" stroke-width="3"/></g>
    <rect x="40" y="134" width="12" height="18" rx="5" fill="var(--accent)"/><rect x="68" y="134" width="12" height="18" rx="5" fill="var(--accent)"/>
    <ellipse cx="44" cy="155" rx="12" ry="6" fill="#1b2433"/><ellipse cx="76" cy="155" rx="12" ry="6" fill="#1b2433"/>
  </g>
</svg>`;

  // ---------- what Buddy says ----------
  // const clean = (t) => t.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim(); // for the voice  (v2.3)
  // v3.6: only words are spoken — emojis and symbols (= + → / · * < > { } # …) are dropped or become a short pause (comma),
  // so "Discipline + Consistency = Transformation" sounds like "Discipline, Consistency, Transformation".
  const clean = (t) => t
    .replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu, ', ') // emojis, arrows, signs → pause
    .replace(/(\d(?:\s*[AP]M)?)\s*[–—-]\s*(?=\d)/gi, '$1 to ') // "10 AM – 1 PM" → "10 AM to 1 PM"
    .replace(/\s[-–—]+\s/g, ', ')                       // spaced dashes → pause
    .replace(/[=+|/\\·•»«>]+/g, ', ')                      // joining symbols → pause
    .replace(/[*_#~^`"“”{}[\]<]+/g, ' ')                   // decoration → nothing
    .replace(/[()]/g, ', ')                               // brackets → pause
    .replace(/\.{2,}|…/g, '. ')                           // "..." → full stop
    .replace(/\s+([,.!?])/g, '$1')                        // no space before punctuation
    .replace(/([,.!?])(\s*,)+/g, '$1')                    // no double pauses
    .replace(/^[\s,.!?]+|[\s,]+$/g, '')
    .replace(/\s+/g, ' ').trim();
  function lines() {
    const c = DR.coach, g = c.greeting(), k = DR.store.today();
    // return [`${g.title} ${g.emoji} ${g.sub}`, c.coachLine(k), '💭 ' + c.thought(), DR.coach.t('cheer.step', { pct: DR.store.dayScore(k).pct })];  (v2.3)
    const V = DR.variety, q = V && V.quote(); // v2.8: online quote (no repeats) and generated lines
    // return [`${g.title} ${g.emoji} ${g.sub}`, c.coachLine(k), q ? '💬 ' + q : '💭 ' + c.thought(), c.mix(), …, c.mix()];  (v2.8)
    const L = [`${g.title} ${g.emoji} ${g.sub}`, c.coachLine(k), q ? '💬 ' + q : '💭 ' + c.thought(), c.mix(), DR.store.dayScore(k).pct > 0 ? DR.coach.t('cheer.step', { pct: DR.store.dayScore(k).pct }) : c.mix(), c.mix()]; // no "0%! keep going"
    if (DR.ninja && DR.ninja.on()) L.splice(1, 0, c.t('ninja.lines'), c.t('ninja.lines')); // v3.4: mission lines in Cyber Ninja
    return L;
  }
  function nextLine() { const L = lines(); const t = L[turn % L.length]; turn++; return t; }

  function sound(text) {
    const v = S().botVoice || 'beep';
    if (v === 'off') return;
    // if (v === 'speak' && 'speechSynthesis' in window) {
    //   speechSynthesis.cancel();
    //   const u = new SpeechSynthesisUtterance(clean(text)); u.lang = DR.coach.lang() === 'english' ? 'en-IN' : 'hi-IN'; u.rate = 1.02; u.pitch = 1.3;
    //   speechSynthesis.speak(u); return;
    // }  (v2.3: on Chrome Android speak() right after cancel() was often silent, and no voice was chosen)
    if (v === 'speak' && 'speechSynthesis' in window) { speak(text); return; } // v3.1
    try { // two-tone "beep-boop"
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const now = audio.currentTime;
      [[660, 0], [880, 0.12], [990, 0.22]].forEach(([f, t]) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, now + t);
        g.gain.exponentialRampToValueAtTime(0.18, now + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.11);
        o.connect(g).connect(audio.destination); o.start(now + t); o.stop(now + t + 0.12);
      });
    } catch (e) { /* audio not available */ }
  }

  // v3.1: pick a voice for the language (falls back to an Indian-English or any voice), and wait a moment after cancel().
  function speak(text) {
    const s = window.speechSynthesis, lang = DR.coach.lang() === 'english' ? 'en-IN' : 'hi-IN';
    const go = () => {
      const u = new SpeechSynthesisUtterance(clean(text)), vs = s.getVoices(), norm = (x) => x.replace('_', '-').toLowerCase();
      u.lang = lang; u.rate = C().BOT_SPEAK_RATE; u.pitch = C().BOT_SPEAK_PITCH;
      // u.voice = vs.find((x) => norm(x.lang) === lang.toLowerCase()) || vs.find((x) => norm(x.lang).startsWith(lang.slice(0, 2))) || vs.find((x) => norm(x.lang) === 'en-in') || null;  (v3.1)
      // v3.3: best-sounding voice — right language first, then the most natural (Google/Natural/Neural) one
      const score = (x) => (norm(x.lang) === lang.toLowerCase() ? 6 : norm(x.lang).startsWith(lang.slice(0, 2)) ? 4 : norm(x.lang) === 'en-in' ? 2 : 0) + (C().BOT_VOICE_PREFER.test(x.name) ? 1 : 0);
      u.voice = vs.filter((x) => score(x) >= 2).sort((a, b) => score(b) - score(a))[0] || null;
      // s.resume(); s.speak(u);  (v3.5: one long flat line)
      // v3.6: one utterance per sentence, each with a tiny change in speed and pitch — sounds more like a person talking
      const parts = (u.text.match(/[^.!?]+[.!?]*/g) || [u.text]).map((x) => x.trim()).filter((x) => /[\p{L}\p{N}]/u.test(x)), j = C().BOT_SPEAK_JITTER;
      s.resume();
      parts.forEach((p) => { const w = new SpeechSynthesisUtterance(p); w.lang = u.lang; w.voice = u.voice; w.rate = u.rate * (1 + (Math.random() - 0.5) * j); w.pitch = u.pitch * (1 + (Math.random() - 0.5) * j); s.speak(w); });
    };
    if (s.speaking || s.pending) { s.cancel(); setTimeout(go, C().BOT_SPEAK_GAP_MS); } else go();
  }
  function stopTalk() { clearTimeout(hideT); clearInterval(typeT); clearInline(); if (bubble) bubble.hidden = true; if (el) el.classList.remove('talking'); } // v3.1

  // v2.6: in its home corner Buddy speaks *inside* the greeting line next to it (nothing gets covered);
  // dragged anywhere else it uses the floating bubble. The bubble element stays the screen-reader status either way.
  function inlineTarget() {
    if (pos()) return null; // moved by the user
    const line = document.querySelector('.greet-line'); if (!line || !el) return null;
    const a = line.getBoundingClientRect(), b = el.getBoundingClientRect();
    return a.height && a.bottom > 0 && a.top < innerHeight && Math.abs(a.top - b.top) < C().BOT_H ? line : null;
  }
  function clearInline() { document.querySelectorAll('.greet-say').forEach((n) => n.remove()); }
  function say(text, withSound) {
    // if (!el || !S().bot) return;  (v2.3)
    if (!el || !S().bot || partying) return; // v3.0: no talking mid-dance
    clearTimeout(hideT); clearInterval(typeT); clearInline();
    el.classList.add('talking');
    const line = inlineTarget(), box = line ? DR.h('span.greet-say', { 'aria-hidden': 'true' }) : null; // v2.6
    if (line) line.append(box);
    // placeBubble(); bubble.hidden = false; bubble.textContent = ''; bubble.classList.toggle('sr-only', !!line);  (v2.3)
    bubble.classList.toggle('sr-only', !!line); placeBubble(text); bubble.hidden = false; bubble.textContent = ''; // v2.6: sized for the whole text
    let i = 0; const chars = [...text];
    // typeT = setInterval(() => { bubble.textContent = chars.slice(0, ++i).join(''); if (i >= chars.length) { clearInterval(typeT); el.classList.remove('talking'); } }, C().BOT_TYPE_MS);  (v2.3)
    if (line) bubble.textContent = text; // screen readers get the whole line at once
    typeT = setInterval(() => { const t = chars.slice(0, ++i).join(''); if (line) box.textContent = t; else bubble.textContent = t; if (i >= chars.length) { clearInterval(typeT); el.classList.remove('talking'); } }, C().BOT_TYPE_MS);
    if (withSound) sound(text);
    // hideT = setTimeout(() => { bubble.hidden = true; el.classList.remove('talking'); }, C().BOT_SAY_MS + chars.length * C().BOT_TYPE_MS);  (v2.3)
    hideT = setTimeout(() => { bubble.hidden = true; el.classList.remove('talking'); if (box) { box.classList.add('out'); setTimeout(() => box.remove(), 300); } }, C().BOT_SAY_MS + chars.length * C().BOT_TYPE_MS);
  }
  // v3.0: party — Buddy hops to the middle, grows, dances with a little tune, then goes home.
  function party() {
    if (!el || partying || !S().botDance || document.querySelector('dialog[open]') || document.body.classList.contains('locked')) return cheer();
    partying = true; holdUntil = Date.now() + C().BOT_DANCE_MS + 2000; el.classList.remove('mini', 'mini-left');
    const home = { x: parseFloat(el.style.left), y: parseFloat(el.style.top) };
    el.style.setProperty('--dance-scale', C().BOT_DANCE_SCALE);
    el.classList.add('party-move');
    clearInterval(typeT); clearTimeout(hideT); if (bubble) bubble.hidden = true; el.classList.remove('talking'); // no stray bubble mid-dance
    el.style.left = Math.round(innerWidth / 2 - C().BOT_W / 2) + 'px'; el.style.top = Math.round(innerHeight * C().BOT_DANCE_Y - C().BOT_H / 2) + 'px';
    setTimeout(() => { if (!el) return; el.classList.add('dancing'); if (S().danceMusic && DR.sound) DR.sound.tune(); }, 550);
    setTimeout(() => {
      if (!el) { partying = false; return; }
      el.classList.remove('dancing'); el.style.left = home.x + 'px'; el.style.top = home.y + 'px';
      setTimeout(() => { if (el) { el.classList.remove('party-move'); placeBubble(); } partying = false; tuck(); }, 650);
    }, 550 + C().BOT_DANCE_MS);
  }
  function cheer(text) { if (!el) return; el.classList.remove('jump'); void el.offsetWidth; el.classList.add('jump'); if (text) say(text, true); setTimeout(() => el && el.classList.remove('jump'), 1600); }

  // ---------- position + drag ----------
  const pos = () => DR.store.local.ui.botPos;
  function defaultPos() { const top = (document.querySelector('.topbar') || { getBoundingClientRect: () => ({ bottom: 60 }) }).getBoundingClientRect().bottom; return { x: innerWidth - C().BOT_W - 10, y: top + 8 }; }
  function clamp(p) { const nav = document.querySelector('.nav'), navH = nav && getComputedStyle(nav).position === 'fixed' && innerWidth < 900 ? nav.offsetHeight : 0;
    return { x: Math.min(Math.max(4, p.x), innerWidth - C().BOT_W - 4), y: Math.min(Math.max(4, p.y), innerHeight - C().BOT_H - navH - 4) }; }
  function apply(p) { p = clamp(p || pos() || defaultPos()); el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; placeBubble(); return p; }
  // function placeBubble() {  (v2.3: always beside Buddy — long text could run off screen or sit on content)
  //   if (!bubble || !el) return; const r = el.getBoundingClientRect(), right = r.left + r.width / 2 > innerWidth / 2;
  //   bubble.classList.toggle('left', right); bubble.style.top = Math.max(8, r.top + 6) + 'px';
  //   if (right) { bubble.style.right = innerWidth - r.left + 8 + 'px'; bubble.style.left = 'auto'; } else { bubble.style.left = r.right + 8 + 'px'; bubble.style.right = 'auto'; }
  // }
  // v2.6: measure the full text first, then put the bubble beside, above or below Buddy — wherever it all fits on screen.
  function placeBubble(text) {
    if (!bubble || !el || bubble.classList.contains('sr-only')) return;
    const r = el.getBoundingClientRect(), pad = 8, gap = 8, cl = (v, a, b) => Math.min(Math.max(v, a), Math.max(a, b));
    const nav = document.querySelector('.nav'), navH = nav && getComputedStyle(nav).position === 'fixed' && innerWidth < 900 ? nav.offsetHeight : 0;
    const spaceL = r.left - gap - pad, spaceR = innerWidth - r.right - gap - pad;
    const side = Math.max(spaceL, spaceR) >= C().BOT_BUBBLE_MIN_W ? (spaceR >= spaceL ? 'right' : 'left') : (r.top > innerHeight - navH - r.bottom ? 'above' : 'below');
    const maxW = Math.min(side === 'left' ? spaceL : side === 'right' ? spaceR : innerWidth - 2 * pad, C().BOT_BUBBLE_MAX_W);
    const keep = bubble.textContent, wasHidden = bubble.hidden;
    Object.assign(bubble.style, { inlineSize: '', minBlockSize: '', maxInlineSize: maxW + 'px', left: '0px', top: '0px', right: 'auto' });
    bubble.hidden = false; if (text) bubble.textContent = text;
    const w = bubble.offsetWidth, hh = bubble.offsetHeight;
    bubble.textContent = keep; bubble.hidden = wasHidden;
    let x, y;
    if (side === 'right') { x = r.right + gap; y = r.top + 6; } else if (side === 'left') { x = r.left - gap - w; y = r.top + 6; }
    else { x = r.left + r.width / 2 - w / 2; y = side === 'below' ? r.bottom + gap : r.top - gap - hh; }
    x = cl(x, pad, innerWidth - w - pad); y = cl(y, pad, innerHeight - navH - hh - pad);
    Object.assign(bubble.style, { left: x + 'px', top: y + 'px', inlineSize: w + 'px', minBlockSize: hh + 'px' }); // fixed size: no jumping while it types
    bubble.dataset.side = side;
    bubble.style.setProperty('--tail', side === 'left' || side === 'right' ? cl(r.top + 30 - y, 14, hh - 14) + 'px' : cl(r.left + r.width / 2 - x, 14, w - 14) + 'px');
  }
  function drag() {
    let sx = 0, sy = 0, ox = 0, oy = 0, moved = false, down = false;
    el.addEventListener('pointerdown', (e) => { down = true; moved = false; sx = e.clientX; sy = e.clientY; const r = el.getBoundingClientRect(); ox = r.left; oy = r.top; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => {
      if (!down) return; const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < C().BOT_DRAG_PX) return;
      moved = true; el.classList.add('dragging'); apply({ x: ox + dx, y: oy + dy });
    });
    el.addEventListener('pointerup', () => {
      if (!down) return; down = false; el.classList.remove('dragging');
      if (moved) { const r = el.getBoundingClientRect(); DR.store.local.ui.botPos = { x: Math.round(r.left), y: Math.round(r.top) }; DR.store.persistLocal(); }
    });
    // el.addEventListener('click', (e) => { if (moved) { e.preventDefault(); moved = false; return; } cheer(); say(nextLine(), true); });  (v2.3)
    // el.addEventListener('click', (e) => { if (moved) { e.preventDefault(); moved = false; return; } wake(); cheer(); say(nextLine(), true); }); // v2.9: a tap also brings a tucked Buddy back
    // el.addEventListener('dblclick', () => { DR.store.local.ui.botPos = null; DR.store.persistLocal(); apply(defaultPos()); }); // double tap: back home
    // v3.1: a double tap fired two taps first (two messages started) and the bubble kept its old place → looked broken.
    // Now a tap waits BOT_DBL_MS; a double tap cancels it, stops any talking, goes home, then talks in the right place.
    let tapT = 0;
    el.addEventListener('click', (e) => {
      if (moved) { e.preventDefault(); moved = false; return; }
      clearTimeout(tapT); tapT = setTimeout(() => { wake(); cheer(); say(nextLine(), true); }, C().BOT_DBL_MS);
    });
    el.addEventListener('dblclick', (e) => {
      e.preventDefault(); clearTimeout(tapT); stopTalk();
      DR.store.local.ui.botPos = null; DR.store.persistLocal(); apply(defaultPos());
      setTimeout(() => say(DR.coach.t('say.botHome'), false), C().BOT_DBL_MS);
    });
  }

  function mount() {
    if (el || !S().bot) return;
    if ('speechSynthesis' in window) { speechSynthesis.getVoices(); speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', () => speechSynthesis.getVoices()); } // load voices early
    el = DR.h('button.bot', { type: 'button', 'aria-label': 'Buddy — tap to hear a message. Drag to move. Double tap to put it back.' });
    el.innerHTML = SVG; // fixed markup above, no user text
    bubble = DR.h('div.bot-bubble', { role: 'status', hidden: true });
    document.body.append(el, bubble);
    apply(); drag();
    addEventListener('resize', () => el && apply());
    addEventListener('scroll', tuck, { passive: true }); tuck(); // v2.9
    // v3.3: Buddy now speaks by default — move the old default "beep" to voice once (a later choice in Settings is kept).
    // Done after `el` exists: saving re-renders, and a second mount() must see Buddy already there.
    if (S().botVoiceV !== 2) { if (S().botVoice === 'beep') S().botVoice = 'speak'; DR.store.setSetting('botVoiceV', 2); }
  }
  // v2.9: while the page is scrolled down, Buddy shrinks and tucks into the screen edge so it doesn't cover the list.
  let holdUntil = 0;
  function tuck() {
    if (!el) return;
    const mini = scrollY > C().BOT_MINI_SCROLL && Date.now() > holdUntil && !el.classList.contains('talking');
    const r = el.getBoundingClientRect(), leftSide = r.left + r.width / 2 < innerWidth / 2;
    el.classList.toggle('mini', mini); el.classList.toggle('mini-left', mini && leftSide);
  }
  function wake() { holdUntil = Date.now() + C().BOT_SAY_MS + 3000; el.classList.remove('mini', 'mini-left'); setTimeout(tuck, C().BOT_SAY_MS + 3100); }
  // function unmount() { if (el) { el.remove(); bubble.remove(); el = bubble = null; } }
  function unmount() { clearInterval(typeT); clearTimeout(hideT); clearInline(); removeEventListener('scroll', tuck); if (el) { el.remove(); bubble.remove(); el = bubble = null; } } // v2.3: stop typing timers too

  // Speak on open, and when morning/afternoon/evening/night changes (called by the app's 1-minute tick).
  function tick(first) {
    if (!S().bot) return unmount();
    mount(); if (!el || DR.coach.needsProfile() || document.body.classList.contains('locked')) return;
    const p = DR.coach.part();
    if (first || p !== lastPart) { lastPart = p; const g = DR.coach.greeting(); setTimeout(() => say(`${g.title} ${g.emoji} ${g.sub}`, false), first ? C().BOT_FIRST_MS : 0); }
  }

  // DR.bot = { party, tick, say, cheer, mount, unmount, nextLine };
  DR.bot = { party, tick, say, cheer, mount, unmount, nextLine, testVoice: () => { if (!el) mount(); say(DR.coach.t('say.voiceTest'), true); } }; // v3.1
})();
