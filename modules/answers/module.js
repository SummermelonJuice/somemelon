// 模块：答案书 —— 心里默念一个问题，翻开看看。问题与答案只留在本机浏览器，不上传。
const ANSWERS = [
  { text: '是的，别再犹豫了。', note: '犹豫的时间都够做完一半了' },
  { text: '现在就去。' },
  { text: '再等等，时机还没到。', note: '好饭不怕晚' },
  { text: '换个方向试试。' },
  { text: '你心里早有答案。', note: '只是想要个人点头' },
  { text: '别问，问就是不行。' },
  { text: '值得冒险。' },
  { text: '先睡一觉再说。', note: '明天的问题交给明天的你' },
  { text: '这事没那么急。' },
  { text: '去问问你信任的人。' },
  { text: '算了吧，省点力气。' },
  { text: '会有人帮你的。' },
  { text: '你想太多了。' },
  { text: '立刻、马上、现在。' },
  { text: '再试最后一次。' },
  { text: '不值得。' },
  { text: '保持沉默。', note: '这次不说比较好' },
  { text: '说出来。' },
  { text: '结果会比你想象的好。' },
  { text: '先把手头的事做完。' },
  { text: '运气站在你这边。' },
  { text: '这不是重点。' },
  { text: '重点是你想不想。' },
  { text: '别被别人的意见带走。' },
  { text: '明天再说。' },
  { text: '需要一点勇气。', note: '就一点点' },
  { text: '放弃也是一种选择。' },
  { text: '继续，别停。' },
  { text: '稍微改一下计划。' },
  { text: '这次听直觉的。' },
  { text: '会有转机的。' },
  { text: '先准备，再出发。' },
  { text: '不必完美。', note: '完成比完美重要' },
  { text: '试试看，输了也不亏。' },
  { text: '把它写下来。' },
  { text: '你会后悔的——所以别做。' },
  { text: '去做吧，以后会感谢现在的你。' },
  { text: '有人在等你。' },
  { text: '休息一下。' },
  { text: '这件事该翻篇了。' },
  { text: '相信第一次的直觉。' },
  { text: '需要更多耐心。' },
  { text: '别一个人扛。' },
  { text: '答案在下一杯奶茶里。', note: '先去喝一杯' },
  { text: '今天不宜做决定。' },
  { text: '宜：立刻行动。' },
  { text: '忌：想太多。' },
  { text: '大胆一点。' },
  { text: '先别管别人的进度。' },
  { text: '这个问题问错了。', note: '换个问法' },
];

export default {
  id: 'answers',
  title: '答案书',
  desc: '心里默念一个问题，翻开看看',
  icon: new URL('./icon.svg', import.meta.url).href,
  css: new URL('./module.css', import.meta.url).href,
  tags: ['fun'],

  mount(el, { h, store, reducedMotion }) {
    const MAX_HIST = 5;
    let last = -1;
    let busy = false;

    const input = h('input', {
      class: 'an-q', type: 'text', maxlength: '60', 'aria-label': '你的问题',
      placeholder: '先在心里想一个问题，也可以写在这里',
    });
    const page = h('div', { class: 'an-page', 'aria-live': 'polite' },
      h('span', { class: 'an-no' }, '—'),
      h('p', { class: 'an-answer' }, '把问题想好，然后翻开这一页。'));
    const book = h('div', {
      class: 'an-book', role: 'button', tabindex: '0', 'aria-label': '翻开答案书',
      onclick: flip,
      onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } },
    },
      h('div', { class: 'an-cover' }, h('b', {}, '答案书'), h('span', {}, '点我翻开')),
      page);
    const hist = h('div', { class: 'an-hist' });
    const btn = h('button', { class: 'btn an-btn', type: 'button', onclick: flip },
      readHist().length ? '再翻一次' : '翻开看看');

    function readHist() {
      const list = store.get('answers:hist', []);
      return Array.isArray(list) ? list : [];
    }

    function renderHist() {
      const list = readHist();
      hist.replaceChildren(
        ...(list.length
          ? [
              h('p', { class: 'an-hist-title' }, '最近翻到'),
              h('ul', {}, list.map(x => h('li', {}, x.q ? `${x.q} → ${x.t}` : x.t))),
              h('button', { class: 'an-clear', type: 'button', onclick: () => { store.set('answers:hist', []); renderHist(); } }, '清空记录'),
            ]
          : [h('p', { class: 'an-hist-title' }, '问题和答案只存在你的浏览器里，不会上传。')])
      );
    }

    function flip() {
      if (busy) return;
      busy = true;
      book.classList.add('flipping');
      const wait = reducedMotion?.() ? 0 : 480;
      setTimeout(() => {
        let i;
        do { i = Math.floor(Math.random() * ANSWERS.length); } while (i === last);
        last = i;
        const a = ANSWERS[i];
        page.replaceChildren(
          h('span', { class: 'an-no' }, `No.${String(i + 1).padStart(2, '0')}`),
          h('p', { class: 'an-answer' }, a.text),
          ...(a.note ? [h('p', { class: 'an-note' }, a.note)] : [])
        );
        book.classList.remove('flipping');
        book.classList.add('open');
        const list = readHist();
        list.unshift({ q: input.value.trim().slice(0, 60), t: a.text });
        store.set('answers:hist', list.slice(0, MAX_HIST));
        btn.textContent = '再翻一次';
        renderHist();
        busy = false;
      }, wait);
    }

    el.replaceChildren(
      h('div', { class: 'an' },
        input,
        book,
        btn,
        hist)
    );
    renderHist();
  },
};
