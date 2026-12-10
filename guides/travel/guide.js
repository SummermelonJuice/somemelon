// 攻略：香港 · 麦理浩径东坝环线
// 契约：只依赖 core.js 公开 API 与共用渲染器；样式在 assets/css/guide.css，由内核按需注入
import { GUIDE } from './data.js';
import { renderGuide } from '../../js/guide-render.js';

export default {
  id: 'hk-maclehose',
  title: '香港 · 麦理浩径东坝环线',
  css: new URL('../../assets/css/guide.css', import.meta.url).href,

  mount(el, ctx) {
    renderGuide(GUIDE, el, ctx);
  },
};
