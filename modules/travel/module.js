// 模块：旅游攻略 —— 结构化数据 + 分栏渲染，路线与交通优先
// 契约：只依赖 core.js 公开 API；样式写在 module.css，由内核按需注入
import { GUIDE } from './data.js';

function renderBlock(b, h) {
  switch (b.t) {
    case 'h':
      return h('h3', { class: 'tv-h' }, b.text);
    case 'p':
      return h('p', { class: 'tv-p' }, b.text);
    case 'ul':
      return h('ul', { class: 'tv-ul' }, b.items.map(i => h('li', {}, i)));
    case 'note':
      return h('p', { class: 'tv-note' }, b.text);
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

export default {
  id: 'travel',
  title: '旅游攻略',
  desc: '香港麦理浩径东坝环线 · 路线与交通',
  icon: new URL('./icon.svg', import.meta.url).href,
  css: new URL('./module.css', import.meta.url).href,
  tags: ['guide'],

  mount(el, { h, store }) {
    let active = store.get('travel:tab', GUIDE.tabs[0].id);
    if (!GUIDE.tabs.some(t => t.id === active)) active = GUIDE.tabs[0].id;

    const nav = h('div', { class: 'tv-tabs', role: 'tablist' });
    const body = h('div', { class: 'tv-body', role: 'tabpanel' });

    const render = () => {
      const tab = GUIDE.tabs.find(t => t.id === active);
      nav.replaceChildren(
        ...GUIDE.tabs.map(t =>
          h('button', {
            class: 'tv-tab', type: 'button', role: 'tab', 'aria-selected': String(t.id === active),
            onclick: () => { active = t.id; store.set('travel:tab', active); render(); },
          }, t.label))
      );
      body.replaceChildren(...tab.blocks.map(b => renderBlock(b, h)).filter(Boolean));
    };

    el.replaceChildren(
      h('div', { class: 'tv' },
        h('header', { class: 'tv-head' },
          h('h2', { class: 'tv-title' }, GUIDE.title),
          h('p', { class: 'tv-sub' }, GUIDE.subtitle),
          h('div', { class: 'tv-chips' }, GUIDE.chips.map(c => h('span', { class: 'tv-chip' }, c))),
          h('p', { class: 'tv-intro' }, GUIDE.intro)),
        nav,
        body)
    );
    render();
  },
};
