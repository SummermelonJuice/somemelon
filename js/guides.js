// 攻略注册表：新增一篇攻略 = 加一个 guides/<目录>/ + 在这里加一条
// 每篇攻略的目录里需要：index.html（宿主页面）、guide.js（默认导出 mount）、guide.css、数据与图片

export const guides = [
  {
    id: 'hk-maclehose',
    dir: 'travel',
    title: '香港 · 麦理浩径东坝环线',
    desc: '山海徒步 + 维港夜景，2 天 1 夜。路线、交通、口岸、美食、避坑一次看完。',
    cover: '/guides/travel/img/cover.webp',
    tags: ['香港', '徒步', '2天1夜'],
    meta: '8–10km · 罗湖口岸 · 的士直达',
  },
  {
    id: 'hokkaido',
    dir: 'hokkaido',
    title: '北海道 · 札幌 5 天 4 晚',
    desc: '小樽雪景、登别温泉、札幌美食。以札幌为基地，路线、交通、御寒装备一次看完。',
    cover: '/guides/hokkaido/img/cover.webp',
    tags: ['日本', '雪季', '5天4晚'],
    meta: '札幌 4 晚 · JR + 巴士 · 日归温泉',
  },
  {
    id: 'dapeng',
    dir: 'dapeng',
    title: '深圳 · 大鹏半岛 2 天 1 夜',
    desc: '古城、玻璃海、悬崖海岸。路线、交通、美食、住宿一次看完。',
    cover: '/guides/dapeng/img/jiaochangwei.webp',
    tags: ['深圳', '海边', '2天1夜'],
    meta: '住较场尾 · 主要景点免费 · 旺季需预约',
  },
];

/** 攻略卡片（首页与攻略列表页共用） */
export function guideCard(g, h) {
  return h('a', { class: 'guide-card', href: `/guides/${g.dir}/` },
    h('img', { src: g.cover, alt: '', loading: 'lazy' }),
    h('div', { class: 'guide-card-body' },
      h('b', {}, g.title),
      h('p', {}, g.desc),
      g.meta ? h('p', { class: 'guide-meta' }, g.meta) : null,
      h('div', { class: 'guide-card-foot' },
        ...g.tags.map(t => h('span', { class: 'tag' }, t)),
        h('span', { class: 'guide-go' }, '看攻略 →'))));
}
