// 模块：每日御神签 —— 用来验证模块契约的最小示例
// 契约：只依赖 core.js 公开 API；样式写在 module.css，由内核按需注入；失败只影响自己的容器

const FORTUNES = [
  { rank: '大吉', text: '瓜田丰收，今天想做的事都会顺。', good: '写东西、表白、吃西瓜', bad: '熬夜' },
  { rank: '大吉', text: '灵感爆棚的一天，别浪费。', good: '开始新项目、动手改代码', bad: '拖延' },
  { rank: '中吉', text: '稳中有进，先别急着推翻重来。', good: '整理房间、读完一篇长文', bad: '冲动消费' },
  { rank: '小吉', text: '小确幸会出现在下午。', good: '散步、给朋友发消息', bad: '空腹喝咖啡' },
  { rank: '吉', text: '平常的一天，也值得好好过。', good: '早睡、记一笔账', bad: '刷短视频到凌晨' },
  { rank: '末吉', text: '先别急，再等一等。', good: '备份文件、多喝水', bad: '做重大决定' },
];

export default {
  id: 'omikuji',
  title: '每日御神签',
  desc: '每天一签，看看今天的运势',
  icon: new URL('./icon.svg', import.meta.url).href,
  css: new URL('./module.css', import.meta.url).href,
  tags: ['fun'],

  mount(el, { store, h }) {
    const today = new Date().toISOString().slice(0, 10);
    const key = `omikuji:${today}`;
    let idx = store.get(key, null);
    if (idx === null) {
      idx = Math.floor(Math.random() * FORTUNES.length);
      store.set(key, idx);
    }
    const f = FORTUNES[idx];

    el.replaceChildren(
      h('div', { class: 'omikuji' },
        h('div', { class: 'omikuji-slip' },
          h('div', { class: 'omikuji-rank' }, f.rank),
          h('p', { class: 'omikuji-text' }, f.text),
          h('div', { class: 'omikuji-luck' },
            h('div', {}, h('b', {}, '宜'), h('span', {}, f.good)),
            h('div', {}, h('b', {}, '忌'), h('span', {}, f.bad)))),
        h('p', { class: 'omikuji-note' }, `今天已经抽过签了，明天再来 · ${today}`))
    );
  },
};
