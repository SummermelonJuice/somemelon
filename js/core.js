// Somemelon 内核：模块唯一可依赖的公开 API。保持极小，gzip 目标 < 4KB
export const SITE_ROOT = new URL('../', import.meta.url);

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** 极简 createElement：h('div', {class:'x', onclick:fn}, child, [children]) */
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(3)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

/** 事件总线：模块之间只通过它通信，禁止互相直接引用 */
const handlers = new Map();
export const bus = {
  on(evt, fn) {
    if (!handlers.has(evt)) handlers.set(evt, []);
    handlers.get(evt).push(fn);
    return () => bus.off(evt, fn);
  },
  off(evt, fn) {
    const list = handlers.get(evt);
    const i = list ? list.indexOf(fn) : -1;
    if (i > -1) list.splice(i, 1);
  },
  emit(evt, data) {
    for (const fn of [...(handlers.get(evt) || [])]) {
      try { fn(data); } catch (e) { console.error(`[bus:${evt}]`, e); }
    }
  },
};

/** 本地存储：JSON 序列化 + 异常兜底（隐私模式下不抛错） */
export const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 忽略 */ }
  },
};

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
export const rand = (a, b) => a + Math.random() * (b - a);
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function debounce(fn, ms = 200) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

export function onReady(fn) {
  if (document.readyState !== 'loading') fn();
  else document.addEventListener('DOMContentLoaded', fn, { once: true });
}

/** 进入视口时触发一次（懒加载、渐显动画、模块延迟挂载都用它） */
export function observe(targets, cb, opts = { threshold: 0.12, rootMargin: '40px' }) {
  const list = typeof targets === 'string' ? $$(targets) : [].concat(targets);
  if (!list.length) return;
  const pending = [];
  for (const el of list) {
    // 零面积元素（比如还没挂载内容的模块容器）永远达不到阈值，直接触发
    if (!el.clientWidth || !el.clientHeight) cb(el);
    else pending.push(el);
  }
  if (!pending.length) return;
  if (!('IntersectionObserver' in window)) { pending.forEach(cb); return; }
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      cb(e.target);
    }
  }, opts);
  pending.forEach(el => io.observe(el));
}

/** 模块样式按需注入，去重 */
const cssDone = new Set();
export function loadCss(href) {
  if (cssDone.has(href)) return;
  cssDone.add(href);
  document.head.append(h('link', { rel: 'stylesheet', href }));
}

/** 挂载模块：注入它的样式，然后交给它自己的 mount */
export async function mountModule(mod, el, ctx) {
  if (mod.css) loadCss(mod.css);
  await mod.mount(el, ctx);
}

export const createCtx = () => ({ bus, store, h, $, $$, SITE_ROOT, reducedMotion });
