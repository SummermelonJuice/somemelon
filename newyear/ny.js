// 元旦彩蛋页：口令即密钥（WebCrypto 解密）→ 入场券 → 入夜落雪 → 拆信封 → 逐段浮现的信
import { LETTER } from './letter.enc.js';

const $ = s => document.querySelector(s);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* 照片墙入口：地址在下面。留 null 就不显示（现在指向 photos/） */
const PHOTO_WALL = '/photos/';

/* 照片墙和元旦页用同一把钥匙：从信里点过去不用再答一遍，从照片墙回来也不用 */
const KEY = 'ny_key';
const remember = answer => { try { sessionStorage.setItem(KEY, answer); } catch { /* 隐私模式下忽略 */ } };
const recall = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };

/* ================= 天色：白天浮尘 ↔ 夜里落雪 ================= */
const sky = $('#sky');
const ctx = sky.getContext('2d');
let W = 0, H = 0, dpr = 1;
const motes = [], snow = [];
let nightMix = 0, nightTarget = 0;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  sky.width = Math.round(W * dpr); sky.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function seed() {
  motes.length = 0;
  const n = Math.min(36, Math.round(W / 34));
  for (let i = 0; i < n; i++) {
    motes.push({
      x: Math.random() * W, y: Math.random() * H, r: 0.8 + Math.random() * 1.8,
      vx: (Math.random() - 0.5) * 0.16, vy: -0.04 - Math.random() * 0.12,
      p: Math.random() * Math.PI * 2, a: 0.1 + Math.random() * 0.16,
    });
  }
  snow.length = 0;
  const m = Math.min(110, Math.round(W / 12));
  for (let i = 0; i < m; i++) {
    snow.push({
      x: Math.random() * W, y: Math.random() * H, r: 0.5 + Math.random() * 1.7,
      v: 0.2 + Math.random() * 0.7, d: Math.random() * Math.PI * 2,
    });
  }
}

/** 天色切换：0 = 白天，1 = 雪夜。instant = 不做渐变（从照片墙回来时用） */
function setNight(on, instant = false) {
  nightTarget = on ? 1 : 0;
  if (instant) nightMix = nightTarget;
  if (reduced) { nightMix = nightTarget; drawStatic(); }
}

function drawMotes(k) {
  ctx.fillStyle = '#fff';
  for (const m of motes) {
    m.x += m.vx; m.y += m.vy; m.p += 0.015;
    if (m.y < -6) { m.y = H + 6; m.x = Math.random() * W; }
    if (m.x < -6) m.x = W + 6; else if (m.x > W + 6) m.x = -6;
    ctx.globalAlpha = k * m.a * (0.6 + 0.4 * Math.sin(m.p));
    ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSnow(k) {
  ctx.fillStyle = '#fff';
  for (const f of snow) {
    f.y += f.v; f.x += Math.sin(f.d + f.y / 80) * 0.28;
    if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; }
    if (f.x < -6) f.x = W + 6; else if (f.x > W + 6) f.x = -6;
    ctx.globalAlpha = k * (0.22 + f.r / 3.2);
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawStatic() {
  ctx.clearRect(0, 0, W, H);
  if (nightMix < 0.99) drawMotes(1 - nightMix);
  if (nightMix > 0.01) drawSnow(nightMix);
  ctx.globalAlpha = 1;
}

function frame() {
  nightMix += (nightTarget - nightMix) * 0.035;
  ctx.clearRect(0, 0, W, H);
  if (nightMix < 0.99) drawMotes(1 - nightMix);
  if (nightMix > 0.01) drawSnow(nightMix);
  ctx.globalAlpha = 1;
  requestAnimationFrame(frame);
}

resize();
seed();
addEventListener('resize', () => { resize(); seed(); });
if (reduced) drawStatic();
else requestAnimationFrame(frame);

/* ================= 口令 ================= */
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
/** 与 tools/seal-letter.mjs 一致：去空白（含全角）后转小写 */
const norm = s => String(s).replace(/\s+/g, '').toLowerCase();
/** 密钥材料 = 名字 + 暗号（与封存脚本的 material() 一致）。少一样都解不开 */
const material = (name, secret) => `${norm(name)}|${norm(secret)}`;

/** 用「名字 + 暗号」派生密钥，逐封尝试解密；成功返回信，失败返回 null */
async function unseal(mat) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('no-webcrypto');
  const raw = new TextEncoder().encode(norm(mat));
  for (const seal of LETTER.seals) {
    try {
      const key = await subtle.deriveKey(
        { name: 'PBKDF2', salt: b64(seal.salt), iterations: LETTER.iter, hash: 'SHA-256' },
        await subtle.importKey('raw', raw, 'PBKDF2', false, ['deriveKey']),
        { name: 'AES-GCM', length: 256 }, false, ['decrypt']
      );
      const buf = await subtle.decrypt({ name: 'AES-GCM', iv: b64(seal.iv) }, key, b64(seal.ct));
      return JSON.parse(new TextDecoder().decode(buf));
    } catch { /* 这一封解不开，试下一封 */ }
  }
  return null;
}

/* ================= 第一幕：入场券 ================= */
const gate = $('#gate'), ticket = $('#ticket'), stamp = $('#stamp'), tno = $('#tno');
const form = $('#ask'), input = $('#who'), code = $('#code'), go = $('#go'), msg = $('#msg');
const stage = $('#stage'), env = $('#env'), tip = $('#tip'), lead = $('#lead');
const paper = $('#paper'), ending = $('#ending');

// 票号：每张券都不一样，答错一次换一张（一人一券，概不退换）
let serial = 1 + Math.floor(Math.random() * 9000);
const showNo = () => { tno.textContent = `No. 2027·${String(serial).padStart(4, '0')}`; };
showNo();

function say(text, cls = '') {
  msg.textContent = text;
  msg.className = `msg ${cls}`;
}

/** 盖章：重启动画，让章每次都"砸"下来 */
function seal(text, cls) {
  stamp.textContent = text;
  stamp.className = 'stamp';
  void stamp.offsetWidth;
  stamp.className = `stamp on ${cls}`;
}

const clearMark = () => {
  ticket.classList.remove('no');
  stamp.classList.remove('on');
};
input.addEventListener('input', clearMark);
code.addEventListener('input', clearMark);

// 券面随鼠标微微倾斜，像拿在手里
if (!reduced) {
  ticket.addEventListener('pointermove', e => {
    const r = ticket.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    ticket.style.setProperty('--ry', `${(px * 9).toFixed(2)}deg`);
    ticket.style.setProperty('--rx', `${(-py * 9).toFixed(2)}deg`);
  });
  ticket.addEventListener('pointerleave', () => {
    ticket.style.setProperty('--ry', '0deg');
    ticket.style.setProperty('--rx', '0deg');
  });
}

let admitted = false;

form.addEventListener('submit', async e => {
  e.preventDefault();
  if (admitted) return;
  const name = input.value.trim();
  const secret = code.value.trim();
  if (!name) { say('先写下你的名字。'); input.focus(); return; }
  if (!secret) { say('暗号也要写上。'); code.focus(); return; }
  const mat = material(name, secret);

  go.disabled = true;
  say('让我看看……');
  let letter = null;
  try {
    letter = await unseal(mat);
  } catch (err) {
    go.disabled = false;
    say('这个浏览器打不开这张券，换一个再试试。', 'no');
    console.error('[newyear]', err);
    return;
  }
  go.disabled = false;

  if (!letter) {
    // 名字错、暗号错、或者两者不匹配，都只给同一句话——不告诉对方是哪一半错了
    say('抱歉，你不是我在等的人', 'no');
    seal('查无此人', '');
    ticket.classList.add('no');
    ticket.classList.remove('shake');
    void ticket.offsetWidth;         // 重启动画
    ticket.classList.add('shake');
    serial++;
    showNo();
    input.focus();
    return;
  }

  // 答对了：盖章、放行（名字留在券上，券飞走，天黑下来开始下雪）
  admitted = true;
  input.readOnly = true;
  code.readOnly = true;
  go.disabled = true;
  say('是你。门开了。', 'yes');
  ticket.classList.remove('no', 'shake');
  seal('请进', 'ok');
  remember(mat);
  renderLetter(letter);
  setTimeout(() => {
    document.body.classList.add('night');
    setNight(true);
  }, 700);
  setTimeout(() => ticket.classList.add('out'), 900);
  setTimeout(() => {
    gate.hidden = true;
    stage.hidden = false;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, 2100);
});

/* ================= 回来：已经有钥匙就直接回到信 ================= */
async function resume() {
  const saved = recall();
  if (!saved) return;
  let letter = null;
  try {
    letter = await unseal(saved);
  } catch { /* 钥匙用不了，照常出门 */ }
  if (!letter) {
    document.documentElement.classList.remove('has-key');   // 回到白天那张券
    return;
  }
  admitted = true;
  renderLetter(letter);
  document.body.classList.add('night');
  setNight(true, true);
  gate.hidden = true;
  env.hidden = true;
  tip.hidden = true;
  lead.hidden = true;
  stage.hidden = false;
  paper.hidden = false;
  revealLetter();
  window.scrollTo(0, 0);
}

/* ================= 第二幕：拆信封 ================= */
function openEnvelope() {
  if (env.classList.contains('open')) return;
  env.classList.add('open');
  tip.textContent = '';
  lead.style.animation = 'none';   // rise 的 forwards 会盖住内联 opacity，先撤掉动画
  lead.style.opacity = '0';
  setTimeout(() => {
    env.classList.add('gone');
    tip.hidden = true;
    lead.hidden = true;
  }, 1900);
  setTimeout(() => {
    env.hidden = true;
    paper.hidden = false;
    revealLetter();
  }, 2700);
}
env.addEventListener('click', openEnvelope);
env.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openEnvelope(); }
});

/* ================= 信：渲染 + 逐段浮现 ================= */
function renderLetter(letter) {
  $('#salutation').textContent = letter.salutation;
  const body = $('#body');
  body.replaceChildren(...letter.paragraphs.map(t => {
    const p = document.createElement('p');
    p.textContent = t;
    return p;
  }));
  $('#sign').replaceChildren(...letter.sign.map(t => {
    const s = document.createElement('span');
    s.textContent = t;
    return s;
  }));
}

function revealLetter() {
  const items = [...paper.querySelectorAll('.body p, .sign span')];
  const finish = () => { ending.hidden = false; renderWall(); };
  if (reduced || !('IntersectionObserver' in window)) {
    items.forEach(el => el.classList.add('in'));
    finish();
    return;
  }
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      e.target.classList.add('in');
    }
  }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
  items.forEach(el => io.observe(el));

  // 落款读完就亮出结尾
  const last = items[items.length - 1];
  const done = new IntersectionObserver(entries => {
    if (!entries.some(e => e.isIntersecting)) return;
    done.disconnect();
    setTimeout(finish, 800);
  }, { threshold: 0.6 });
  if (last) done.observe(last);
}

/* ================= 照片墙入口（PHOTO_WALL 填了地址才显示） ================= */
function renderWall() {
  if (!PHOTO_WALL) return;
  const a = el('a', 'wall-link');
  a.href = PHOTO_WALL;
  a.append(
    el('span', 'wall-kicker', '下一站'),
    el('span', 'wall-title', '照片墙'),
    el('span', 'wall-sub', '以后要继续下去啊'),
    el('span', 'wall-go', '进去看看 →')
  );
  const wall = $('#wall');
  wall.replaceChildren(a);
  wall.hidden = false;
}

/* 进场：先看有没有钥匙（从照片墙回来 / 刷新），有就直接回到信 */
resume();
