/* sound.js — v3.0: tiny sounds made in the browser (no audio files): a soft pop and short happy tunes.
   Tunes and their tempo are in CONFIG.TUNES / CONFIG.TUNE_BPM. Browsers allow sound only after a tap,
   which is always true here (sounds follow a tick or a touch). */
(function () {
  const DR = window.DR;
  const C = () => DR.CONFIG;
  let ctx = null;
  const ac = () => { try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch (e) { return null; } };
  function note(a, f, t, len, vol, type) {
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + len + 0.02);
  }
  // A short tune: melody (triangle) + a soft third below (sine). Returns its length in ms.
  function tune() {
    const a = ac(); if (!a) return 0;
    const list = C().TUNES, tn = list[Math.floor(Math.random() * list.length)], beat = 60 / C().TUNE_BPM, base = C().TUNE_BASE_HZ;
    let t = a.currentTime + 0.05;
    for (const [semi, beats] of tn) {
      const f = base * 2 ** (semi / 12), len = beats * beat;
      note(a, f, t, len * 0.95, 0.14, 'triangle'); note(a, f * 2 ** (-4 / 12), t, len * 0.9, 0.05, 'sine');
      t += len;
    }
    return Math.round((t - a.currentTime) * 1000);
  }
  function pop() {
    const a = ac(); if (!a) return;
    const t = a.currentTime, o = a.createOscillator(), g = a.createGain(), f = 500 + Math.random() * 500;
    o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2.2, t + 0.07);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.15, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.14);
  }
  // v3.5: petal tap — a different sound each time (random kind), each tap one note higher so taps make a tune.
  function tap(n, ninja) {
    const a = ac(); if (!a) return;
    const K = C(), sc = K.TAP_SCALE, f = K.TAP_ROOT_HZ * 2 ** (sc[(n || 0) % sc.length] / 12), t = a.currentTime;
    const list = ninja ? K.TAP_SOUNDS_NINJA : K.TAP_SOUNDS, kind = list[Math.floor(Math.random() * list.length)];
    const sweep = (type, f1, f2, len, vol) => { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(a.destination); o.start(t); o.stop(t + len + 0.02); };
    const at = (dt, fn) => { const keep = t; fn(keep + dt); };
    switch (kind) {
      case 'chime': note(a, f, t, 0.6, 0.12, 'sine'); note(a, f * 2, t, 0.4, 0.04, 'sine'); break;
      case 'bubble': sweep('sine', f * 0.6, f * 1.6, 0.14, 0.16); break;
      case 'sparkle': [0, 4, 7, 12].forEach((s2, i) => at(i * 0.045, (tt) => note(a, f * 2 ** (s2 / 12), tt, 0.18, 0.07, 'triangle'))); break;
      case 'pluck': note(a, f, t, 0.25, 0.14, 'triangle'); break;
      case 'drop': sweep('sine', f * 2, f * 0.7, 0.18, 0.15); break;
      case 'bell': note(a, f, t, 0.9, 0.09, 'sine'); note(a, f * 2.76, t, 0.5, 0.03, 'sine'); note(a, f * 5.4, t, 0.25, 0.015, 'sine'); break;
      case 'boing': { const o = a.createOscillator(), g = a.createGain(), l = a.createOscillator(), lg = a.createGain(); o.type = 'sine'; o.frequency.value = f / 2; l.frequency.value = 18; lg.gain.value = f / 8;
        l.connect(lg).connect(o.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.15, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        o.connect(g).connect(a.destination); o.start(t); l.start(t); o.stop(t + 0.37); l.stop(t + 0.37); break; }
      case 'coin': note(a, f, t, 0.08, 0.08, 'square'); at(0.07, (tt) => note(a, f * 4 / 3, tt, 0.25, 0.08, 'square')); break;
      case 'twinkle': [0, 7, 12].forEach((s2, i) => at(i * 0.07, (tt) => note(a, f * 2 * 2 ** (s2 / 12), tt, 0.15, 0.05, 'sine'))); break;
      case 'blip': note(a, f, t, 0.07, 0.07, 'square'); break;
      case 'laser': sweep('sawtooth', f * 3, f / 2, 0.2, 0.06); break;
      case 'glitch': for (let i = 0; i < 4; i++) at(i * 0.03, (tt) => note(a, f * (0.5 + Math.random() * 2), tt, 0.025, 0.05, 'square')); break;
      case 'zap': sweep('square', f / 2, f * 4, 0.12, 0.05); break;
      default: pop();
    }
    return kind;
  }
  // v3.6: tick sound — a bright two-note "ding" when an item is ticked, a soft falling note when unticked
  function tick(up, ninja) {
    const a = ac(); if (!a) return;
    const t = a.currentTime, v = C().TICK_SOUND_VOL, f = C().TAP_ROOT_HZ;
    if (ninja) { if (up) { note(a, f * 1.5, t, 0.06, v * 0.6, 'square'); note(a, f * 2, t + 0.06, 0.12, v * 0.6, 'square'); } else note(a, f, t, 0.1, v * 0.4, 'square'); return; }
    if (up) { note(a, f * 1.5, t, 0.18, v, 'sine'); note(a, f * 2, t + 0.08, 0.35, v, 'sine'); note(a, f * 4, t + 0.08, 0.2, v * 0.25, 'sine'); }
    else { const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f / 2, t + 0.15);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * 0.6, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.18); }
  }
  // DR.sound = { tune, pop };  (v3.0)
  // DR.sound = { tune, pop, tap }; // v3.5
  DR.sound = { tune, pop, tap, tick }; // v3.6
})();
