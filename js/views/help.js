/* views/help.js — the user guide (docs/Guide-vX.Y.html) shown inside the app. */
(function () {
  const DR = window.DR;
  const { h } = DR;

  function render(root) {
    const url = DR.CONFIG.GUIDE_URL;
    if (root.querySelector('.help-frame')) return; // keep the guide's scroll position on data changes
    root.replaceChildren(
      h('div.help-bar', null,
        h('h2', null, 'User guide'),
        h('a.btn.small.ghost', { href: url, target: '_blank', rel: 'noopener' }, 'Open in new tab')),
      h('p.muted', null, 'Use the English / Hinglish buttons at the top of the guide.'),
      h('iframe.help-frame', { src: url, title: 'User guide', loading: 'lazy' }));
  }

  DR.views.help = { title: 'Help', render };
})();
