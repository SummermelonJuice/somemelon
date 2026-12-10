// 攻略：北海道 · 札幌 5 天 4 晚
// 契约：只依赖 core.js 公开 API 与共用渲染器；样式在 assets/css/guide.css，由内核按需注入
import { GUIDE } from './data.js';
import { renderGuide } from '../../js/guide-render.js';

export default {
  id: 'hokkaido',
  title: '北海道 · 札幌 5 天 4 晚',
  css: new URL('../../assets/css/guide.css', import.meta.url).href,

  mount(el, ctx) {
    renderGuide(GUIDE, el, ctx);
  },
};
