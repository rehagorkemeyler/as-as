import { audio } from './audio.js';

export const $ = (s, root = document) => root.querySelector(s);
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) e.style.setProperty(sk, sv); else e.style[sk] = sv; } }
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}

// Wrap "as", "isn't/aren't" and the adjective in coloured spans.
export function highlightSentence(sentence, adj) {
  const words = sentence.split(/(\s+)/);
  let asCount = 0;
  return words.map(w => {
    const clean = w.toLowerCase().replace(/[^a-z']/g, '');
    if (clean === 'as' && asCount < 2) { asCount++; return `<span class="as">${w}</span>`; }
    if (["isn't", "aren't", 'not'].includes(clean)) return `<span class="neg">${w}</span>`;
    if (adj && clean === adj) return `<span class="adj">${w}</span>`;
    return w;
  }).join('');
}

let toastEl;
export function toast(msg, ms = 2200) {
  if (!toastEl) { toastEl = el('div', { class: 'toast' }); document.body.append(toastEl); }
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastEl._t);
  toastEl._t = setTimeout(() => toastEl.classList.remove('show'), ms);
}

// ---------- Confetti (canvas particles) ----------
let confCanvas, confCtx, parts = [], confRunning = false;
const CONF_COLORS = ['#ffd23f', '#ff5d73', '#22d3bd', '#8b6cff', '#3ee07f', '#3aa0ff', '#ffffff'];
export function confetti({ x = 0.5, y = 0.35, count = 160, spread = 1, colors = CONF_COLORS } = {}) {
  if (!confCanvas) {
    confCanvas = el('canvas', { class: 'confetti' });
    document.body.append(confCanvas);
    confCtx = confCanvas.getContext('2d');
    const rs = () => { confCanvas.width = innerWidth * devicePixelRatio; confCanvas.height = innerHeight * devicePixelRatio; };
    rs(); addEventListener('resize', rs);
  }
  const W = confCanvas.width, H = confCanvas.height, s = Math.min(W, H) / 900;
  for (let i = 0; i < count; i++) {
    const a = rand(-Math.PI, 0) * spread + (spread < 1 ? -Math.PI / 2 * (1 - spread) : 0);
    const v = rand(8, 22) * s;
    parts.push({ x: x * W, y: y * H, vx: Math.cos(a) * v, vy: Math.sin(a) * v - rand(2, 8) * s, r: rand(5, 11) * s,
      c: pick(colors), rot: rand(0, 6), vr: rand(-0.3, 0.3), life: rand(110, 190), shape: Math.random() < 0.5 ? 0 : 1 });
  }
  if (!confRunning) { confRunning = true; requestAnimationFrame(confTick); }
}
function confTick() {
  const W = confCanvas.width, H = confCanvas.height, s = Math.min(W, H) / 900;
  confCtx.clearRect(0, 0, W, H);
  parts = parts.filter(p => p.life > 0 && p.y < H + 40);
  for (const p of parts) {
    p.vy += 0.38 * s; p.vx *= 0.99; p.vy *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life--;
    confCtx.save(); confCtx.translate(p.x, p.y); confCtx.rotate(p.rot);
    confCtx.globalAlpha = Math.min(1, p.life / 40);
    confCtx.fillStyle = p.c;
    if (p.shape) confCtx.fillRect(-p.r, -p.r * 0.45, p.r * 2, p.r * 0.9);
    else { confCtx.beginPath(); confCtx.arc(0, 0, p.r * 0.6, 0, Math.PI * 2); confCtx.fill(); }
    confCtx.restore();
  }
  if (parts.length) requestAnimationFrame(confTick); else { confRunning = false; confCtx.clearRect(0, 0, W, H); }
}

// ---------- Fullscreen ----------
export function toggleFullscreen() {
  const d = document;
  if (!d.fullscreenElement && !d.webkitFullscreenElement) {
    const r = d.documentElement;
    (r.requestFullscreen || r.webkitRequestFullscreen)?.call(r).catch?.(() => {});
  } else {
    (d.exitFullscreen || d.webkitExitFullscreen)?.call(d);
  }
}

const ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3 2 11h3v9h5v-6h4v6h5v-9h3z"/></svg>',
  full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  music: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 18.5A2.5 2.5 0 1 1 6.5 16c.53 0 1.03.17 1.5.45V5l11-2v12.5a2.5 2.5 0 1 1-2.5-2.5c.53 0 1.03.17 1.5.45V7.4l-8 1.45z"/></svg>',
  sfx: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>',
};

export function topbar({ title = '', home = true, extra = [] } = {}) {
  const bar = el('div', { class: 'topbar' });
  const left = el('div', { class: 'group' });
  if (home) left.append(el('a', { class: 'icon-btn', href: 'index.html', title: 'Home', html: ICONS.home }));
  if (title) left.append(el('div', { class: 'crumb' }, title));
  const right = el('div', { class: 'group' });
  for (const x of extra) right.append(x);
  const mBtn = el('button', { class: 'icon-btn', title: 'Music on/off', html: ICONS.music });
  const sBtn = el('button', { class: 'icon-btn', title: 'Sound effects on/off', html: ICONS.sfx });
  const fBtn = el('button', { class: 'icon-btn', title: 'Fullscreen', html: ICONS.full });
  const paint = () => { mBtn.style.opacity = audio.musicOn ? 1 : 0.35; sBtn.style.opacity = audio.sfxOn ? 1 : 0.35; };
  mBtn.onclick = () => { audio.setMusicOn(!audio.musicOn); paint(); };
  sBtn.onclick = () => { audio.setSfxOn(!audio.sfxOn); paint(); };
  fBtn.onclick = toggleFullscreen;
  paint();
  right.append(mBtn, sBtn, fBtn);
  bar.append(left, right);
  document.body.append(bar);
  if (home) {
    const here = location.pathname.split('/').pop();
    const nav = el('nav', { class: 'quicknav' });
    [['warmup.html', '1', 'The Balance'], ['guess.html', '2', 'How Many Giraffes?'], ['race.html', '3', 'Kart Race']].forEach(([href, n, t]) =>
      nav.append(el('a', { href, title: t, class: here === href ? 'on' : '' }, n)));
    document.body.append(nav);
  }
  return bar;
}

// Start overlay: waits for a tap (needed to unlock audio on browsers), preloads sounds meanwhile.
export function startOverlay({ title, subtitle = 'Tap anywhere to start', sounds = [], extraLoad = null }) {
  const ov = el('div', { class: 'start-overlay' },
    el('div', { class: 'inner' },
      el('h1', { class: 'display' }, title),
      el('p', {}, subtitle),
      el('div', { class: 'loading' }, 'Loading…'),
    ));
  document.body.append(ov);
  const loadingEl = ov.querySelector('.loading');
  let loaded = false;
  const tapped = new Promise(res => ov.addEventListener('pointerdown', () => { audio.ensure(); res(); }, { once: true }));
  // AudioContext can be created before a gesture (it stays suspended) so decoding can start early.
  audio.ensure();
  const loads = Promise.all([
    audio.preload(sounds, p => { if (!loaded) loadingEl.textContent = `Loading sounds ${Math.round(p * 100)}%`; }),
    extraLoad ? extraLoad(p => { loadingEl.textContent = `Loading ${Math.round(p * 100)}%`; }) : null,
  ]).then(() => { loaded = true; loadingEl.textContent = 'Ready!'; });
  return Promise.all([tapped, loads]).then(() => {
    audio.ensure();
    ov.classList.add('hide');
    setTimeout(() => ov.remove(), 500);
  });
}

export function onKey(map) {
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    const f = map[e.key] || map[e.code];
    if (f) { e.preventDefault(); f(e); }
  });
}

// Pointer press feedback for every .btn (so taps on a smart board feel physical)
export function pressFx(root = document) {
  root.addEventListener('pointerdown', e => {
    const b = e.target.closest('.btn,.tile,.opt');
    if (b) { audio.play('pop', { volume: 0.35, rate: 1.1 + Math.random() * 0.2 }); }
  });
}
