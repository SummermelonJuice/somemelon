// 首页：状态卡、最新文章、模块入口
import { $, h, onReady, SITE_ROOT } from './core.js';
import { STATUS } from './config.js';
import { guides, guideCard } from './guides.js';
import { loadModules } from './registry.js';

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
    statusEl.replaceChildren(...STATUS.map(s => h('div', {}, h('dt', {}, s.label), h('dd', {}, s.value))));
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

  const appsEl = $('[data-apps]');
  if (appsEl) {
    const mods = await loadModules();
    appsEl.replaceChildren(
      ...mods.map(m =>
        h('a', { class: 'app-card', href: `/apps/#/apps/${m.id}` },
          h('img', { src: m.icon, alt: '', width: 44, height: 44 }),
          h('div', {}, h('b', {}, m.title), h('span', {}, m.desc || '')))),
      ...(mods.length ? [] : [h('p', { class: 'muted' }, '还没有模块。')])
    );
  }
});
