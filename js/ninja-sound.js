/* ninja-sound.js — v3.5 background "hacker" sound for the Cyber Ninja theme (optional, Settings → Appearance).
   No audio files: every sound is made live in the browser with random notes, speed, length and pan, so it never
   repeats exactly. A soft low hum plays all the time; on top, random events (typing, data beeps, modem chirp,
   glitch, sonar ping, scan sweep, "access" tone) play every few seconds. Numbers live in CONFIG.NINJA.SOUND.
   Starts after the first tap (browser rule), pauses while the app is hidden, stops when the theme or setting is off,
   and gets quieter while Buddy is speaking. */
(function () {
  const DR = window.DR;
  const K = () => DR.CONFIG.NINJA.SOUND, S = () => DR.store.S();
  let ctx = null, master = null, hum = null, timer = 0, running = false, waitingTap = false;

  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const wanted = () => DR.ninja && DR.ninja.on() && S().ninjaSound === true;
  const vol = () => Math.max(0, Math.min(100, Number(S().ninjaSoundVol) || 0)) / 100 * K().MASTER;
  const noteHz = () => K().ROOT_HZ * 2 ** ((pick(K().SCALE) + 12 * Math.floor(rnd(0, K().OCTAVES))) / 12);

  function audio() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
      // master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);  (v3.5: too quiet)
      // v3.6: master → limiter → speaker, so the volume can go much higher without crackling
      master = ctx.createGain(); master.gain.value = 0;
      const lim = ctx.createDynamicsCompressor ? ctx.createDynamicsCompressor() : null;
      if (lim) { lim.threshold.value = K().LIMIT_DB; lim.ratio.value = K().LIMIT_RATIO; lim.knee.value = 6; lim.attack.value = 0.003; lim.release.value = 0.2; master.connect(lim).connect(ctx.destination); }
      else master.connect(ctx.destination);
    }
    return ctx;
  }
  // one output chain: gain envelope → stereo pan → master
  function out(t, peak, attack, len, pan) {
    const g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    if (p) { p.pan.value = pan ?? rnd(-0.7, 0.7); g.connect(p).connect(master); } else g.connect(master);
    return g;
  }
  function osc(type, f, t, len, peak, pan) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    o.connect(out(t, peak, 0.005, len, pan)); o.start(t); o.stop(t + len + 0.05); return o;
  }
  let noiseBuf = null;
  function noise(t, len, peak, filterType, f, q, pan) {
    if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter();
    s.buffer = noiseBuf; s.loop = true; fl.type = filterType; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    s.connect(fl).connect(out(t, peak, 0.002, len, pan)); s.start(t, rnd(0, 0.9)); s.stop(t + len + 0.05); return fl;
  }

  // ---------- the random events ----------
  const EVENTS = {
    typing(t) { // keyboard clicks in a burst
      const n = Math.round(rnd(5, 28)), pan = rnd(-0.6, 0.6);
      for (let i = 0; i < n; i++) { t += rnd(0.04, 0.16); noise(t, rnd(0.012, 0.03), rnd(0.15, 0.35), 'bandpass', rnd(1800, 4200), rnd(2, 8), pan + rnd(-0.1, 0.1)); }
    },
    data(t) { // computer beeps on random notes
      const n = Math.round(rnd(3, 12)), type = pick(['square', 'triangle', 'sawtooth', 'sine']), step = rnd(0.05, 0.12);
      for (let i = 0; i < n; i++) osc(type, noteHz() * pick([1, 2, 4]), t + i * step, step * rnd(0.5, 0.9), rnd(0.03, 0.07));
    },
    modem(t) { // warbling dial-up chirp
      const len = rnd(0.4, 1.2), o = ctx.createOscillator(), seg = rnd(0.03, 0.08);
      o.type = 'sine'; for (let x = 0; x < len; x += seg) o.frequency.setValueAtTime(rnd(600, 2600), t + x);
      o.connect(out(t, rnd(0.03, 0.06), 0.01, len)); o.start(t); o.stop(t + len + 0.05);
    },
    glitch(t) { // broken digital noise
      const n = Math.round(rnd(3, 9));
      for (let i = 0; i < n; i++) noise(t + i * rnd(0.02, 0.07), rnd(0.01, 0.05), rnd(0.1, 0.25), pick(['highpass', 'bandpass', 'lowpass']), rnd(300, 6000), rnd(1, 15));
    },
    sonar(t) { // ping with echoes
      const f = rnd(900, 2000), pan = rnd(-0.8, 0.8);
      for (let i = 0; i < 4; i++) osc('sine', f, t + i * rnd(0.25, 0.4), 0.6, 0.06 / (i + 1), pan * (i % 2 ? -1 : 1));
    },
    scan(t) { // noise sweep up or down
      const len = rnd(0.6, 1.6), up = Math.random() < 0.5, fl = noise(t, len, rnd(0.04, 0.08), 'bandpass', up ? 300 : 5000, rnd(4, 12));
      fl.frequency.exponentialRampToValueAtTime(up ? rnd(3000, 7000) : rnd(200, 500), t + len);
    },
    access(t) { // short "access granted" chord
      const f = noteHz(); [0, 4, 7].forEach((s, i) => osc('triangle', f * 2 ** (s / 12), t + i * 0.09, 0.35, 0.05, 0));
    },
  };

  // soft background hum (two detuned tones, slowly moving filter)
  function startHum() {
    if (hum || !K().HUM) return;
    const t = ctx.currentTime, f = K().ROOT_HZ / 4 * 2 ** (pick(K().SCALE) / 12), fl = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    fl.type = 'lowpass'; fl.frequency.value = 260; lfo.frequency.value = rnd(0.03, 0.09); lg.gain.value = 140; lfo.connect(lg).connect(fl.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(K().HUM, t + 3);
    const a = ctx.createOscillator(), b = ctx.createOscillator(); a.type = 'sawtooth'; b.type = 'sawtooth'; a.frequency.value = f; b.frequency.value = f * 1.006;
    a.connect(fl); b.connect(fl); fl.connect(g).connect(master); a.start(); b.start(); lfo.start();
    hum = { stop: () => { const n = ctx.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.exponentialRampToValueAtTime(0.0001, n + 0.6); [a, b, lfo].forEach((o) => o.stop(n + 0.7)); } };
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!running) return;
      if (document.visibilityState === 'visible') {
        const w = K().WEIGHTS, list = Object.keys(w).filter((k) => EVENTS[k]), total = list.reduce((s, k) => s + w[k], 0);
        let r = Math.random() * total, kind = list[0];
        for (const k of list) { r -= w[k]; if (r <= 0) { kind = k; break; } }
        try { EVENTS[kind](ctx.currentTime + 0.05); } catch (e) { /* ignore one bad event */ }
      }
      schedule();
    }, rnd(K().GAP_MS[0], K().GAP_MS[1]));
  }
  // quieter while Buddy speaks
  function level() {
    if (!master) return;
    const speaking = 'speechSynthesis' in window && speechSynthesis.speaking;
    master.gain.setTargetAtTime(running && document.visibilityState === 'visible' ? vol() * (speaking ? K().DUCK : 1) : 0, ctx.currentTime, 0.3);
  }

  function start() {
    if (running) return level();
    const a = audio(); if (!a) return;
    const go = () => { running = true; startHum(); level(); schedule(); };
    if (a.state === 'suspended') {
      a.resume().then(() => { if (a.state === 'running') go(); }).catch(() => {});
      if (!waitingTap) { // browsers allow sound only after a tap
        waitingTap = true;
        const tap = () => { waitingTap = false; document.removeEventListener('pointerdown', tap, true); document.removeEventListener('keydown', tap, true); if (wanted()) a.resume().then(go); };
        document.addEventListener('pointerdown', tap, true); document.addEventListener('keydown', tap, true);
      }
      return;
    }
    go();
  }
  function stop() {
    running = false; clearTimeout(timer);
    if (hum) { hum.stop(); hum = null; }
    if (master) master.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
  }
  function apply() { if (wanted()) start(); else stop(); }

  function init() {
    DR.store.onChange((reason) => { if (reason === 'settings') apply(); });
    document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.visibilityState === 'visible') { if (wanted()) ctx.resume(); } else ctx.suspend(); level(); });
    setInterval(level, 500); // follow Buddy's speech and the volume slider
    apply();
  }

  DR.ninjaSound = { init, apply, start, stop, kinds: () => Object.keys(EVENTS) };
})();
