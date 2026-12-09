# 个人站点设计文档 v1

> 目标：一个好看、有趣、可扩展、几乎零成本的静态个人博客。
> 原则：**静态优先 · 内核极小 · 功能模块化 · 每一行代码都要有理由**

---

## 1. 需求与约束

| 项 | 决策 | 理由 |
|---|---|---|
| 形态 | 纯静态站点（HTML/CSS/原生 JS） | 无服务器、无数据库、压力≈0、可白嫖免费托管 |
| 构建 | 只有一个 Node 脚本 `tools/build.mjs` | 只在写文章时本地跑一次；产物是纯 HTML，线上零运行时依赖 |
| 扩展 | 「内核 + 模块注册表」插件式架构 | 加新功能 = 加一个文件夹 + 注册一行，不动内核 |
| 评论 | 第三方托管（Giscus，基于 GitHub Discussions） | 零成本、零运维、防spam |
| 聊天/留言 | 后期用 Serverless + 免费 KV/DB，通过统一 `api.js` 抽象 | 后端可随时替换，前端不改 |
| 成本 | 静态托管免费 + 域名可选 | 每月 0 元 |

**不做什么**：不用 React/Vue 等框架、不用 SSG 框架（Next/Astro）、不做服务端渲染、不引外部字体和 CDN 资源（国内访问更稳，也省流量）。

---

## 2. 目录结构

```
（仓库根目录即站点根目录，Cloudflare Pages 直接选根目录发布，无需构建命令）
├─ index.html              首页（Hero + 漫画分镜 + 最新文章/状态/御神签/模块入口）
├─ blog/
│  ├─ index.html           文章列表（标签筛选 + 关键词过滤）
│  ├─ index.json           ← 构建生成：全部文章元数据（首页/列表/搜索共用）
│  └─ posts/<slug>.html    ← 构建生成：预渲染文章页（SEO 友好、无 JS 也可读）
├─ apps/index.html         应用中心（读注册表，hash 路由挂载模块）
├─ 404.html
├─ assets/
│  ├─ css/core.css         变量 + 布局 + 通用组件（唯一核心样式）
│  ├─ css/post.css         文章页专用（代码块、目录、进度条）
│  └─ img/                 favicon 等
├─ js/
│  ├─ config.js            站点信息 / 导航 / 状态卡（浏览器与构建脚本共用）
│  ├─ core.js              内核：DOM 助手 / 事件总线 / 本地存储 / 懒加载 / 模块挂载
│  ├─ shell.js             全站外壳：导航、页脚、主题、搜索面板、复制代码、进度条、彩蛋
│  ├─ registry.js          模块注册表（新增功能只改这一行）
│  ├─ home.js / blog.js / apps.js   三个页面各自的脚本
├─ modules/                ← 可插拔子功能，一个功能一个文件夹
│  └─ omikuji/             每日御神签（module.js + module.css + icon.svg）
├─ content/posts/*.md      文章源（front matter + Markdown）
├─ templates/post.html     文章页模板
├─ tools/
│  ├─ build.mjs            Markdown → HTML + 索引 + RSS + sitemap
│  ├─ check.mjs            自检：产物、死链、注册表契约、体积预算
│  └─ serve.mjs            本地预览服务器
└─ docs/DESIGN.md
```

---

## 3. 内核设计（`js/core.js`，目标 gzip 后 < 8KB）

只提供模块真正需要的东西，不搞大而全：

```js
// 1) DOM 助手
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
function h(tag, attrs = {}, ...children) { /* 返回元素 */ }

// 2) 事件总线（模块之间松耦合，禁止互相直接引用）
bus.on('theme:change', fn);  bus.emit('theme:change', { theme });

// 3) 本地存储（带 JSON 序列化与异常兜底，隐私模式下不报错）
store.get('key', default);  store.set('key', value);

// 4) 工具：debounce / throttle / clamp / rand / escapeHtml / formatDate

// 5) 懒加载：图片 loading="lazy" + IntersectionObserver 渐显；动效进入视口才触发
```

**性能铁律**
- 所有脚本 `defer`，首屏不阻塞渲染
- 任何 canvas / 动画循环在 `document.hidden` 时必须暂停
- 尊重 `prefers-reduced-motion`
- 单模块 JS gzip 后 ≤ 15KB，超了就要拆或砍

---

## 4. 模块契约（扩展性的核心）

每个子功能是一个自包含文件夹，**只有一个入口文件** `module.js`，向内核注册自己：

```js
// modules/omikuji/module.js（已实现的真实示例）
export default {
  id: 'omikuji',                              // 唯一标识
  title: '每日御神签',
  desc: '每天一签，看看今天的运势',
  icon: new URL('./icon.svg', import.meta.url).href,   // 图标
  css: new URL('./module.css', import.meta.url).href,  // 可选：内核按需注入
  tags: ['fun'],
  enabled: true,

  mount(el, ctx) { /* 把 UI 挂到 el 上，ctx 提供 store/bus/h/$ */ },
  unmount() { /* 可选：清理定时器、事件、canvas */ },
};
```

`js/registry.js` 里一行注册一个：

```js
export const modules = [
  () => import(new URL('../modules/omikuji/module.js', import.meta.url).href),
];
```

两种使用方式：
- **独立页面**：应用中心 `/apps/#/apps/<id>`，内核挂载到舞台，切换时自动 `unmount`
- **内嵌小部件**：任意页面写 `<div data-module="omikuji"></div>`，进入视口时自动挂载（首页的御神签就是这么用的）

**模块规矩（保证兼容性）**
1. 只依赖 `core.js` 的公开 API，**禁止** import 其他模块
2. 样式用 `core.css` 的 CSS 变量 + `module.css` 局部类名，前缀用模块 id，杜绝样式冲突
3. 所有模块可随时被禁用（`enabled: false`）而不影响站点
4. 失败要优雅：模块加载出错只在自己的容器里显示"加载失败"，不炸全站
5. 资源按需加载：首屏只加载 `shell.js` + `core.js`，模块代码用户点进去才拉

---

## 5. 内容管线（`tools/build.mjs`）

输入 `content/posts/*.md`：

```markdown
---
title: 我的第一篇文章
date: 2026-12-09
tags: [随笔, 技术]
cover: /assets/img/cover1.jpg   # 可选
summary: 一句话摘要            # 可选，缺省自动截取
---

正文...
```

输出：
| 产物 | 用途 |
|---|---|
| `blog/posts/<slug>.html` | 完整文章页（预渲染，可直接被搜索引擎抓取，无 JS 也能读） |
| `blog/index.json` | 全部文章元数据 + 正文前 300 字（首页、列表、搜索共用一个文件） |
| `rss.xml` / `sitemap.xml` | 订阅与收录 |

依赖：仅 `marked`（开发期依赖，线上零依赖）。语法高亮用构建期高亮，产物只多一个 CSS 文件。

---

## 6. 视觉设计（日系动漫 · 明亮淡蓝）

**气质**：明亮、干净、有点可爱但不幼稚。像轻小说封面 / 新海诚式淡彩 + 漫画分镜的排版语言。
**做法**：粗描边 + 平涂 + 少量高光，大圆角，浅色阴影；用「漫画格」组织卡片；点缀星星、云、风铃等手绘感小元素。**全部原创**，不使用任何现有动漫 IP 的角色或素材。

**设计令牌（CSS 变量；浅色为默认）**

```
                    浅色（默认）      夜空（暗色可切换）
--bg                #f2f8ff          #131b2b
--panel             #ffffff          #1b2538
--line              #cfe2f5          #2a3a55
--text              #2b3a4a          #e4edf8
--muted             #7b8ba0          #8fa3bf
--sky   （主色）    #7cc4f5          #6cb6ee    淡蓝
--sky-deep（深）    #3f97dc          #8cc8f5    按钮/链接/强调
--sakura（点缀）    #ffb8d2          #f09bb9    浅粉
--lemon （点缀）    #ffe08a          #e8c56a    淡黄
--mint  （点缀）    #a8e6cf          #7fd1b3    淡绿
--radius  16px   --gap 16px   --maxw 900px
--stroke  2px（描边色 = --line 加深版）
```

对比度：正文 `#2b3a4a` on `#f2f8ff` ≈ 10:1，远超 WCAG AA；淡色只用于背景和装饰，文字一律用深蓝灰。

**字体**：圆润无衬线系统栈（`"Yuanti SC", "Hiragino Sans GB", "Microsoft YaHei UI", system-ui`）+ 等宽栈用于代码。**不引外部字体**（省 100KB+、国内访问稳）。

**关键组件**
- 顶部导航：描边胶囊形导航栏，当前页高亮；Logo 是手绘风小星星 + 站点名
- 首页 Hero：原创淡彩插画（云 + 天空 + 角色剪影，ImageGen 生成一张或纯 SVG 绘制）+ 一句话自我介绍 + 打字机小字
- 漫画格布局：首页模块卡片用不等高的「分镜格」排布，比普通网格更有动漫感
- 文章页：顶部阅读进度条（淡蓝渐变）、右侧目录、移动端折叠目录、代码块复制按钮、上下篇
- 留言板/图库：拍立得/贴纸式卡片，轻微旋转与阴影
- 页脚：版权 + RSS + 「本站无 Cookie、无追踪」

**有趣但便宜的小东西**
- `Ctrl/Cmd + K` 搜索面板（风格化成一张便签）
- **每日御神签**：点一下抽一签（签文从本地 JSON 随机，纯前端，不联网）
- 鼠标点击冒出小星星（canvas，闲置时自动暂停）
- 404 页：迷路的小云朵 + 返回首页
- 首页「状态卡」：最近在追 / 在听 / 在玩（手写配置，不联网）
- 页面切换用 View Transitions（不支持则无动画降级）

---

## 7. 子功能路线图

| 阶段 | 内容 | 成本 | 依赖 |
|---|---|---|---|
| **P0** | 内核 + 外壳 + 文章管线 + 首页/列表/文章页 + 主题切换 + 搜索面板 + 每日御神签 | 纯前端 | — |
| **P1** | **图库模块**：拍立得式瀑布流 + 灯箱 + 懒加载；图片放仓库或图床，`manifest.json` 描述 | 低 | P0 |
| **P2** | **文章评论**：Giscus 封装，主题随站点切换自动同步 | 极低 | GitHub 账号 |
| **P3** | **留言板/聊天**：Cloudflare Workers + KV（免费额度足够个人站）；前端只调 `api.js` 抽象层；每 10s 轮询增量，**不开 WebSocket**（省成本）；带长度限制 + IP 频率限制 | 中 | P0 |
| P4 | 小游戏（先做一个 2048 验证模块契约，后续加游戏只复制文件夹） | 低 | P0 |
| P5 | 打磨：RSS 校验、SEO 细节、彩蛋、性能复核 | 低 | — |

**为什么聊天不做实时 WebSocket**：个人站同时在线人数个位数，10 秒轮询的体验和实时几乎无差别，但能省掉长连接成本和复杂度。

---

## 8. 兼容性

- 浏览器：Chrome / Edge / Firefox / Safari 最近两个大版本；移动端 Safari、微信内置浏览器
- JS 语法：ES2019+，不使用顶层 await、装饰器等新特性；模块用动态 `import()`（IE 已放弃）
- 响应式：移动优先，断点 640 / 960；导航在窄屏收成底部栏或抽屉
- 无障碍：语义化标签、键盘可达、focus 可见、动效可关闭
- 降级：JS 加载失败时，文章页依然是完整可读的 HTML（预渲染的价值）

---

## 9. 质量保障（不引入测试框架）

`npm run check` 一条命令搞定：
1. 构建是否成功、所有 `index.json` 是否可解析
2. 全站内部链接是否存在（死链检测）
3. `registry.js` 里每个模块的入口文件是否真实存在、`id` 是否唯一
4. 产物体积预算检查（JS/CSS gzip 后是否超标）
5. HTML 基本合法性（标签闭合、title/description 存在）

廉价 agent 交付任何模块后，都必须跑过 `npm run check` 才算完成。

---

## 10. 协作与分工（省 token 方案）

- **贵模型（我）**：负责架构、内核、视觉规范、代码评审
- **便宜模型（DeepSeek 等）**：按「模块任务卡」实现独立模块

每张任务卡（`docs/tasks/<module>.md`）包含：目标、文件清单、必须遵守的模块契约、可用 API 清单、验收命令。任务卡之间互不依赖，可并行。

---

## 11. 部署方案对比与选型

| | GitHub Pages | Cloudflare Pages | 自己的服务器 |
|---|---|---|---|
| 费用 | 免费 | 免费 | ¥30~60/月起 |
| 带宽 | 100GB/月软上限 | 无限 | 看套餐 |
| 国内访问 | 一般，偶尔慢 | 较好 | 最好（国内机房） |
| 备案 | 不需要 | 不需要 | **需要 ICP 备案**（域名解析到国内服务器） |
| 后端能力 | 无 | 自带 Workers + KV（免费额度） | 自己装 |
| 部署方式 | `git push` | 连 Git 仓库自动部署 | 自己配 Nginx + HTTPS |
| 运维 | 零 | 零 | 需要自己维护 |

**选型：Cloudflare Pages + Workers/KV**（性价比最高）
- 0 元，自带 CDN，国内访问比 GitHub 稳，不需要备案
- 静态站 + 留言板后端一套平台搞定，不用东拼西凑
- 以后想加别的后端接口（点赞、访问计数）也在同一个平台

**评论**：无论托管在哪，都用 Giscus（需要一个 GitHub 账号和一个开启了 Discussions 的公开仓库）。

**兜底**：如果你不用 GitHub，评论区可以先留空，后面换成 Twikoo 等自建方案；站点本身不依赖任何后端就能完整运行。

---

## 12. 已确认与待确认

已确认：
- 站点名 **Somemelon**，昵称 **melon king**，简介「欢迎来到瓜田，我是瓜王。」
- 域名先用免费的 `xxx.pages.dev`，以后有好域名再换（改 `js/config.js` 的 `url` + Cloudflare 绑定即可）
- 托管：Cloudflare Pages + Workers/KV；评论：Giscus
- 第一期功能：博客主体 + 图库 + 文章评论 + 留言板
- GitHub 账号：登录名 **SummermelonJuice**（显示名 Eihey），仓库 `SummermelonJuice/somemelon`（公开，已推送）——接 Giscus 评论用
- 隐私约定：**邮箱、密码等隐私信息一律不写入仓库、文档或配置**（仓库是公开的，git 历史删不掉）

待确认：
1. 状态卡三项内容（追的番 / 循环的歌 / 在玩的游戏）—— 现在是占位文字，改 `js/config.js`
2. 主视觉角色形象：现有原创角色（`design/img/hero.png`）是否保留
