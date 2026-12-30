#!/usr/bin/env node
// 把一个文件夹里的照片做成照片墙：转 WebP（不写 EXIF / ICC）→ 图片本身加密 → 清单与说明文字再封一层
//
// 用法：
//   SEAL_ANSWERS="答案一,答案二" SEAL_SECRET="暗号" \
//   SEAL_CUTOUTS="许卓.jpg:left,调调.png:right" \
//   node tools/seal-photos.mjs <照片目录> [输出目录=photos]
//
// 三层保护：
//   1. 照片按文件名排序，文件名（去掉扩展名）就是说明文字；输出文件名 = sha1(原文件名) 前 10 位
//   2. 每张图用一把随机 256 位「内容密钥」做 AES-256-GCM 加密，仓库里存的是密文
//      （文件格式：12 字节 IV ‖ 密文 ‖ 认证标签），没有内容密钥就看不了图
//   3. 清单（文件名、说明、尺寸、内容密钥）再用答案派生密钥封存，每个答案各封一次
//   4. sharp 默认不保留元数据，EXIF（拍摄时间、定位）不会被带进仓库
//
// SEAL_CUTOUTS（可选）：把指定文件抠成透明底小人，放进清单的 cutouts，
//   前端会把它们贴在屏幕左下 / 右下角，慢慢往中间靠。side 只能是 left 或 right。
//
// 注意：photos/img/ 是产物目录，每次运行会先清空再写。
import { readdir, mkdir, writeFile, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const sharp = require('sharp');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [, , src, outArg] = process.argv;
const answers = (process.env.SEAL_ANSWERS || '').split(/[,，]/).map(s => s.trim()).filter(Boolean);
const secret = (process.env.SEAL_SECRET || '').trim();
const ITER = 210000;
const MAX_EDGE = 1400;
const QUALITY = 78;
const CUTOUT_H = 420;          // 两个小人统一高度
const BG_TOL = 14;             // 边缘扩散：离背景色多远以内算背景
const POCKET_LIGHT = 45;        // 第二遍只看离背景色 45 以内的浅色像素
const POCKET_MEDIAN = 14;       // 连通块中位数离背景色 < 14 才算背景（衣服是 31）
const POCKET_MIN_AREA = 200;    // 面积太小的不动（logo 白字、眼睛高光）

if (!src || !answers.length || !secret) {
  console.error('用法：SEAL_ANSWERS="答案一,答案二" SEAL_SECRET="暗号" [SEAL_CUTOUTS="文件:left,文件:right"] node tools/seal-photos.mjs <照片目录> [输出目录]');
  process.exit(1);
}

/** 抠图：从四边往里扩散，把接近背景色的像素变透明，再清掉被轮廓围住的纯背景块 */
async function matte(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H, channels: C } = info;
  const at = (x, y) => (y * W + x) * C;
  const dist = (i, r, g, b) => Math.hypot(data[i] - r, data[i + 1] - g, data[i + 2] - b);
  const dBg = p => dist(p * C, bg[0], bg[1], bg[2]);

  // 背景色：四边采样取中位数
  const samples = [];
  for (let x = 0; x < W; x += 8) samples.push([x, 0], [x, H - 1]);
  for (let y = 0; y < H; y += 8) samples.push([0, y], [W - 1, y]);
  const ch = c => samples.map(([x, y]) => data[at(x, y) + c]).sort((a, b) => a - b);
  const bg = [ch(0)[samples.length >> 1], ch(1)[samples.length >> 1], ch(2)[samples.length >> 1]];

  // 第一遍：从四边扩散，碰到不像背景的像素就停（角色的黑色描边就是墙）
  const isBg = new Uint8Array(W * H);
  const queue = new Int32Array(W * H);
  let head = 0, tail = 0;
  const push = (x, y) => {
    const p = y * W + x;
    if (isBg[p] || dBg(p) > BG_TOL) return;
    isBg[p] = 1;
    queue[tail++] = p;
  };
  for (let x = 0; x < W; x++) { push(x, 0); push(x, H - 1); }
  for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
  while (head < tail) {
    const p = queue[head++];
    const x = p % W, y = (p - x) / W;
    if (x > 0) push(x - 1, y);
    if (x < W - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < H - 1) push(x, y + 1);
  }
  const edge = tail;

  // 第二遍：被描边围住、连不到边缘的背景块（比如肩带和身体之间的空隙）。
  // 用「连通块的中位数颜色 + 面积」判断：衣服（237）离纯白有 31，不会被误伤；
  // logo 的白字、眼睛的高光面积很小，也不会被误伤。
  const seen = new Uint8Array(W * H);
  let pockets = 0;
  for (let start = 0; start < W * H; start++) {
    if (isBg[start] || seen[start] || dBg(start) >= POCKET_LIGHT) continue;
    const comp = [start];
    seen[start] = 1;
    for (let i = 0; i < comp.length; i++) {
      const p = comp[i];
      const x = p % W, y = (p - x) / W;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = ny * W + nx;
        if (seen[n] || isBg[n] || dBg(n) >= POCKET_LIGHT) continue;
        seen[n] = 1;
        comp.push(n);
      }
    }
    const med = comp.map(dBg).sort((a, b) => a - b)[comp.length >> 1];
    if (med < POCKET_MEDIAN && comp.length > POCKET_MIN_AREA) {
      for (const p of comp) isBg[p] = 2;
      pockets++;
    }
  }

  // alpha：背景全透明；再把前景最外圈削掉 1px，去掉描边外侧那圈「白底混色」的白边
  const alpha = new Uint8Array(W * H);
  for (let p = 0; p < W * H; p++) alpha[p] = isBg[p] ? 0 : 255;
  const out = Uint8Array.from(alpha);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const p = y * W + x;
      if (!alpha[p]) continue;
      const open = (x > 0 && !alpha[p - 1]) || (x < W - 1 && !alpha[p + 1]) || (y > 0 && !alpha[p - W]) || (y < H - 1 && !alpha[p + W]);
      if (open) out[p] = 0;
    }
  }
  for (let p = 0; p < W * H; p++) data[p * C + 3] = out[p];

  // 按不透明像素裁掉透明边
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (out[y * W + x] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  const box = { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
  console.log(`    抠图：背景 ${bg.join(',')}，边缘连通 ${(edge / (W * H) * 100).toFixed(1)}%，清掉围住的背景块 ${pockets} 个，裁到 ${box.width}×${box.height}`);

  return sharp(Buffer.from(data), { raw: { width: W, height: H, channels: C } })
    .extract(box)
    .resize({ height: CUTOUT_H })
    .webp({ quality: 90, alphaQuality: 95 });
}

const OUT = path.resolve(ROOT, outArg || 'photos');
const IMG = path.join(OUT, 'img');
const norm = s => String(s).replace(/\s+/g, '').toLowerCase();
/** 与前端 material() 一致：答案 + 暗号 */
const material = a => `${norm(a)}|${norm(secret)}`;

/** 抠图清单：文件名 → side */
const cutouts = new Map();
for (const part of (process.env.SEAL_CUTOUTS || '').split(/[,，]/).map(s => s.trim()).filter(Boolean)) {
  const i = part.lastIndexOf(':');
  const file = part.slice(0, i).trim();
  const side = part.slice(i + 1).trim();
  if (!file || (side !== 'left' && side !== 'right')) {
    console.error(`SEAL_CUTOUTS 格式不对：${part}（应为 文件名:left 或 文件名:right）`);
    process.exit(1);
  }
  cutouts.set(file, side);
}

await rm(IMG, { recursive: true, force: true });
await mkdir(IMG, { recursive: true });
const files = (await readdir(src)).filter(f => /\.(jpe?g|png|webp|avif)$/i.test(f)).sort((a, b) => a.localeCompare(b, 'zh-CN'));

const contentKey = crypto.randomBytes(32);
const items = [];
const cutoutItems = [];
let total = 0;

for (const file of files) {
  const name = crypto.createHash('sha1').update(file).digest('hex').slice(0, 10) + '.enc';
  const dest = path.join(IMG, name);
  const side = cutouts.get(file);

  let data, info;
  if (side) {
    ({ data, info } = await matte(path.join(src, file)).then(p => p.toBuffer({ resolveWithObject: true })));
  } else {
    ({ data, info } = await sharp(path.join(src, file))
      .rotate()                                            // 先按 EXIF 方向摆正
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: QUALITY })                          // 不带元数据
      .toBuffer({ resolveWithObject: true }));
  }

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', contentKey, iv);
  const ct = Buffer.concat([cipher.update(data), cipher.final(), cipher.getAuthTag()]);
  await writeFile(dest, Buffer.concat([iv, ct]));

  const size = (await stat(dest)).size;
  total += size;
  const entry = { f: name, c: file.replace(/\.[^.]+$/, ''), w: info.width, h: info.height };
  if (side) {
    cutoutItems.push({ ...entry, side });
    console.log(`  ${file}  →  ${name}  ${info.width}×${info.height}  ${(size / 1024).toFixed(0)}KB（抠图，${side}）`);
  } else {
    items.push(entry);
    console.log(`  ${file}  →  ${name}  ${info.width}×${info.height}  ${(size / 1024).toFixed(0)}KB（密文）`);
  }
}

const plain = Buffer.from(JSON.stringify({ k: contentKey.toString('base64'), items, cutouts: cutoutItems }), 'utf8');
const seals = answers.map(a => {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.pbkdf2Sync(Buffer.from(material(a), 'utf8'), salt, ITER, 32, 'sha256');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([cipher.update(plain), cipher.final(), cipher.getAuthTag()]);
  return { salt: salt.toString('base64'), iv: iv.toString('base64'), ct: ct.toString('base64') };
});

await writeFile(
  path.join(OUT, 'manifest.enc.js'),
  `// 由 tools/seal-photos.mjs 生成，勿手改。\n` +
    `// 清单密文：AES-256-GCM，密钥 = PBKDF2-SHA256(答案, salt, ${ITER} 次)。\n` +
    `// 图片本身也是密文（img/*.enc），内容密钥藏在清单里。仓库里没有明文图片，也没有原始文件名。\n` +
    `export const MANIFEST = ${JSON.stringify({ v: 1, iter: ITER, seals }, null, 2)};\n`
);

console.log(`✅ ${items.length} 张照片 + ${cutoutItems.length} 个小人（已加密），共 ${(total / 1024).toFixed(0)}KB -> ${path.relative(ROOT, IMG)}`);
