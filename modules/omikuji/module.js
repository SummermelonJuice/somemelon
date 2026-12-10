// 模块：每日御神签 —— 神社风格签纸（竖排），每天最多三签
// 契约：只依赖 core.js 公开 API；样式写在 module.css，由内核按需注入；失败只影响自己的容器
const FORTUNES = [
  { rank: '大吉', text: '瓜田丰收，今天想做的事都会顺。', good: '写东西、表白、吃西瓜', bad: '熬夜', item: '冰镇西瓜', color: '天蓝' },
  { rank: '大吉', text: '灵感爆棚的一天，别浪费。', good: '开始新项目、动手改代码', bad: '拖延', item: '便利贴', color: '柠檬黄' },
  { rank: '中吉', text: '稳中有进，先别急着推翻重来。', good: '整理房间、读完一篇长文', bad: '冲动消费', item: '一杯热茶', color: '薄荷绿' },
  { rank: '中吉', text: '有人正在偷偷关注你。', good: '发条动态、主动打招呼', bad: '已读不回', item: '新耳机', color: '樱粉' },
  { rank: '小吉', text: '小确幸会出现在下午。', good: '散步、给朋友发消息', bad: '空腹喝咖啡', item: '一颗糖', color: '奶白' },
  { rank: '小吉', text: '今天的运气藏在“再试一次”里。', good: '重试、问第二次', bad: '第一次就放弃', item: '橡皮擦', color: '浅紫' },
  { rank: '吉', text: '平常的一天，也值得好好过。', good: '早睡、记一笔账', bad: '刷短视频到凌晨', item: '热水袋', color: '淡蓝' },
  { rank: '吉', text: '慢慢来，比较快。', good: '列清单、一次只做一件事', bad: '同时开五个头', item: '计时器', color: '米黄' },
  { rank: '末吉', text: '先别急，再等一等。', good: '备份文件、多喝水', bad: '做重大决定', item: '雨伞', color: '灰蓝' },
  { rank: '小凶', text: '别慌，这支签的意思是“今天适合躺平”。', good: '休息、吃顿好的', bad: '硬撑、赶进度', item: '抱枕', color: '雾粉' },
];
const MAX_DRAWS = 3;

export default {
  id: 'omikuji',
  title: '每日御神签',
  desc: '每天三签，看看今天的运势',
  icon: new URL('./icon.svg', import.meta.url).href,
  css: new URL('./module.css', import.meta.url).href,
  tags: ['fun'],

  mount(el, { store, h, reducedMotion }) {
    const today = new Date().toISOString().slice(0, 10);
    const key = `omikuji:${today}`;
    // 兼容旧版数据（旧版存的是数字），并过滤掉非法签号
    const saved = store.get(key, null);
    const state = {
      draws: (saved && Array.isArray(saved.draws) ? saved.draws : [])
        .filter(i => Number.isInteger(i) && i >= 0 && i < FORTUNES.length),
    };
    let shaking = false;

    const tube = () =>
      h('div', { class: `omikuji-tube${shaking ? ' is-shaking' : ''}` },
        h('span', { class: 'omikuji-stick' }),
        h('span', { class: 'omikuji-stick' }),
        h('span', { class: 'omikuji-stick' }),
        h('span', { class: 'omikuji-tube-body' }, h('b', {}, '御神籤')));

    const slip = (f, n) =>
      h('div', { class: 'omikuji-slip' },
        h('div', { class: 'omikuji-slip-head' },
          h('span', { class: 'omikuji-seal' }, '御神籤'),
          h('span', { class: 'omikuji-no' }, `第 ${n} 签`)),
        h('div', { class: 'omikuji-slip-main' },
          h('div', { class: 'omikuji-rank' }, f.rank),
          h('p', { class: 'omikuji-text' }, f.text)),
        h('div', { class: 'omikuji-luck' },
          h('div', {}, h('b', {}, '宜'), h('span', {}, f.good)),
          h('div', {}, h('b', {}, '忌'), h('span', {}, f.bad)),
          h('div', {}, h('b', {}, '小物'), h('span', {}, f.item)),
          h('div', {}, h('b', {}, '色'), h('span', {}, f.color))));

    const render = () => {
      const left = MAX_DRAWS - state.draws.length;
      const last = state.draws.length ? FORTUNES[state.draws[state.draws.length - 1]] : null;
      const btn = h('button', {
        class: 'btn omikuji-btn', type: 'button', disabled: left <= 0 || shaking,
        onclick: draw,
      }, left > 0 ? (last ? `再抽一签（还剩 ${left} 次）` : '摇一摇，抽一签') : '今天抽完了');

      el.replaceChildren(
        h('div', { class: 'omikuji' },
          last ? slip(last, state.draws.length) : tube(),
          btn,
          h('p', { class: 'omikuji-note' }, left > 0 ? `今天还能抽 ${left} 次 · 结果只存在本机` : `明天再来 · ${today}`))
      );
    };

    function draw() {
      if (shaking || state.draws.length >= MAX_DRAWS) return;
      shaking = true;
      render();
      const wait = reducedMotion?.() ? 0 : 700;
      setTimeout(() => {
        // 每次抽到不重复的签
        const pool = FORTUNES.map((_, i) => i).filter(i => !state.draws.includes(i));
        state.draws.push(pool[Math.floor(Math.random() * pool.length)]);
        store.set(key, state);
        shaking = false;
        render();
      }, wait);
    }

    render();
  },
};
