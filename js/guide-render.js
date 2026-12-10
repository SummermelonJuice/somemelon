// 攻略渲染器：各篇攻略共用。数据由 guides/<目录>/data.js 提供
// 契约：只依赖 core.js 公开 API（h / store），样式在 assets/css/guide.css，由内核按需注入

function renderBlock(b, G, h) {
  const IMG = G.img;
  switch (b.t) {
    case 'h':
      return h('h3', { class: 'tv-h' }, b.text);
    case 'p':
      return h('p', { class: 'tv-p' }, b.text);
    case 'ul':
      return h('ul', { class: 'tv-ul' }, b.items.map(i => h('li', {}, i)));
    case 'note':
      return h('p', { class: 'tv-note' }, b.text);
    case 'cards':
      return h('div', { class: 'tv-cards' },
        b.items.map(i =>
          h('figure', { class: 'tv-card' },
            h('img', { src: IMG(i.img), alt: i.title, loading: 'lazy' }),
            h('figcaption', {}, h('b', {}, i.title), h('p', {}, i.text)))));
    case 'table':
      return h('div', { class: 'tv-table-wrap' },
        h('table', { class: 'tv-table' },
          h('thead', {}, h('tr', {}, b.head.map(c => h('th', {}, c)))),
          h('tbody', {}, b.rows.map(r => h('tr', {}, r.map(c => h('td', {}, c)))))));
    case 'timeline':
      return h('ol', { class: 'tv-timeline' },
        b.items.map(i =>
          h('li', {},
            h('span', { class: 'tv-slot' }, i.slot),
            ...(i.img
              ? [h('div', { class: 'tv-shot' },
                  h('img', { src: IMG(i.img), alt: i.title, loading: 'lazy' }),
                  i.ai ? h('span', { class: 'tv-ai' }, '示意图') : null)]
              : []),
            h('div', { class: 'tv-tl-body' }, h('b', {}, i.title), h('p', {}, i.detail)))));
    case 'steps':
      return h('ol', { class: 'tv-steps' },
        b.items.map(i => h('li', {}, h('b', {}, i.title), h('p', {}, i.text))));
    case 'callout':
      return h('div', { class: `tv-callout tv-${b.kind}` },
        b.title ? h('b', {}, b.title) : null,
        h('p', {}, b.text));
    case 'map':
      return h('figure', { class: 'tv-map' },
        h('img', { src: b.src, alt: b.alt, loading: 'lazy' }),
        h('figcaption', {}, b.caption));
    default:
      return null;
  }
}

export function renderGuide(G, el, { h, store }) {
  const key = `guide:${G.id}:tab`;
  let active = store.get(key, G.tabs[0].id);
  if (!G.tabs.some(t => t.id === active)) active = G.tabs[0].id;

  const nav = h('div', { class: 'tv-tabs', role: 'tablist' });
  // 所有标签页都渲染出来：切页零延迟，打印时也能一次打出全文
  const panels = G.tabs.map(t =>
    h('section', { class: 'tv-panel', 'data-tab': t.id, role: 'tabpanel', hidden: t.id !== active },
      h('h2', { class: 'tv-panel-title' }, t.label),
      ...t.blocks.map(b => renderBlock(b, G, h)).filter(Boolean)));

  const render = () => {
    nav.replaceChildren(
      ...G.tabs.map(t =>
        h('button', {
          class: 'tv-tab', type: 'button', role: 'tab', 'aria-selected': String(t.id === active),
          onclick: () => { active = t.id; store.set(key, active); render(); },
        }, t.label))
    );
    for (const p of panels) p.hidden = p.dataset.tab !== active;
  };

  el.replaceChildren(
    h('div', { class: 'tv' },
      h('header', { class: 'tv-head' },
        G.cover ? h('figure', { class: 'tv-cover' }, h('img', { src: G.cover, alt: G.title })) : null,
        h('h2', { class: 'tv-title' }, G.title),
        h('p', { class: 'tv-sub' }, G.subtitle),
        h('div', { class: 'tv-chips' }, G.chips.map(c => h('span', { class: 'tv-chip' }, c))),
        h('p', { class: 'tv-intro' }, G.intro),
        G.mustKnow
          ? h('div', { class: 'tv-callout tv-key tv-must' },
              h('b', {}, '先看这几点'),
              h('ul', {}, G.mustKnow.map(i => h('li', {}, i))))
          : null),
      nav,
      h('div', { class: 'tv-body' }, panels),
      G.credits ? h('p', { class: 'tv-credits' }, G.credits) : null)
  );
  render();
}
