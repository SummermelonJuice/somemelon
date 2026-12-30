// 照片墙：带着元旦页留下的钥匙直接进（WebCrypto 解密清单与图片）→ 瀑布流 → 点开看大图
// 这一页不设门禁：没有钥匙就只提示「从信里进来」，不再要求输入名字和暗号
import { MANIFEST } from './manifest.enc.js';

const $ = s => document.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* 钥匙由元旦页在答对时写入 sessionStorage（同一个标签页内有效） */
const KEY = 'ny_key';
const recall = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };

/* ================= 解密（与 tools/seal-photos.mjs 一致） ================= */
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const norm = s => String(s).replace(/\s+/g, '').toLowerCase();

/** 用「名字 + 暗号」派生密钥，逐封试解；成功返回内容，失败返回 null */
async function unseal(mat, sealed = MANIFEST) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('no-webcrypto');
  const raw = new TextEncoder().encode(norm(mat));
  for (const seal of sealed.seals) {
    try {
      const key = await subtle.deriveKey(
        { name: 'PBKDF2', salt: b64(seal.salt), iterations: sealed.iter, hash: 'SHA-256' },
        await subtle.importKey('raw', raw, 'PBKDF2', false, ['deriveKey']),
        { name: 'AES-GCM', length: 256 }, false, ['decrypt']
      );
      const buf = await subtle.decrypt({ name: 'AES-GCM', iv: b64(seal.iv) }, key, b64(seal.ct));
      return JSON.parse(new TextDecoder().decode(buf));
    } catch { /* 这一封解不开，试下一封 */ }
  }
  return null;
}

/* ================= 背景音乐（没有音频文件就安静地跳过） ================= */
const bgmBtn = $('#bgm'), bgmHint = $('#bgmHint');
let audio = null;

async function loadBgm(mat) {
  const { BGM_KEY } = await import('./bgm.key.enc.js');   // 文件不存在会抛错，正好跳过
  const info = await unseal(mat, BGM_KEY);
  if (!info) return null;
  const key = await crypto.subtle.importKey('raw', b64(info.k), { name: 'AES-GCM' }, false, ['decrypt']);
  const res = await fetch('bgm.enc');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = new Uint8Array(await res.arrayBuffer());
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12));
  return URL.createObjectURL(new Blob([plain], { type: info.t }));
}

function setBgmState(playing) {
  bgmBtn.classList.toggle('on', playing);
  bgmBtn.setAttribute('aria-pressed', String(playing));
  bgmHint.hidden = playing;
}

function startBgm(url) {
  audio = new Audio(url);
  audio.loop = true;
  audio.volume = 0.25;              // 背景音乐，声音压低
  bgmBtn.hidden = false;

  const play = () => audio.play().then(() => setBgmState(true)).catch(() => {
    // 浏览器不让自动出声：等第一次点页面再播
    setBgmState(false);
    const once = () => { audio.play().then(() => setBgmState(true)).catch(() => {}); };
    addEventListener('pointerdown', once, { once: true });
    addEventListener('keydown', once, { once: true });
  });
  play();

  bgmBtn.addEventListener('click', () => {
    if (audio.paused) { audio.play().then(() => setBgmState(true)).catch(() => {}); return; }
    audio.muted = !audio.muted;
    bgmBtn.classList.toggle('muted', audio.muted);
  });
}

/** 背景音乐：优先用明文 bgm.mp3；没有再试加密的那套；都没有就安静跳过 */
async function startMusic(mat) {
  let url = null;
  try {
    const head = await fetch('bgm.mp3', { method: 'HEAD' });
    if (head.ok) url = 'bgm.mp3';
  } catch { /* 没有明文音频 */ }
  if (!url) {
    try { url = await loadBgm(mat); } catch { /* 也没有加密音频 */ }
  }
  if (url) startBgm(url);
}

/* ================= 渲染 ================= */
const gate = $('#gate'), wall = $('#wall'), grid = $('#grid');
let photos = [];
const urls = [];   // 解密后的 blob 地址，和 photos 一一对应

/** 取回密文图 → 解密 → 变成可以喂给 <img> 的地址 */
async function loadPhoto(p, key) {
  const res = await fetch(`img/${p.f}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = new Uint8Array(await res.arrayBuffer());
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12));
  return URL.createObjectURL(new Blob([plain], { type: 'image/webp' }));
}

async function open({ k, items, cutouts = [] }) {
  photos = items;
  const key = await crypto.subtle.importKey('raw', b64(k), { name: 'AES-GCM' }, false, ['decrypt']);

  const figs = items.map((p, i) => {
    const fig = document.createElement('figure');
    const img = document.createElement('img');
    img.alt = p.c;
    img.width = p.w;
    img.height = p.h;
    img.decoding = 'async';
    const cap = document.createElement('figcaption');
    cap.textContent = p.c;
    fig.append(img, cap);
    fig.addEventListener('click', () => show(i));
    return fig;
  });
  grid.replaceChildren(...figs);

  gate.hidden = true;
  wall.hidden = false;
  document.title = '照片墙 · Somemelon';

  // 图片在浏览器里现解密，仓库里始终只有密文
  let failed = 0;
  await Promise.all(items.map(async (p, i) => {
    try {
      urls[i] = await loadPhoto(p, key);
      figs[i].querySelector('img').src = urls[i];
    } catch (err) {
      failed++;
      console.error('[photos] 这张解不开', p.f, err);
    }
  }));
  if (failed) console.warn(`[photos] ${failed} 张照片解密失败`);

  // 两个小人：贴在左下 / 右下角，用 CSS 动画慢慢往中间靠（2 分钟）
  await Promise.all(cutouts.map(async c => {
    try {
      const img = document.createElement('img');
      img.className = `cutout ${c.side}`;
      img.alt = c.c;
      img.src = await loadPhoto(c, key);
      document.body.append(img);
      // 终点位置要用到自身宽度，量出来写成 CSS 变量；窗口变化时重新量
      const measure = () => img.style.setProperty('--w', `${img.getBoundingClientRect().width}px`);
      if (img.complete) measure(); else img.addEventListener('load', measure, { once: true });
      addEventListener('resize', measure);
    } catch (err) {
      console.error('[photos] 小人解不开', c.f, err);
    }
  }));

  const list = [...grid.children];
  if (reduced || !('IntersectionObserver' in window)) {
    list.forEach(f => f.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      e.target.classList.add('in');
    }
  }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
  list.forEach(f => io.observe(f));
}

/* ================= 看大图 ================= */
const lb = $('#lightbox'), lbImg = $('#lbImg'), lbCap = $('#lbCap');
let cur = 0, lastFocus = null;

function show(i) {
  cur = (i + photos.length) % photos.length;
  const p = photos[cur];
  lbImg.src = urls[cur] || '';
  lbImg.alt = p.c;
  lbCap.textContent = `${cur + 1} / ${photos.length} · ${p.c}`;
  if (lb.hidden) {
    lastFocus = document.activeElement;
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
    $('#lbClose').focus();
  }
}

function close() {
  lb.hidden = true;
  document.body.style.overflow = '';
  lastFocus?.focus?.();
}

$('#lbPrev').addEventListener('click', () => show(cur - 1));
$('#lbNext').addEventListener('click', () => show(cur + 1));
$('#lbClose').addEventListener('click', close);
lb.addEventListener('click', e => { if (e.target === lb) close(); });
addEventListener('keydown', e => {
  if (lb.hidden) return;
  if (e.key === 'Escape') close();
  else if (e.key === 'ArrowLeft') show(cur - 1);
  else if (e.key === 'ArrowRight') show(cur + 1);
});

/* ================= 进场 ================= */
(async () => {
  const saved = recall();
  if (saved) {
    try {
      const data = await unseal(saved);
      if (data) {
        await open(data);
        // 背景音乐：有文件就播，没有就安静跳过，不影响看照片
        startMusic(saved);
        return;
      }
    } catch { /* 钥匙失效 */ }
  }
  // 没有钥匙：不要求输入，只提示从信里进来
  gate.hidden = false;
})();
