// 全站外壳：导航、页脚、主题、搜索面板、代码复制、阅读进度、目录高亮、小彩蛋
import { $, $$, h, bus, store, onReady, debounce, clamp, rand, observe, mountModule, createCtx, reducedMotion, SITE_ROOT } from './core.js';
import { SITE, NAV } from './config.js';
import { loadModules } from './registry.js';

const ICONS = {
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
};

/* ---------- 导航与页脚 ---------- */
function renderNav() {
  const host = $('#site-nav');
  if (!host) return;
  const path = location.pathname.replace(/index\.html$/, '');
  const links = NAV.map(n =>
    h('a', { href: n.href, 'aria-current': path === n.href || (n.href !== '/' && path.startsWith(n.href)) ? 'page' : null }, n.label)
  );
  host.replaceChildren(
    h('nav', { class: 'site-nav', 'aria-label': '主导航' },
      h('div', { class: 'nav-in' },
        h('a', { class: 'brand', href: '/' },
          h('img', { src: '/assets/img/favicon.svg', alt: '', width: 26, height: 26 }),
          SITE.name,
          h('small', {}, '瓜田')),
        h('div', { class: 'nav-links' }, links),
        h('div', { class: 'nav-tools' },
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': '搜索', title: '搜索（Ctrl + K）', html: ICONS.search, onclick: openSearch }),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': '切换主题', title: '切换主题', html: themeIcon(), onclick: toggleTheme }))))
  );
}

function renderFooter() {
  const host = $('#site-footer');
  if (!host) return;
  host.className = 'site-footer';
  host.replaceChildren(
    h('p', {}, `© ${SITE.since}–${new Date().getFullYear()} ${SITE.name} · ${SITE.author}`),
    h('p', {}, SITE.desc, ' · ', h('a', { href: '/rss.xml' }, 'RSS'), ' · 本站无 Cookie、无追踪')
  );
}

/* ---------- 主题 ---------- */
const themeIcon = () => (document.documentElement.dataset.theme === 'night' ? ICONS.sun : ICONS.moon);
function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'night' ? 'light' : 'night';
  document.documentElement.dataset.theme = next;
  store.set('theme', next);
  bus.emit('theme:change', { theme: next });
  const btn = $('[aria-label="切换主题"]');
  if (btn) btn.innerHTML = themeIcon();
}

/* ---------- 搜索面板（Ctrl/Cmd + K） ---------- */
let overlay, input, results, postsCache;
const fetchPosts = async () => {
  if (!postsCache) postsCache = await (await fetch(new URL('blog/index.json', SITE_ROOT))).json();
  return postsCache;
};
async function renderResults(query) {
  const posts = await fetchPosts();
  const key = query.trim().toLowerCase();
  const hits = (key
    ? posts.filter(p => `${p.title} ${p.summary} ${p.snippet} ${p.tags.join(' ')}`.toLowerCase().includes(key))
    : posts
  ).slice(0, 8);
  results.replaceChildren(
    ...hits.map(p => h('li', {}, h('a', { href: p.url }, h('b', {}, p.title), h('span', {}, `${p.date} · ${p.summary}`)))),
    ...(hits.length ? [] : [h('li', {}, h('span', { class: 'muted' }, '没找到相关内容'))])
  );
}
const openSearch = () => { overlay.hidden = false; input.value = ''; renderResults(''); input.focus(); };
const closeSearch = () => { overlay.hidden = true; };

function buildSearch() {
  input = h('input', {
    type: 'search', placeholder: '搜索文章标题、标签、内容…', 'aria-label': '搜索',
    oninput: debounce(e => renderResults(e.target.value), 150),
    onkeydown: e => { if (e.key === 'Enter') $('a', results)?.click(); },
  });
  results = h('ol');
  overlay = h('div', { class: 'overlay', hidden: true, onclick: e => { if (e.target === overlay) closeSearch(); } },
    h('div', { class: 'sheet', role: 'dialog', 'aria-label': '搜索' },
      input, results,
      h('p', { class: 'hint' }, 'Esc 关闭 · Enter 打开第一条 · Ctrl + K 唤起')));
  document.body.append(overlay);
  addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      overlay.hidden ? openSearch() : closeSearch();
    } else if (e.key === 'Escape' && !overlay.hidden) {
      closeSearch();
    }
  });
}

/* ---------- 文章页：复制代码、阅读进度、目录高亮 ---------- */
function initPost() {
  document.addEventListener('click', async e => {
    const btn = e.target.closest?.('[data-copy]');
    if (!btn) return;
    const code = $('pre code', btn.parentElement);
    try {
      await navigator.clipboard.writeText(code.textContent);
      btn.textContent = '已复制';
    } catch {
      btn.textContent = '复制失败';
    }
    setTimeout(() => { btn.textContent = '复制'; }, 1400);
  });

  const bar = $('#progress');
  if (bar) {
    let ticking = false;
    const update = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? clamp(scrollY / max, 0, 1) : 0})`;
      ticking = false;
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  const links = $$('.toc a');
  if (links.length) {
    const heads = links.map(a => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
    const mark = () => {
      let cur = heads[0];
      for (const hd of heads) if (hd.getBoundingClientRect().top < 140) cur = hd;
      links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === `#${cur.id}`));
    };
    addEventListener('scroll', mark, { passive: true });
    mark();
  }
}

/* ---------- 小彩蛋 ---------- */
function initFun() {
  observe('[data-reveal]', el => el.classList.add('in'));
  // 兜底：无论观察器是否触发，1.5 秒后全部显示，绝不留白
  setTimeout(() => $$('[data-reveal]').forEach(el => el.classList.add('in')), 1500);

  $$('[data-type]').forEach(el => {
    const text = el.dataset.type;
    if (reducedMotion()) { el.textContent = text; return; }
    el.textContent = '';
    let i = 0;
    const tick = () => {
      i++;
      el.textContent = text.slice(0, i) + (i < text.length ? '▍' : '');
      if (i < text.length) setTimeout(tick, 70);
    };
    setTimeout(tick, 400);
  });

  if (reducedMotion()) return;
  document.addEventListener('click', e => {
    if (e.target.closest?.('a,button,input,textarea,label')) return;
    for (let i = 0; i < 4; i++) {
      const s = h('span', {
        class: 'burst', text: '✦',
        style: `left:${e.clientX}px;top:${e.clientY}px;--dx:${rand(-60, 60)}px;--dy:${rand(-80, -10)}px;animation-delay:${i * 40}ms`,
      });
      s.addEventListener('animationend', () => s.remove());
      document.body.append(s);
    }
  });
}

/* ---------- 内联模块：<div data-module="模块id"> ---------- */
async function initInlineModules() {
  const els = $$('[data-module]');
  if (!els.length) return;
  const mods = await loadModules();
  const ctx = createCtx();
  observe(els, async el => {
    const mod = mods.find(m => m.id === el.dataset.module);
    if (!mod) { el.append(h('p', { class: 'muted' }, '这个模块不存在。')); return; }
    try {
      await mountModule(mod, el, ctx);
    } catch (e) {
      console.error('[module]', e);
      el.replaceChildren(h('p', { class: 'muted' }, '这个模块加载失败了，稍后再试试。'));
    }
  });
}

onReady(() => {
  renderNav();
  renderFooter();
  buildSearch();
  initPost();
  initFun();
  initInlineModules();
});
