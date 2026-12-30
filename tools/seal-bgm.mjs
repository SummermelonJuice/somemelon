#!/usr/bin/env node
// 把一个音频文件加密成照片墙的背景音乐：photos/bgm.enc + photos/bgm.key.enc.js
//
// 用法：
//   SEAL_ANSWERS="答案一,答案二" SEAL_SECRET="暗号" node tools/seal-bgm.mjs <音频文件> [输出目录=photos]
//
// 和照片同一套思路：
//   1. 音频用一把随机 256 位「内容密钥」做 AES-256-GCM 加密，仓库里只有密文
//      （文件格式：12 字节 IV ‖ 密文 ‖ 认证标签）
//   2. 内容密钥 + 音频类型再用「答案 + 暗号」派生的密钥封存，每个答案各封一次
//   3. 页面在浏览器里现解密成 blob 再播，仓库和线上都拿不到能播的音频
//
// 音频请先压好再喂进来（64kbps 左右的 mp3 足够当背景音乐）。
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [, , src, outArg] = process.argv;
const answers = (process.env.SEAL_ANSWERS || '').split(/[,，]/).map(s => s.trim()).filter(Boolean);
const secret = (process.env.SEAL_SECRET || '').trim();
const ITER = 210000;

if (!src || !answers.length || !secret) {
  console.error('用法：SEAL_ANSWERS="答案一,答案二" SEAL_SECRET="暗号" node tools/seal-bgm.mjs <音频文件> [输出目录]');
  process.exit(1);
}

const OUT = path.resolve(ROOT, outArg || 'photos');
const MIME = { '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav', '.webm': 'audio/webm' };
const type = MIME[path.extname(src).toLowerCase()] || 'audio/mpeg';

const norm = s => String(s).replace(/\s+/g, '').toLowerCase();
const material = a => `${norm(a)}|${norm(secret)}`;

await mkdir(OUT, { recursive: true });
const data = await readFile(src);

const contentKey = crypto.randomBytes(32);
const iv = crypto.randomBytes(12);
const cipher = crypto.createCipheriv('aes-256-gcm', contentKey, iv);
const ct = Buffer.concat([cipher.update(data), cipher.final(), cipher.getAuthTag()]);
await writeFile(path.join(OUT, 'bgm.enc'), Buffer.concat([iv, ct]));

const plain = Buffer.from(JSON.stringify({ k: contentKey.toString('base64'), t: type }), 'utf8');
const seals = answers.map(a => {
  const salt = crypto.randomBytes(16);
  const wrapIv = crypto.randomBytes(12);
  const key = crypto.pbkdf2Sync(Buffer.from(material(a), 'utf8'), salt, ITER, 32, 'sha256');
  const c = crypto.createCipheriv('aes-256-gcm', key, wrapIv);
  const out = Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]);
  return { salt: salt.toString('base64'), iv: wrapIv.toString('base64'), ct: out.toString('base64') };
});

await writeFile(
  path.join(OUT, 'bgm.key.enc.js'),
  `// 由 tools/seal-bgm.mjs 生成，勿手改。内容密钥的密文，密钥 = PBKDF2-SHA256(答案+暗号, salt, ${ITER} 次)。\n` +
    `export const BGM_KEY = ${JSON.stringify({ v: 1, iter: ITER, seals }, null, 2)};\n`
);

console.log(`✅ 背景音乐已加密：${(data.length / 1024 / 1024).toFixed(2)}MB -> ${path.relative(ROOT, path.join(OUT, 'bgm.enc'))}（${type}）；钥匙 -> ${path.relative(ROOT, path.join(OUT, 'bgm.key.enc.js'))}`);
