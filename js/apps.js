// 应用中心：列出全部模块，并按 hash 路由把模块挂到舞台上
import { $, h, onReady, mountModule, createCtx } from './core.js';
import { loadModules } from './registry.js';

onReady(async () => {
  const list = $('[data-apps]');
  const stage = $('[data-stage]');
  if (!list || !stage) return;

  const mods = await loadModules();
  const ctx = createCtx();
  let current = null;

  list.replaceChildren(
    ...mods.map(m =>
      h('a', { class: 'app-card', href: `#/apps/${m.id}` },
        h('img', { src: m.icon, alt: '', width: 44, height: 44 }),
        h('div', {}, h('b', {}, m.title), h('span', {}, m.desc || '')))),
    ...(mods.length ? [] : [h('p', { class: 'muted' }, '还没有模块。')])
  );

  async function route() {
    const id = location.hash.replace(/^#\/apps\//, '');
    const mod = mods.find(m => m.id === id);
    if (current) {
      try { current.unmount?.(); } catch (e) { console.error('[module:unmount]', e); }
      current = null;
    }
    stage.replaceChildren();
    list.hidden = !!mod;
    stage.hidden = !mod;
    if (!mod) return;

    const body = h('div');
    stage.append(
      h('div', { class: 'panel' },
        h('div', { class: 'stage-head' },
          h('a', { class: 'btn ghost', href: '#' }, '← 返回'),
          h('h1', {}, mod.title)),
        body)
    );
    current = mod;
    try {
      await mountModule(mod, body, ctx);
    } catch (e) {
      console.error('[module]', e);
      body.replaceChildren(h('p', { class: 'muted' }, '这个模块加载失败了，稍后再试试。'));
    }
  }

  addEventListener('hashchange', route);
  route();
});
