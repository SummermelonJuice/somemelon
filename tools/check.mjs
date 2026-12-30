#!/usr/bin/env node
// 自检脚本：npm run check —— 任何模块交付后都必须通过
import { readFile, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const warns = [];
const ok = m => console.log(`  ✓ ${m}`);
const bad = m => { errors.push(m); console.log(`  ✗ ${m}`); };
const walk = async dir => {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
};
const gz = async file => zlib.gzipSync(await readFile(file)).length;

console.log('\n[1/5] 构建产物');
for (const f of ['index.html', '404.html', 'apps/index.html', 'blog/index.html', 'guides/index.html', 'newyear/index.html', 'newyear/letter.enc.js', 'photos/index.html', 'photos/manifest.enc.js', 'blog/index.json', 'rss.xml', 'sitemap.xml', 'assets/css/core.css', 'js/core.js', 'js/shell.js', 'js/registry.js', 'js/guides.js', 'js/guide-page.js']) {
  existsSync(path.join(ROOT, f)) ? ok(f) : bad(`缺少文件 ${f}`);
}

console.log('\n[2/5] 文章索引');
let posts = [];
try {
  posts = JSON.parse(await readFile(path.join(ROOT, 'blog/index.json'), 'utf8'));
  if (!Array.isArray(posts) || !posts.length) bad('blog/index.json 为空');
  for (const p of posts) {
    if (!p.slug || !p.title || !p.date || !p.url) bad(`索引字段缺失：${JSON.stringify(p)}`);
    else if (!existsSync(path.join(ROOT, p.url))) bad(`文章文件不存在：${p.url}`);
  }
  ok(`${posts.length} 篇文章索引与文件一致`);
} catch (e) {
  bad(`blog/index.json 解析失败：${e.message}`);
}

console.log('\n[3/5] 死链与资源引用');
const htmlFiles = [path.join(ROOT, 'index.html'), path.join(ROOT, '404.html'), path.join(ROOT, 'apps/index.html'), path.join(ROOT, 'blog/index.html'), path.join(ROOT, 'newyear/index.html'), path.join(ROOT, 'photos/index.html')];
if (existsSync(path.join(ROOT, 'blog/posts'))) htmlFiles.push(...(await walk(path.join(ROOT, 'blog/posts'))).filter(f => f.endsWith('.html')));
if (existsSync(path.join(ROOT, 'guides'))) htmlFiles.push(...(await walk(path.join(ROOT, 'guides'))).filter(f => f.endsWith('.html')));
let linkCount = 0;
for (const file of htmlFiles) {
  const src = await readFile(file, 'utf8');
  for (const [, ref] of src.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|mailto:|tel:|data:|#|\{\{)/.test(ref)) continue;
    const clean = ref.split('#')[0].split('?')[0];
    if (!clean) continue;
    linkCount++;
    const target = clean.startsWith('/') ? path.join(ROOT, clean) : path.resolve(path.dirname(file), clean);
    const final = clean.endsWith('/') ? path.join(target, 'index.html') : target;
    if (!existsSync(final)) bad(`${path.relative(ROOT, file)} -> ${ref}`);
  }
}
ok(`检查 ${htmlFiles.length} 个页面，${linkCount} 个内部引用`);

console.log('\n[4/5] 模块注册表与攻略契约');
const regSrc = await readFile(path.join(ROOT, 'js/registry.js'), 'utf8');
const targets = [...regSrc.matchAll(/new URL\('([^']+)'/g)].map(m => m[1]);
if (!targets.length) warns.push('注册表为空（当前没有任何模块）');
const ids = new Set();
for (const rel of targets) {
  const file = path.resolve(ROOT, 'js', rel);
  if (!existsSync(file)) { bad(`注册表指向不存在的模块：${rel}`); continue; }
  try {
    const mod = (await import(pathToFileUrl(file))).default;
    if (!mod?.id || !mod?.title || typeof mod?.mount !== 'function') bad(`模块契约不完整（需 id/title/mount）：${rel}`);
    else if (ids.has(mod.id)) bad(`模块 id 重复：${mod.id}`);
    else { ids.add(mod.id); ok(`${mod.id} — ${mod.title}`); }
  } catch (e) {
    warns.push(`模块无法在 Node 中加载（若依赖浏览器 API 可忽略）：${rel} — ${e.message}`);
  }
}

// 攻略契约：guides/<目录>/index.html + guide.js（默认导出 id/title/mount）
const guidesDir = path.join(ROOT, 'guides');
if (existsSync(guidesDir)) {
  for (const dir of await readdir(guidesDir, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const base = path.join(guidesDir, dir.name);
    const entry = path.join(base, 'guide.js');
    if (!existsSync(path.join(base, 'index.html'))) bad(`攻略 ${dir.name} 缺少 index.html`);
    if (!existsSync(entry)) { bad(`攻略 ${dir.name} 缺少 guide.js`); continue; }
    try {
      const mod = (await import(pathToFileUrl(entry))).default;
      if (!mod?.id || !mod?.title || typeof mod?.mount !== 'function') bad(`攻略契约不完整（需 id/title/mount）：${dir.name}`);
      else ok(`攻略 ${dir.name} — ${mod.title}`);
    } catch (e) {
      warns.push(`攻略无法在 Node 中加载：${dir.name} — ${e.message}`);
    }
  }
}

console.log('\n[5/5] 体积预算（gzip）');
const BUDGET = { core: 30 * 1024, css: 25 * 1024, module: 15 * 1024, asset: 10 * 1024 };
const CODE_EXT = new Set(['.js', '.mjs', '.css']);
const ASSET_EXT = new Set(['.svg', '.png', '.jpg', '.jpeg', '.webp', '.gif']);
const sumGz = async files => (await Promise.all(files.map(gz))).reduce((a, b) => a + b, 0);
const kb = n => `${(n / 1024).toFixed(1)}KB`;
const coreFiles = ['js/core.js', 'js/shell.js', 'js/registry.js', 'js/config.js', 'js/apps.js'].map(f => path.join(ROOT, f)).filter(existsSync);
const coreSize = (await Promise.all(coreFiles.map(gz))).reduce((a, b) => a + b, 0);
coreSize <= BUDGET.core ? ok(`内核 JS ${(coreSize / 1024).toFixed(1)}KB / ${BUDGET.core / 1024}KB`) : bad(`内核 JS 超预算 ${(coreSize / 1024).toFixed(1)}KB`);
const cssFiles = (await walk(path.join(ROOT, 'assets/css')));
const cssSize = (await Promise.all(cssFiles.map(gz))).reduce((a, b) => a + b, 0);
cssSize <= BUDGET.css ? ok(`样式 ${(cssSize / 1024).toFixed(1)}KB / ${BUDGET.css / 1024}KB`) : bad(`样式超预算 ${(cssSize / 1024).toFixed(1)}KB`);
if (existsSync(path.join(ROOT, 'modules'))) {
  for (const dir of await readdir(path.join(ROOT, 'modules'), { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const files = await walk(path.join(ROOT, 'modules', dir.name));
    // 代码（js/css）与素材（svg/图片）分开统计：内容型模块的素材不算进代码预算
    const codeSize = await sumGz(files.filter(f => CODE_EXT.has(path.extname(f))));
    const assets = files.filter(f => ASSET_EXT.has(path.extname(f)));
    const assetSize = await sumGz(assets);
    codeSize <= BUDGET.module ? ok(`模块 ${dir.name} 代码 ${kb(codeSize)} / ${kb(BUDGET.module)}`) : bad(`模块 ${dir.name} 代码超预算 ${kb(codeSize)}`);
    if (assets.length) {
      assetSize <= BUDGET.asset ? ok(`模块 ${dir.name} 素材 ${kb(assetSize)} / ${kb(BUDGET.asset)}`) : bad(`模块 ${dir.name} 素材超预算 ${kb(assetSize)}`);
    }
  }
}

// 攻略体积：代码按 gzip 算，图片按原始字节算（图片本身已压缩，gzip 无意义）
if (existsSync(guidesDir)) {
  const GUIDE_BUDGET = { code: 20 * 1024, image: 1500 * 1024, single: 260 * 1024 };
  for (const dir of await readdir(guidesDir, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const files = await walk(path.join(guidesDir, dir.name));
    const codeSize = await sumGz(files.filter(f => CODE_EXT.has(path.extname(f))));
    codeSize <= GUIDE_BUDGET.code ? ok(`攻略 ${dir.name} 代码 ${kb(codeSize)} / ${kb(GUIDE_BUDGET.code)}`) : bad(`攻略 ${dir.name} 代码超预算 ${kb(codeSize)}`);
    const images = files.filter(f => ASSET_EXT.has(path.extname(f)) && f.includes(`${path.sep}img${path.sep}`));
    const total = (await Promise.all(images.map(async f => (await stat(f)).size))).reduce((a, b) => a + b, 0);
    images.length
      ? (total <= GUIDE_BUDGET.image ? ok(`攻略 ${dir.name} 图片 ${images.length} 张 ${kb(total)} / ${kb(GUIDE_BUDGET.image)}`) : bad(`攻略 ${dir.name} 图片总量超预算 ${kb(total)}`))
      : warns.push(`攻略 ${dir.name} 没有图片`);
    for (const f of images) {
      const size = (await stat(f)).size;
      if (size > GUIDE_BUDGET.single) bad(`图片过大 ${path.relative(ROOT, f)} ${kb(size)}`);
    }
  }
}

console.log('');
for (const w of warns) console.log(`  ! ${w}`);
if (errors.length) {
  console.log(`\n❌ 自检失败：${errors.length} 个问题`);
  process.exit(1);
}
console.log('\n✅ 自检通过');

function pathToFileUrl(p) {
  return new URL(`file:///${p.replace(/\\/g, '/')}`).href;
}
