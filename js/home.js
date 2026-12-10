// 首页：攻略入口、状态卡、最新文章（御神签与答案书由 shell.js 的内联模块机制挂载）
import { $, h, onReady, SITE_ROOT } from './core.js';
import { STATUS } from './config.js';
import { guides, guideCard } from './guides.js';

const ICON = {
  tv: '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="12" rx="2"/><path d="M8 3l4 4 4-4"/></svg>',
  music: '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
  game: '<svg viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="11" rx="4"/><path d="M6 12h4M8 10v4M15 11h.01M18 13h.01"/></svg>',
  food: '<svg viewBox="0 0 24 24"><path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M9 4c0 2 1 2 1 4M14 4c0 2 1 2 1 4"/></svg>',
};

onReady(async () => {
  const guidesEl = $('[data-guides]');
  if (guidesEl) {
    guidesEl.replaceChildren(
      ...guides.map(g => guideCard(g, h)),
      ...(guides.length ? [] : [h('p', { class: 'muted' }, '还没有攻略。')])
    );
  }

  const statusEl = $('[data-status]');
  if (statusEl) {
    statusEl.replaceChildren(
      ...STATUS.map(s =>
        h('div', {},
          h('dt', { html: (ICON[s.icon] || '') + s.label }),
          h('dd', {}, s.value)))
    );
  }

  const postsEl = $('[data-posts]');
  if (postsEl) {
    try {
      const posts = await (await fetch(new URL('blog/index.json', SITE_ROOT))).json();
      postsEl.replaceChildren(
        ...posts.slice(0, 4).map(p =>
          h('a', { class: 'post-item', href: p.url },
            h('p', { class: 'post-meta' }, p.date, h('span', {}, '·'), `${p.read} 分钟`),
            h('h3', {}, p.title),
            h('p', {}, p.summary))),
        ...(posts.length ? [] : [h('p', { class: 'muted' }, '还没有文章，去 content/posts 写一篇吧。')])
      );
    } catch {
      postsEl.replaceChildren(h('p', { class: 'muted' }, '文章加载失败。'));
    }
  }
});
