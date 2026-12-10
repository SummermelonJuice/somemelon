// 攻略列表页
import { $, h, onReady } from './core.js';
import { guides, guideCard } from './guides.js';

onReady(() => {
  const host = $('[data-guides]');
  if (!host) return;
  host.replaceChildren(...guides.map(g => guideCard(g, h)));
});
