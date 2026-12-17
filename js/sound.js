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
  DR.sound = { tune, pop };
})();
