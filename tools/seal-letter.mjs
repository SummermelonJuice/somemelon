#!/usr/bin/env node
// 把一封明文信封成密文：newyear/letter.enc.js
//
// 用法：
//   SEAL_ANSWERS="答案一,答案二" SEAL_SECRET="暗号" node tools/seal-letter.mjs <明文.txt> [输出.js]
//
// 明文、答案、暗号都不进仓库：脚本只读不存，仓库里只留下密文。
//
// 明文格式（就是一份普通 txt）：
//   第 1 行                称呼
//   第 2 行 ~ 倒数第 N 行   正文，一行一段（空行会被忽略）
//   最后 N 行              落款（N 默认 2，可用 SEAL_SIGN_LINES 改）
//
// 加密方式（与浏览器端 newyear/ny.js 的 unseal() 严格对应）：
//   密钥材料 = 答案去空白后的小写 + "|" + 暗号去空白后的小写
//   密钥 = PBKDF2-SHA256(密钥材料, salt, 210000 次) -> AES-256-GCM
//   输出 = base64(salt) + base64(iv) + base64(密文 || 认证标签)
// 每个答案各封一次，所以任意一个答案 + 同一个暗号都能打开。
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [, , src, out = path.join(ROOT, 'newyear', 'letter.enc.js')] = process.argv;
const answers = (process.env.SEAL_ANSWERS || '').split(/[,，]/).map(s => s.trim()).filter(Boolean);
const secret = (process.env.SEAL_SECRET || '').trim();
const signLines = Number(process.env.SEAL_SIGN_LINES || 2);

if (!src || !answers.length || !secret) {
  console.error('用法：SEAL_ANSWERS="答案一,答案二" SEAL_SECRET="暗号" node tools/seal-letter.mjs <明文.txt> [输出.js]');
  process.exit(1);
}

const ITER = 210000;
/** 与前端一致：去掉所有空白（含全角空格）再转小写 */
const norm = s => String(s).replace(/\s+/g, '').toLowerCase();
/** 与前端 material() 一致 */
const material = a => `${norm(a)}|${norm(secret)}`;

const lines = (await readFile(src, 'utf8'))
  .replace(/^\uFEFF/, '')
  .split(/\r?\n/)
  .map(s => s.trim())
  .filter(Boolean);

if (lines.length < 3 + signLines) {
  console.error(`内容太短：至少要有称呼、1 段正文、${signLines} 行落款。`);
  process.exit(1);
}

const letter = {
  salutation: lines[0],
  paragraphs: lines.slice(1, -signLines),
  sign: lines.slice(-signLines),
};
const plain = Buffer.from(JSON.stringify(letter), 'utf8');

const seals = answers.map(a => {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.pbkdf2Sync(Buffer.from(material(a), 'utf8'), salt, ITER, 32, 'sha256');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([cipher.update(plain), cipher.final(), cipher.getAuthTag()]);
  return { salt: salt.toString('base64'), iv: iv.toString('base64'), ct: ct.toString('base64') };
});

await mkdir(path.dirname(out), { recursive: true });
await writeFile(
  out,
  `// 由 tools/seal-letter.mjs 生成，勿手改。重新封：SEAL_ANSWERS="…" node tools/seal-letter.mjs <明文.txt>\n` +
    `// 密文：AES-256-GCM，密钥 = PBKDF2-SHA256(答案, salt, ${ITER} 次)。仓库里没有明文，也没有答案。\n` +
    `export const LETTER = ${JSON.stringify({ v: 1, iter: ITER, seals }, null, 2)};\n`
);

console.log(
  `✅ 已封好：称呼 1 行 + 正文 ${letter.paragraphs.length} 段 + 落款 ${letter.sign.length} 行，` +
    `${seals.length} 个答案各一封 -> ${path.relative(ROOT, out)}`
);
