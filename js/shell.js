// 全站外壳：导航、页脚、主题、搜索面板、代码复制、阅读进度、目录高亮、小彩蛋
import { $, $$, h, onReady, debounce, clamp, rand, observe, mountModule, createCtx, reducedMotion, SITE_ROOT } from './core.js';
import { SITE, NAV } from './config.js';
import { loadModules } from './registry.js';

const ICONS = {
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
};

/* ---------- 导航与页脚 ---------- */
function renderNav() {
  const host = $('#site-nav');
  if (!host) return;
  const path = location.pathname.replace(/index\.html$/, '');
  const links = NAV.map(n =>
    h('a', { href: n.href, class: n.cls || null, 'aria-current': path === n.href || (n.href !== '/' && path.startsWith(n.href)) ? 'page' : null }, n.label)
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
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': '搜索', title: '搜索（Ctrl + K）', html: ICONS.search, onclick: openSearch }))))
  );
}

function renderFooter() {
  const host = $('#site-footer');
  if (!host) return;
  host.className = 'site-footer';
  const year = new Date().getFullYear();
  const span = year > SITE.since ? `${SITE.since}–${year}` : `${year}`;
  host.replaceChildren(
    h('p', {}, `© ${span} ${SITE.name} · ${SITE.author}`),
    h('p', {}, SITE.desc, ' · ', h('a', { href: '/rss.xml' }, 'RSS'), ' · 本站无 Cookie、无追踪'),
    h('p', { class: 'footer-note' }, '站内插画与人物为 AI 生成')
  );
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

/* ---------- 看板娘 ---------- */
const GREETINGS = [
  '欢迎来到瓜田～',
  '今天也要好好吃饭哦。',
  '攻略都放在「攻略」里啦。',
  '抽支签再走吧？',
  '答案书知道一切（大概）。',
  '点我可以换一句。',
];

function initMascot() {
  if ($('.mascot')) return;
  const say = h('p', { class: 'mascot-say', 'aria-live': 'polite' });
  let i = 0;
  let timer;
  const show = () => {
    say.textContent = GREETINGS[i];
    say.classList.add('on');
    clearTimeout(timer);
    timer = setTimeout(() => say.classList.remove('on'), 6000);
  };
  const next = () => { i = (i + 1) % GREETINGS.length; show(); };
  const img = h('img', {
    src: '/assets/img/mascot.webp', alt: '看板娘', width: 468, height: 560,
    role: 'button', tabindex: '0', 'aria-label': '看板娘，点一下换一句话',
    onclick: next,
    onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); } },
  });
  document.body.append(h('div', { class: 'mascot' }, say, img));
  // 窄屏内容没有页边距可让，不自动弹气泡，点一下才说
  if (window.innerWidth > 560) setTimeout(show, 1200);
}

/* ---------- 左下角：站主的猫「水饺」 ---------- */
const CAT_LINES = [
  '喵～我是水饺。',
  '别卷了，摸摸我。',
  '今天也按时吃饭了吗？',
  '瓜田的瓜我先尝一口。',
  '点我可以换一句。',
];

function initCat() {
  if ($('.cat')) return;
  const say = h('p', { class: 'cat-say', 'aria-live': 'polite' });
  let i = 0;
  let timer;
  const show = () => {
    say.textContent = CAT_LINES[i];
    say.classList.add('on');
    clearTimeout(timer);
    timer = setTimeout(() => say.classList.remove('on'), 6000);
  };
  const next = () => { i = (i + 1) % CAT_LINES.length; show(); };
  const img = h('img', {
    src: '/assets/img/cat.webp', alt: '水饺', width: 610, height: 600,
    role: 'button', tabindex: '0', 'aria-label': '水饺，点一下换一句话',
    onclick: next,
    onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); } },
  });
  document.body.append(h('div', { class: 'cat' }, img, say));
  if (window.innerWidth > 560) setTimeout(show, 2400);
}

onReady(() => {
  renderNav();
  renderFooter();
  buildSearch();
  initPost();
  initFun();
  initInlineModules();
  initMascot();
  initCat();
});
