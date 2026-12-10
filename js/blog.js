// 文章列表页：标签筛选 + 关键词过滤（纯前端，数据来自 blog/index.json）
import { $, h, onReady, debounce, SITE_ROOT } from './core.js';

onReady(async () => {
  const listEl = $('[data-list]');
  const filterEl = $('[data-filters]');
  const searchEl = $('[data-search]');
  if (!listEl) return;

  let posts = [];
  try {
    posts = await (await fetch(new URL('blog/index.json', SITE_ROOT))).json();
  } catch {
    listEl.replaceChildren(h('p', { class: 'muted' }, '文章列表加载失败。'));
    return;
  }

  let tag = new URLSearchParams(location.search).get('tag') || '';
  let key = '';
  const tags = [...new Set(posts.flatMap(p => p.tags))];

  const renderFilters = () =>
    filterEl?.replaceChildren(
      h('button', { class: 'chip', type: 'button', 'aria-pressed': String(!tag), onclick: () => setTag('') }, '全部'),
      ...tags.map(t =>
        h('button', { class: 'chip', type: 'button', 'aria-pressed': String(tag === t), onclick: () => setTag(t) }, t))
    );

  const renderList = () => {
    const k = key.trim().toLowerCase();
    const hits = posts.filter(
      p => (!tag || p.tags.includes(tag)) && (!k || `${p.title} ${p.summary} ${p.snippet} ${p.tags.join(' ')}`.toLowerCase().includes(k))
    );
    listEl.replaceChildren(
      ...hits.map(p =>
        h('a', { class: 'post-item', href: p.url },
          h('p', { class: 'post-meta' }, p.date, h('span', {}, '·'), `${p.read} 分钟`),
          h('h3', {}, p.title),
          h('p', {}, p.summary),
          h('div', { class: 'filters' }, p.tags.map(t => h('span', { class: 'tag' }, t))))),
      ...(hits.length ? [] : [h('p', { class: 'muted' }, '没有符合条件的文章。')])
    );
    history.replaceState(null, '', tag ? `?tag=${encodeURIComponent(tag)}` : location.pathname);
  };

  const setTag = t => { tag = t; renderFilters(); renderList(); };
  searchEl?.addEventListener('input', debounce(e => { key = e.target.value; renderList(); }, 150));

  renderFilters();
  renderList();
});
