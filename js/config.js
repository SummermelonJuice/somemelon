// 站点配置：浏览器与构建脚本共用的唯一数据源（纯数据，无副作用）

export const SITE = {
  name: 'Somemelon',
  author: 'melon king',
  desc: '欢迎来到瓜田，我是瓜王。',
  // 部署后改成你的正式域名；本地构建可用环境变量 SITE_URL 覆盖
  url: (globalThis.process?.env?.SITE_URL || 'https://somemelon.pages.dev').replace(/\/$/, ''),
  since: 2026,
};

// 顶部导航：新增页面只改这里
export const NAV = [
  { label: '首页', href: '/' },
  { label: '文章', href: '/blog/' },
  { label: '攻略', href: '/guides/' },
  { label: '应用', href: '/apps/' },
];

// 首页「状态卡」：手写，不联网。改成你自己的就行
export const STATUS = [
  { label: '最近在追', value: 'Code Geass 反叛的鲁鲁修' },
  { label: '最近在听', value: '《无人的海边》— 霓虹花园' },
  { label: '最近在玩', value: '影之刃零' },
  { label: '最近想吃', value: '啫啫煲' },
];
