// 攻略详情页：加载 guides/<目录>/guide.js 并挂载
import { $, h, onReady, mountModule, createCtx } from './core.js';

onReady(async () => {
  const host = $('[data-guide]');
  if (!host) return;
  try {
    const mod = (await import(new URL(`../guides/${host.dataset.guide}/guide.js`, import.meta.url).href)).default;
    await mountModule(mod, host, createCtx());
  } catch (e) {
    console.error('[guide]', e);
    host.replaceChildren(h('p', { class: 'muted' }, '攻略加载失败了，稍后再试试。'));
  }
});
