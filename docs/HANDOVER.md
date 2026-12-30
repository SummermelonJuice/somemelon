# Somemelon 站点交接文档

> 给接手的 agent：先读这份，再读 `docs/DESIGN.md`（设计文档，部分章节已过时，见文末「文档与实际不一致」）。
> 最后一次更新：2026-12-29。仓库状态：本地与远程一致（`main`，最新提交 `31c5d0f`）。

## 1. 项目速览

| 项 | 值 |
|---|---|
| 站点 | **Somemelon**，站主昵称 **melon king**，简介「欢迎来到瓜田，我是瓜王。」 |
| 线上 | https://somemelon.melon-king.workers.dev/ （Cloudflare Pages，push 到 main 自动部署） |
| 仓库 | `git@github.com:SummermelonJuice/somemelon.git`（公开，SSH 密钥 `~/.ssh/id_ed25519_somemelon`，已在 `~/.ssh/config` 配好） |
| 技术栈 | 纯静态：原生 HTML / CSS / ES Module，**线上零运行时依赖**；唯一开发期依赖 `marked` |
| 视觉 | 日系二次元：淡蓝主色 + 深蓝描边 + 白底，漫画分镜布局 |
| 本地预览 | `npm run dev` → http://localhost:4173 |

```bash
npm run build   # Markdown → 预渲染 HTML + 索引 + RSS + sitemap
npm run check   # 自检，任何改动交付前必须过（构建产物/死链/注册表契约/体积预算）
npm run dev     # 构建 + 本地预览
```

## 2. 目录结构（实际状态）

```
index.html              首页（Hero + 6 个漫画分镜面板）
blog/                   文章列表 + 预渲染文章页（构建产物，勿手改）
apps/index.html         应用中心（读注册表渲染入口）
guides/                 ← 攻略（核心内容），一 篇一个目录
├─ index.html           攻略列表页
├─ travel/              香港 · 麦理浩径
├─ hokkaido/            北海道 · 札幌 5 天 4 晚
└─ dapeng/              深圳 · 大鹏半岛 2 天 1 夜
   每个目录：index.html（宿主）+ guide.js + data.js + img/ + CREDITS.md
modules/                ← 可插拔小功能：omikuji（御神签）/ answers（答案书）/ bomb（炸弹彩蛋）
newyear/                ← 元旦彩蛋页（独立页，不走 shell.js）
├─ index.html           跨年入场券（门禁）→ 信封 → 信
├─ ny.css / ny.js       样式与逻辑（白天浮尘 ↔ 雪夜、WebCrypto 解密、逐段浮现）
└─ letter.enc.js        信的密文（构建产物，勿手改）
photos/                 ← 照片墙（独立页，同一把钥匙）
├─ index.html           有钥匙直接进；没有钥匙只提示「从信里进来」（不要求输入）
├─ pw.css / pw.js       瀑布流 + 看大图（左右键、Esc）；图片在浏览器里现解密
├─ manifest.enc.js      清单密文：文件名、说明、尺寸、内容密钥（构建产物，勿手改）
├─ img/*.enc            照片密文，文件名是原文件名的 sha1 前 10 位
├─ bgm.enc              背景音乐密文（可选，没有就安静跳过）
└─ bgm.key.enc.js       音乐内容密钥的密文（构建产物，勿手改）
tools/seal-letter.mjs   把明文信封成 letter.enc.js（明文与答案都不进仓库）
tools/seal-photos.mjs   照片转 WebP（不带 EXIF）+ 封存清单
tools/seal-bgm.mjs      背景音乐加密封存
js/
├─ config.js            站点信息、导航、状态卡（改站名/导航/状态卡只动这里）
├─ core.js              内核：h() / $ / bus / store / observe / mountModule / loadCss
├─ shell.js             全站外壳：导航、页脚、搜索面板、阅读进度、代码复制、看板娘、猫
├─ registry.js          模块注册表（加模块只改这一行）
├─ guides.js            攻略注册表 + guideCard()
├─ guide-render.js      攻略共用渲染器（数据驱动，块类型见下）
├─ guide-page.js / guides-page.js / home.js / blog.js / apps.js
assets/css/             core.css（全局）/ post.css（文章）/ guide.css（攻略共用）
content/posts/*.md      文章源（front matter + Markdown）
tools/                  build.mjs / check.mjs / serve.mjs
docs/                   DESIGN.md、本文档、站主提供的原始素材（已 gitignore）
design/v2.html          早期设计稿（保留备查，线上不用）
```

## 3. 已完成

**站点主体**
- 首页：Hero 插画 + 6 个面板（旅游攻略 / 最新文章 / 瓜王状态 / 每日御神签 / 答案书 / 好玩的东西）
- 文章：Markdown 预渲染，带目录高亮、阅读进度、代码复制、上下篇；RSS + sitemap
- 全站：`Ctrl/Cmd + K` 搜索面板、点击空白冒星星、页脚「无 Cookie、无追踪」
- 右下角看板娘（点一下换台词）、左下角站主的猫「水饺」（同上）

**攻略**（3 篇，路线与交通排最前，每篇 7 个标签页）
- 香港 16 张图 / 北海道 12 张 / 大鹏 7 张，全部 WebP，署名在各目录 `CREDITS.md`
- 渲染器共用，支持打印全文、顶部「先看这几点」必看提醒

**模块**：御神签（神社风格，每天 3 签不重复）、答案书（48 条，3D 翻书）、炸弹彩蛋

## 4. 怎么扩展

### 加一篇攻略
1. 建 `guides/<名字>/`，复制 `guides/dapeng/` 的 `index.html` 和 `guide.js`（改 `data-guide` 和 `<title>`）
2. 写 `data.js`，结构见 `guides/dapeng/data.js`：

```js
const IMG = name => new URL(`./img/${name.endsWith('.webp') ? name : `${name}.webp`}`, import.meta.url).href;
export const GUIDE = {
  id, img: IMG, title, subtitle, chips: [], cover: IMG('xxx'), intro,
  mustKnow: ['必看提醒 1', ...],   // 顶部「先看这几点」
  credits: '...',
  tabs: [{ id, label, blocks: [...] }],
};
```

可用块类型（`js/guide-render.js`）：`h` 小标题 / `p` 段落 / `ul` 列表 / `note` 提示 / `cards` 图文卡片（`items: [{img,title,text}]`）/ `table` 表格（`head` + `rows`）/ `timeline` 时间轴（`items: [{slot,title,detail,img?,ai?}]`，`ai:true` 会标「示意图」）/ `steps` 步骤 / `callout` 强调框（`kind`）/ `map` 地图图（`src,alt,caption`）

3. 在 `js/guides.js` 加一条（`id / dir / title / desc / cover / tags / meta`）
4. `npm run build && npm run check`

### 加一个模块
建 `modules/<名字>/`（`module.js` + `module.css` + `icon.svg`），在 `js/registry.js` 加一行。契约：

```js
export default {
  id, title, desc, icon, css, tags,
  mount(el, ctx) { /* ctx = { bus, store, h, $, $$, SITE_ROOT, reducedMotion } */ },
  unmount() { /* 可选 */ },
};
```

规矩：模块之间禁止互相引用；样式用 `tv-`/`an-` 之类模块前缀；加载失败只炸自己的容器；代码按需动态 `import()`，不进首屏。首页内嵌用 `<div data-module="id"></div>`。

### 改元旦彩蛋页的信

信的内容**不存明文**。改完明文后重新封一次（明文放仓库外，答案和暗号走环境变量，都不进 git）：

```bash
SEAL_ANSWERS="答案一,答案二" SEAL_SECRET="暗号" node tools/seal-letter.mjs /仓库外/明文.txt
npm run check
```

明文格式：第 1 行称呼，中间一行一段（空行忽略），最后 2 行落款（`SEAL_SIGN_LINES` 可改行数）。
加密：密钥材料 = 答案去空白后小写 + `|` + 暗号去空白后小写；密钥 = PBKDF2-SHA256(密钥材料, salt, 210000) → AES-256-GCM，每个答案各封一封。
**暗号不要写进仓库、文档、记忆**，只在跑脚本时用环境变量传。
入口：导航「元旦」（`js/config.js` 的 `NAV`，带 `cls: 'nav-ny'`）+ 首页最下方 `.p-newyear` 彩蛋面板。页面带 `noindex`，不在 sitemap / RSS 里。

**两幕两种天色**：入场券在暖白日光里（`.sky-day`），答对后 `body.night` 把 `.sky-night` 淡入，canvas 从浮尘切到落雪，然后才是信封和信。配色只用象牙白 / 墨 / 旧金 / 一点朱红。

**照片墙入口**：`newyear/ny.js` 顶部的 `const PHOTO_WALL = null`，填成地址（如 `'/photos/'`）后，信的最下面会出现一个细线卡片入口；留 `null` 就不显示（所以现在没有死链）。文案在 `renderWall()` 里改。

### 换照片 / 加照片

照片源目录在仓库外（站主自备）。跑一次脚本，照片转 WebP（不带 EXIF）、文件名换成哈希、说明文字（= 原文件名）加密封存：

```bash
SEAL_ANSWERS="答案一,答案二" SEAL_SECRET="暗号" \
SEAL_CUTOUTS="许卓.jpg:left,调调.png:right" \
node tools/seal-photos.mjs /仓库外/照片目录
npm run check
```

顺序 = 源目录文件名排序。`photos/img/` 是产物目录，脚本每次先清空再写。
`SEAL_CUTOUTS`（可选）里的文件不进照片墙，而是**抠成透明底小人**放进清单的 `cutouts`，前端把它们贴在屏幕左下 / 右下角，用 CSS 动画在 2 分钟内慢慢走到画面中间挨着（`photos/pw.css` 的 `.cutout`）。抠图逻辑在脚本的 `matte()`：从四边扩散 + 清掉被描边围住的纯背景块 + 削掉 1px 白边；参数 `BG_TOL / POCKET_*` 在文件顶部。
照片墙**不设门禁**：钥匙由元旦页在答对时写进 `sessionStorage`（`ny_key`，同一个标签页内有效），所以从信里点过去直接进；直接访问 `/photos/`（或新开标签页）只会看到一句「从信里进来吧」和一个回信的链接，不会要求输入名字和暗号。钥匙失效时元旦页会退回白天那张券。

### 换背景音乐

音频**先压好**（64kbps 左右的 mp3 当背景足够），放进 `photos/bgm.mp3` 就行：

```bash
# 站主自备压缩好的 mp3，直接放到 photos/bgm.mp3；页面会优先用它
npm run check
```

页面打开照片墙时自动播放，音量固定 0.25，循环；浏览器拦截自动出声时会提示「点一下页面，开声音」，右下角 ♪ 可静音。没有 `bgm.mp3` 时会去找加密的 `bgm.enc`（`tools/seal-bgm.mjs` 封存的那套，可选），两者都没有就安静跳过，不影响看照片。

### 加文章
往 `content/posts/` 丢 `.md`（front matter：`title / date / tags / summary`），`npm run build`。

## 5. 红线与约定（务必遵守）

**隐私**
- 站主邮箱、密码**绝不写入**仓库、文档、配置、记忆（仓库公开，git 历史删不掉）。git 提交身份用 `SummermelonJuice@users.noreply.github.com`
- **元旦彩蛋页的信同理**：明文、答案、暗号、收信人名字一律不进仓库、文档、记忆，只提交密文。口令是客户端校验，只挡搜索引擎和随手翻源码的人，**不是真正的安全**；知道答案 + 暗号的人＝能读信。介意就换私有仓库或加 Cloudflare Access
- **照片墙的照片是真人真事，比信更敏感**：`photos/img/*.enc` 现在是密文（每张图用一把随机 256 位内容密钥做 AES-256-GCM，内容密钥藏在加密清单里），所以即使仓库公开，别人也下载不到能看的图。**但这不等于绝对安全**：口令是客户端校验，知道答案 + 暗号的人＝能解密，页面打开后图片也在浏览器里、可以截图。真要上线仍建议把仓库转私有
- `docs/travel-HK.md`、`docs/hokkaido-5d4n.md`、`docs/1.png`、`docs/*.jpg`、`docs/*.png` 已 gitignore，是站主原始素材（含隐私），**不要提交、不要外传**
- 攻略内容必须脱敏：删除出行日期/星期、个人钟点、同行人、住宿、航班、出发地、预算明细；时间轴改成「上午/中午/下午/傍晚/晚上」；只保留公开时刻（口岸开放时间、班车班次等）。改完用关键词全站扫一遍

**图片来源**（站主明确要求）
- 必须是**真实照片**经 AI 日漫化重绘，不许凭空生成示意图当实景；找不到照片就列清单让站主提供
- 只用 Wikimedia Commons 的自由授权照片（CC0 / 公有领域 / CC BY / CC BY-SA），署名写进各攻略 `CREDITS.md`
- 不用小红书等平台的用户图片（版权 + 平台规则）
- AI 生成图的右下角水印必须抹掉；声明放在页脚和攻略底部小字，不放图上
- 图片用 WebP，单张 ≤260KB，单篇攻略总量 ≤1500KB（`npm run check` 会查）

**版权**
- 站主想要过特定动漫角色形象 → 已说明不能生成/复刻版权角色，改用原创角色；站主自备图片可接入

## 6. 待办（按优先级）

| 优先级 | 事项 | 备注 |
|---|---|---|
| 高 | **云框去留**：左下角猫图自带的「水饺幻想框」在 150px（手机 100px）下看不清，且和台词气泡挤在一起。已告知站主，等他决定是去掉云框只留猫，还是保持现状 | 去掉的话用 `.workbuddy/extract-cat.mjs` 改连通域过滤（只保留最大域 = 猫）重新生成 `assets/img/cat.webp` |
| 中 | **P2 文章评论**：Giscus 封装，仓库 `SummermelonJuice/somemelon` 已公开；需开启 Discussions，授权由站主在浏览器里自己点 | 方案见 DESIGN.md 第 7 节 |
| 中 | **P1 图库**：拍立得瀑布流 + 灯箱 + 懒加载，`manifest.json` 描述 | 图片放仓库或图床 |
| 中 | **P3 留言板**：Cloudflare Workers + KV，10 秒轮询（不开 WebSocket），前端只调 `api.js` 抽象层，带频率限制 | 唯一需要后端的功能 |
| 低 | P4 小游戏（先做 2048 验证契约）、P5 打磨（RSS 校验、SEO） | |
| 低 | 站主若换了正式域名：改 `js/config.js` 的 `url` 后重新 build + push（影响 RSS/sitemap/canonical） | 现用 workers.dev 二级域名 |

## 7. 工具脚本（`.workbuddy/`，已 gitignore，可直接用）

| 脚本 | 用途 |
|---|---|
| `cdp-shot.mjs <url> [tabText] <out.png> [height]` | 无头 Chrome 截图；`WIDTH=390` 切手机宽度，`EVAL_JS="..."` 先执行 JS 再截 |
| `cdp-debug.mjs <url>` | 抓页面异常 + DOM 探针（查模块是否挂载） |
| `commons-search.mjs <关键词...>` | 搜 Wikimedia Commons 自由授权照片 |
| `fetch-images.mjs` / `fetch-hokkaido.mjs` / `fetch-dapeng.mjs` / `fetch-xichong.mjs` | 按清单下载照片并转 WebP |
| `gradient-watermark.mjs` | 四角双线性渐变填充抹 AI 水印（**首选**，无接缝） |
| `fill-watermark.mjs` / `erase-watermark.mjs` / `clean-avatar.mjs` | 纯色填充 / 克隆覆盖抹水印（次选） |
| `matte.mjs` / `trim.mjs` / `extract-cat.mjs` | 抠纯色/渐变背景、裁透明边 |
| `desaturate-fur.mjs` | 只对灰毛区域去饱和（去蓝调），不动背景/眼睛/鼻子 |
| `mirror-cat.mjs` / `shift-cat.mjs` / `bend-cat.mjs` / `rotate-cat.mjs` | 猫图层镜像 / 平移 / 分段旋转 / 整体旋转（云框原位保留，背景重建） |

## 8. 踩过的坑（别重复）

- **截图必须加 `--force-prefers-reduced-motion`**，否则虚拟时间下过渡动画会截到半透明状态，误判成样式坏了
- 预览图里看到右下角「接缝」多半是**显示伪影**，用像素扫描确认（`node -e` 读 raw 像素比对），别急着改图
- 抹水印时如果主体在右下角附近，**别用克隆覆盖**（会把主体复制进来），改用 `gradient-watermark.mjs`
- 分离图层用**连通域**，不要用矩形区域判定（会残留耳朵/描边）
- 留边版（缩放后贴回画布）背景必须用**四角双线性渐变**，单色填充会在左/上边缘留接缝
- 抠图后的包围盒要用「行列前景计数」裁切，零星噪点会把包围盒撑大、主体被缩得很小
- 零面积元素（还没挂载内容的模块容器）进不了 IntersectionObserver → `core.js` 的 `observe()` 已处理：零尺寸直接触发
- localStorage 读旧数据要做类型校验（御神签旧版存的是数字，新版直接加属性会抛错）
- 沙箱内访问 `*.workers.dev` 会被代理拦（502），线上验证只能靠站主刷新

## 9. 站主的审美偏好（做视觉相关改动时参考）

- 毛色要**中性灰不偏蓝**；白色必须全图一致无色差；头要有毛尖、不要光滑圆弧；脸不要太大、五官比例要协调
- 攻略图片**完整显示不裁切**（曾因固定高度裁切被投诉）；列表缩略图统一 3:2
- 站主说话直接、迭代快，喜欢「先给方案、拿不准就问」；不接受敷衍的「应该没问题」，要看到验证结果
- 改站名/导航/状态卡只动 `js/config.js`

## 10. 文档与实际不一致的地方（DESIGN.md 过时项）

- 目录结构里写的 `modules/travel`、`modules/gallery`、`modules/games/2048`、`modules/comments`、`modules/guestbook` **都不存在**：攻略已独立到 `guides/`，图库/游戏/评论/留言板尚未做
- 「主题切换（白天/夜空）」**已移除**：v2 设计没做夜空主题，留个点了没反应的按钮更糟；`hidden-features.md` 那篇文章里提到主题切换的段落也同步删了
- 「Hero 状态卡是占位文字」已过时：`js/config.js` 的 `STATUS` 已填四行（追/听/玩/想吃），带图标
- 托管方案表里写「Cloudflare Pages + Workers/KV」，实际已部署在 Cloudflare（workers.dev 子域），留言板后端仍未做
