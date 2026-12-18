/* views/help.js — the user guide shown as a native page of the app (v1.3).
   Single source: content is read from docs/Guide-vX.Y.html (cached offline by sw.js) and restyled here. */
(function () {
  const DR = window.DR;
  const { h } = DR;
  let cache = null; // parsed guide nodes
  const LANG_KEY = 'guide-lang';

  async function loadGuide() {
    if (cache) return cache;
    const res = await fetch(DR.CONFIG.GUIDE_URL);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const doc = new DOMParser().parseFromString(await res.text(), 'text/html'); // scripts in it never run
    const main = doc.querySelector('main');
    main.querySelectorAll('script, .lang, .footer, h1').forEach((n) => n.remove());
    const toc = [...main.querySelectorAll('h2[id]')].map((x) => ({ id: x.id, text: x.textContent }));
    cache = { nodes: [...main.childNodes], toc };
    return cache;
  }

  function setLang(box, l) {
    box.classList.toggle('hi', l === 'hi');
    box.querySelectorAll('.lang-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
    try { localStorage.setItem(LANG_KEY, l); } catch { /* ignore */ }
  }

  async function render(root) {
    if (root.querySelector('.help')) return; // keep scroll position on data changes
    const box = h('article.help');
    const lang = (() => { try { return localStorage.getItem(LANG_KEY) || 'en'; } catch { return 'en'; } })();
    const jump = h('select', { 'aria-label': 'Jump to section', onchange: (e) => {
      const t = box.querySelector('#help-' + e.target.value); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); e.target.value = ''; } },
      h('option', { value: '' }, 'Jump to section…'));
    const head = h('div.help-head.card', null,
      h('div.help-title', null, h('h2', null, 'Help & guide'),
        h('a.btn.small.ghost', { href: DR.CONFIG.GUIDE_URL, target: '_blank', rel: 'noopener' }, 'Open full page')),
      h('div.help-tools', null,
        h('div.seg', { role: 'group', 'aria-label': 'Language' },
          [['en', 'English'], ['hi', 'Hinglish']].map(([v, t]) => h('button.lang-btn', { type: 'button', 'data-lang': v, onclick: () => setLang(box, v) }, t))),
        jump));
    box.append(head, h('p.muted', null, 'Loading guide…'));
    root.replaceChildren(box);
    setLang(box, lang);
    try {
      const g = await loadGuide();
      for (const t of g.toc) jump.append(h('option', { value: t.id }, t.text));
      const body = h('div.help-body');
      // group each h2 and the content after it into a card
      let cardEl = null;
      for (const n of g.nodes) {
        const node = document.importNode(n, true);
        if (node.nodeName === 'H2') { cardEl = h('section.card.help-sec'); node.id = 'help-' + node.id; cardEl.append(node); body.append(cardEl); }
        else if (cardEl) cardEl.append(node); else body.append(node);
      }
      // v3.4: wide tables scroll sideways — let keyboard users focus and scroll them too
      body.querySelectorAll('table').forEach((t) => { t.tabIndex = 0; t.setAttribute('aria-label', 'Table — scroll sideways if needed'); });
      // in-guide #links would change the app route: scroll inside the help page instead
      body.addEventListener('click', (e) => {
        const a = e.target.closest('a[href^="#"]'); if (!a) return;
        e.preventDefault(); const t = box.querySelector('#help-' + a.getAttribute('href').slice(1)); if (t) t.scrollIntoView({ behavior: 'smooth' });
      });
      box.lastChild.replaceWith(body);
    } catch (err) {
      box.lastChild.replaceWith(h('p.card', null, 'Could not load the guide here (' + err.message + '). ',
        h('a', { href: DR.CONFIG.GUIDE_URL, target: '_blank', rel: 'noopener' }, 'Open the guide')));
    }
  }

  DR.views.help = { title: 'Help', render };
})();

/* v1.1–v1.2 Help (iframe), replaced in v1.3 by the native page above:
  function render(root) {
    const url = DR.CONFIG.GUIDE_URL;
    if (root.querySelector('.help-frame')) return;
    root.replaceChildren(
      h('div.help-bar', null, h('h2', null, 'User guide'),
        h('a.btn.small.ghost', { href: url, target: '_blank', rel: 'noopener' }, 'Open in new tab')),
      h('p.muted', null, 'Use the English / Hinglish buttons at the top of the guide.'),
      h('iframe.help-frame', { src: url, title: 'User guide', loading: 'lazy' }));
  }
*/
