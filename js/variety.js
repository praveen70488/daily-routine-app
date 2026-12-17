/* variety.js — v2.8: endless variety, so nothing feels repeated.
   - Quotes: when online, about 1,400 quotes (with author) are fetched from CONFIG.QUOTES_URL once every
     CONFIG.QUOTES_REFRESH_DAYS and kept on this device for offline use (not synced, nothing personal is sent).
   - Shuffle bags: every quote / line is used once before any repeats; the order survives reloads.
   - Emoji pools: built from Unicode ranges in CONFIG.EMOJI_POOLS (only cheerful ones are listed there). */
(function () {
  const DR = window.DR;
  const C = () => DR.CONFIG;
  const QKEY = 'dr.quotes.v1', BKEY = 'dr.bags.v1';
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full: variety is optional */ } };

  // ---------- shuffle bag ----------
  function fromBag(name, n) {
    if (!n) return -1;
    const bags = read(BKEY) || {}; let b = bags[name];
    if (!b || b.n !== n || !Array.isArray(b.left) || !b.left.length) {
      const order = Array.from({ length: n }, (_, i) => i);
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      b = { n, left: order };
    }
    const i = b.left.pop(); bags[name] = b; write(BKEY, bags); return i;
  }
  const bagPick = (name, list) => list[fromBag(name, list.length)];

  // ---------- online quotes ----------
  const quotes = () => { const c = read(QKEY); return c && Array.isArray(c.list) ? c.list : []; };
  const quotesAt = () => { const c = read(QKEY); return c ? c.at : 0; };
  async function refresh(force) {
    const S = DR.store.S();
    if (!S.onlineQuotes || !navigator.onLine) return false;
    if (!force && quotes().length && Date.now() - quotesAt() < C().QUOTES_REFRESH_DAYS * 864e5) return false;
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), C().QUOTES_TIMEOUT_MS);
    try {
      const r = await fetch(C().QUOTES_URL, { signal: ctl.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      const list = (j.quotes || []).filter((q) => q && typeof q.quote === 'string' && q.quote.length <= C().QUOTE_MAX_LEN)
        .map((q) => [q.quote.trim(), String(q.author || '').trim().slice(0, 60)]);
      if (!list.length) throw new Error('no quotes');
      write(QKEY, { at: Date.now(), list }); return true;
    } catch (e) { return false; } // offline, blocked or changed: the built-in lines keep working
    finally { clearTimeout(t); }
  }
  function quote() {
    const L = quotes(); if (!L.length || !DR.store.S().onlineQuotes) return null;
    const q = L[fromBag('quotes', L.length)]; return q ? `“${q[0]}”${q[1] ? ' — ' + q[1] : ''}` : null;
  }

  // ---------- emoji pools ----------
  const poolCache = {};
  function pool(name) {
    if (!name || !C().EMOJI_POOLS[name]) return [];
    if (!poolCache[name]) {
      const out = [];
      for (const r of C().EMOJI_POOLS[name]) { const [a, b] = Array.isArray(r) ? r : [r, r]; for (let cp = a; cp <= b; cp++) out.push(String.fromCodePoint(cp)); }
      poolCache[name] = out;
    }
    return poolCache[name];
  }

  function init() { refresh(false); addEventListener('online', () => refresh(false)); }

  DR.variety = { init, refresh, quote, quotes, quotesAt, pool, fromBag, bagPick };
})();
