// 模块：好玩的东西 —— 一颗点了会炸的炸弹（首页占位用，趣味彩蛋）
const LINES = [
  '轰！……还没做好，别急。',
  '轰！炸弹是假的，位置是真的空。',
  '轰！想到好玩的再告诉我。',
  '轰！再点我也不会炸出功能来。',
];

export default {
  id: 'bomb',
  title: '好玩的东西',
  desc: '点一下试试',
  icon: new URL('./icon.svg', import.meta.url).href,
  css: new URL('./module.css', import.meta.url).href,
  tags: ['fun'],

  mount(el, { h, reducedMotion }) {
    let busy = false;
    let i = 0;
    const msg = h('p', { class: 'bomb-msg', 'aria-live': 'polite' }, '这里还空着，想到好玩的再放进来。');
    const bomb = h('button', {
      class: 'bomb-btn', type: 'button', 'aria-label': '点我试试',
      onclick: boom,
    },
      h('span', { class: 'bomb-fuse' }),
      h('span', { class: 'bomb-body' }));

    function boom() {
      if (busy) return;
      busy = true;
      msg.textContent = LINES[i++ % LINES.length];
      if (!reducedMotion?.()) {
        el.classList.add('is-boom');
        const frag = [];
        for (let n = 0; n < 26; n++) {
          const a = Math.random() * Math.PI * 2;
          const r = 60 + Math.random() * 120;
          frag.push(h('span', {
            class: 'bomb-p',
            style: `--dx:${Math.round(Math.cos(a) * r)}px;--dy:${Math.round(Math.sin(a) * r)}px;--d:${Math.round(Math.random() * 160)}ms`,
          }));
        }
        el.append(...frag);
        setTimeout(() => { el.classList.remove('is-boom'); frag.forEach(p => p.remove()); }, 900);
      }
      setTimeout(() => { busy = false; }, 900);
    }

    el.replaceChildren(h('div', { class: 'bomb' }, bomb, msg));
  },
};
