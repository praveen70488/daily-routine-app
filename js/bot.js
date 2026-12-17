/* bot.js — v2.3: "Buddy", a cartoon bot that floats on screen, talks in a speech bubble and can be dragged anywhere.
   Tap → says something new (greeting, coach line, thought) with a sound (beep or spoken voice, Settings → General).
   Position is saved on this device (local.ui.botPos). Jumps during celebrations (DR.bot.cheer). */
(function () {
  const DR = window.DR;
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
  const clean = (t) => t.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim(); // for the voice
  function lines() {
    const c = DR.coach, g = c.greeting(), k = DR.store.today();
    return [`${g.title} ${g.emoji} ${g.sub}`, c.coachLine(k), '💭 ' + c.thought(), DR.coach.t('cheer.step', { pct: DR.store.dayScore(k).pct })];
  }
  function nextLine() { const L = lines(); const t = L[turn % L.length]; turn++; return t; }

  function sound(text) {
    const v = S().botVoice || 'beep';
    if (v === 'off') return;
    if (v === 'speak' && 'speechSynthesis' in window) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(clean(text)); u.lang = DR.coach.lang() === 'english' ? 'en-IN' : 'hi-IN'; u.rate = 1.02; u.pitch = 1.3;
      speechSynthesis.speak(u); return;
    }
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

  function say(text, withSound) {
    if (!el || !S().bot) return;
    clearTimeout(hideT); clearInterval(typeT);
    el.classList.add('talking');
    placeBubble(); bubble.hidden = false; bubble.textContent = '';
    let i = 0; const chars = [...text];
    typeT = setInterval(() => { bubble.textContent = chars.slice(0, ++i).join(''); if (i >= chars.length) { clearInterval(typeT); el.classList.remove('talking'); } }, C().BOT_TYPE_MS);
    if (withSound) sound(text);
    hideT = setTimeout(() => { bubble.hidden = true; el.classList.remove('talking'); }, C().BOT_SAY_MS + chars.length * C().BOT_TYPE_MS);
  }
  function cheer(text) { if (!el) return; el.classList.remove('jump'); void el.offsetWidth; el.classList.add('jump'); if (text) say(text, true); setTimeout(() => el && el.classList.remove('jump'), 1600); }

  // ---------- position + drag ----------
  const pos = () => DR.store.local.ui.botPos;
  function defaultPos() { const top = (document.querySelector('.topbar') || { getBoundingClientRect: () => ({ bottom: 60 }) }).getBoundingClientRect().bottom; return { x: innerWidth - C().BOT_W - 10, y: top + 8 }; }
  function clamp(p) { const nav = document.querySelector('.nav'), navH = nav && getComputedStyle(nav).position === 'fixed' && innerWidth < 900 ? nav.offsetHeight : 0;
    return { x: Math.min(Math.max(4, p.x), innerWidth - C().BOT_W - 4), y: Math.min(Math.max(4, p.y), innerHeight - C().BOT_H - navH - 4) }; }
  function apply(p) { p = clamp(p || pos() || defaultPos()); el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; placeBubble(); return p; }
  function placeBubble() {
    if (!bubble || !el) return; const r = el.getBoundingClientRect(), right = r.left + r.width / 2 > innerWidth / 2;
    bubble.classList.toggle('left', right); bubble.style.top = Math.max(8, r.top + 6) + 'px';
    if (right) { bubble.style.right = innerWidth - r.left + 8 + 'px'; bubble.style.left = 'auto'; } else { bubble.style.left = r.right + 8 + 'px'; bubble.style.right = 'auto'; }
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
    el.addEventListener('click', (e) => { if (moved) { e.preventDefault(); moved = false; return; } cheer(); say(nextLine(), true); });
    el.addEventListener('dblclick', () => { DR.store.local.ui.botPos = null; DR.store.persistLocal(); apply(defaultPos()); }); // double tap: back home
  }

  function mount() {
    if (el || !S().bot) return;
    el = DR.h('button.bot', { type: 'button', 'aria-label': 'Buddy — tap to hear a message. Drag to move. Double tap to put it back.' });
    el.innerHTML = SVG; // fixed markup above, no user text
    bubble = DR.h('div.bot-bubble', { role: 'status', hidden: true });
    document.body.append(el, bubble);
    apply(); drag();
    addEventListener('resize', () => el && apply());
  }
  // function unmount() { if (el) { el.remove(); bubble.remove(); el = bubble = null; } }
  function unmount() { clearInterval(typeT); clearTimeout(hideT); if (el) { el.remove(); bubble.remove(); el = bubble = null; } } // v2.3: stop typing timers too

  // Speak on open, and when morning/afternoon/evening/night changes (called by the app's 1-minute tick).
  function tick(first) {
    if (!S().bot) return unmount();
    mount(); if (!el || DR.coach.needsProfile() || document.body.classList.contains('locked')) return;
    const p = DR.coach.part();
    if (first || p !== lastPart) { lastPart = p; const g = DR.coach.greeting(); setTimeout(() => say(`${g.title} ${g.emoji} ${g.sub}`, false), first ? C().BOT_FIRST_MS : 0); }
  }

  DR.bot = { tick, say, cheer, mount, unmount, nextLine };
})();
