/* lock.js — optional PIN lock (device-only). PIN is stored as a salted SHA-256 hash.
   Note: this is a privacy screen for the device, not encryption. */
(function () {
  const DR = window.DR;
  let hiddenAt = 0;

  async function hash(pin, salt) {
    const bytes = new TextEncoder().encode(salt + ':' + pin);
    if (crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', bytes);
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    let x = 0; for (const b of bytes) x = (x * 31 + b) >>> 0; return 'f' + x.toString(16); // fallback (non-https)
  }
  const enabled = () => !!DR.store.local.pinHash;

  async function setPin(pin) {
    const L = DR.store.local;
    if (!pin) { L.pinHash = ''; L.pinSalt = ''; }
    else { L.pinSalt = DR.uid('s'); L.pinHash = await hash(pin, L.pinSalt); }
    DR.store.persistLocal();
  }
  async function check(pin) { const L = DR.store.local; return (await hash(pin, L.pinSalt)) === L.pinHash; }

  function lock() {
    if (!enabled()) return;
    const scr = DR.$('#lock');
    scr.hidden = false; document.body.classList.add('locked');
    const inp = DR.$('#lock-pin'); inp.value = ''; DR.$('#lock-err').textContent = '';
    setTimeout(() => inp.focus(), 50);
  }
  function unlockUI() { DR.$('#lock').hidden = true; document.body.classList.remove('locked'); }

  function init() {
    DR.$('#lock-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (await check(DR.$('#lock-pin').value)) unlockUI();
      else { DR.$('#lock-err').textContent = 'Wrong PIN'; DR.$('#lock-pin').value = ''; }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else if (hiddenAt && enabled()) {
        const mins = Number(DR.store.S().autoLockMinutes) || 0;
        if (Date.now() - hiddenAt >= mins * 60000) lock();
      }
    });
    lock();
  }

  DR.lock = { init, setPin, enabled, lock };
})();
