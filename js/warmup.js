import { audio } from './audio.js';
import { $, el, sleep, topbar, startOverlay, onKey, confetti, highlightSentence, pressFx } from './ui.js';

const S = 'assets/img/sticker/';
// Sticker sizes (px) so items keep their shape.
const SIZE = {
  football: [548, 548], watermelon: [469, 548], feather: [418, 548], stones: [548, 408], basketball: [548, 547],
  bottle: [239, 548], kgweight: [548, 548], egg: [548, 530], brick: [548, 316],
};
const item = (img, w, dx = 0, dy = 0, rot = 0) => ({ img, w, dx, dy, rot });
const eggs7 = [
  item('egg', 92, -138, 0, -6), item('egg', 92, -46, 0, 4), item('egg', 92, 46, 0, -3), item('egg', 92, 138, 0, 6),
  item('egg', 92, -92, -78, 8), item('egg', 92, 0, -80, -5), item('egg', 92, 92, -78, 3),
];

// side: which pan is heavier ('L', 'R' or '=')
const ROUNDS = [
  { L: { label: 'a football', tag: '430 g', items: [item('football', 190)] },
    R: { label: 'a watermelon', tag: '5 kg', items: [item('watermelon', 230)] },
    heavier: 'R', sentence: "A football isn't as heavy as a watermelon." },
  { L: { label: '1 kg of feathers', tag: '1 kg', items: [item('feather', 180, 0, 0, -10)] },
    R: { label: '1 kg of stones', tag: '1 kg', items: [item('stones', 270)] },
    heavier: '=', sentence: 'A kilo of feathers is as heavy as a kilo of stones!' },
  { L: { label: 'a basketball', tag: '620 g', items: [item('basketball', 220)] },
    R: { label: 'a football', tag: '430 g', items: [item('football', 190)] },
    heavier: 'L', sentence: "A football isn't as heavy as a basketball." },
  { L: { label: '1 litre of water', tag: '1 kg', items: [item('bottle', 110)] },
    R: { label: 'a 1 kg weight', tag: '1 kg', items: [item('kgweight', 210)] },
    heavier: '=', sentence: 'A litre of water is as heavy as a 1 kg weight.' },
  { L: { label: '7 eggs', tag: '7 × 60 g', items: eggs7 },
    R: { label: 'a football', tag: '430 g', items: [item('football', 190)] },
    heavier: '=', sentence: 'Seven eggs are as heavy as a football!' },
  { L: { label: 'a brick', tag: '2.5 kg', items: [item('brick', 280)] },
    R: { label: 'a basketball', tag: '620 g', items: [item('basketball', 220)] },
    heavier: 'L', sentence: "A basketball isn't as heavy as a brick." },
];

const SOUNDS = ['drumroll', 'creak', 'thud', 'pop', 'tada', 'ooh', 'boing', 'whoosh', 'ding', 'cheer', 'success', 'teleport', 'm_calm'];

// ---------- Scene refs ----------
const svg = $('#scene');
const beam = $('#beam');
const panL = $('#panL'), panR = $('#panR');
const lock = $('#lock');
const PIVOT = { x: 800, y: 236 }, ARM = 500, MAX = 10;

// gauge ticks
const ticks = $('#ticks');
for (let a = -40; a <= 40; a += 10) {
  const r1 = a === 0 ? 156 : 162, r2 = a === 0 ? 190 : 180, rad = a * Math.PI / 180;
  const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  ln.setAttribute('x1', 800 + Math.sin(rad) * r1); ln.setAttribute('y1', 236 + Math.cos(rad) * r1);
  ln.setAttribute('x2', 800 + Math.sin(rad) * r2); ln.setAttribute('y2', 236 + Math.cos(rad) * r2);
  if (a === 0) { ln.setAttribute('stroke', '#3ee07f'); ln.setAttribute('stroke-opacity', '1'); ln.setAttribute('stroke-width', '9'); }
  ticks.append(ln);
}

// ---------- Physics ----------
let theta = 0, omega = 0, target = 0, locked = true, settled = true, lastPeak = 0;
let onSettle = null;
function placePans() {
  const r = theta * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  beam.setAttribute('transform', `rotate(${theta} ${PIVOT.x} ${PIVOT.y})`);
  const lx = PIVOT.x - ARM * c, ly = PIVOT.y - ARM * s;
  const rx = PIVOT.x + ARM * c, ry = PIVOT.y + ARM * s;
  panL.setAttribute('transform', `translate(${lx} ${ly})`);
  panR.setAttribute('transform', `translate(${rx} ${ry})`);
}
let last = performance.now();
function tick(now) {
  const dt = Math.min(0.033, (now - last) / 1000); last = now;
  if (!locked) {
    const k = 22, c = target === 0 ? 1.6 : 3.2;
    const acc = -k * (theta - target) - c * omega;
    omega += acc * dt; theta += omega * dt;
    if (target !== 0) { // the heavier pan rests on the stop
      if (Math.sign(target) < 0 && theta < target) { if (omega < -6) audio.play('thud', { volume: Math.min(1, -omega / 40) }); theta = target; omega = -omega * 0.25; }
      if (Math.sign(target) > 0 && theta > target) { if (omega > 6) audio.play('thud', { volume: Math.min(1, omega / 40) }); theta = target; omega = -omega * 0.25; }
    }
    if (Math.abs(omega) > 18 && now - lastPeak > 650) { lastPeak = now; audio.play('creak', { volume: 0.55, rate: 0.85 + Math.random() * 0.3 }); }
    if (!settled && Math.abs(theta - target) < 0.15 && Math.abs(omega) < 0.8) { settled = true; onSettle && onSettle(); }
  } else {
    // tiny idle wobble while locked
    theta += (Math.sin(now / 260) * 0.25 - theta) * 0.1;
  }
  placePans();
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

// ---------- Items ----------
const NS = 'http://www.w3.org/2000/svg';
function tween(dur, fn, ease = t => t) {
  return new Promise(res => {
    const t0 = performance.now();
    const step = now => { const t = Math.min(1, (now - t0) / dur); fn(ease(t)); if (t < 1) requestAnimationFrame(step); else res(); };
    requestAnimationFrame(step);
  });
}
const bounce = t => { const n1 = 7.5625, d1 = 2.75; if (t < 1 / d1) return n1 * t * t; if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75; if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375; return n1 * (t -= 2.625 / d1) * t + 0.984375; };

function makeItem(it) {
  const [W, H] = SIZE[it.img];
  const w = it.w, h = w * H / W;
  const g = document.createElementNS(NS, 'g');
  const im = document.createElementNS(NS, 'image');
  im.setAttribute('href', S + it.img + '.webp');
  im.setAttribute('width', w); im.setAttribute('height', h);
  im.setAttribute('x', -w / 2); im.setAttribute('y', -h);
  g.append(im);
  g.dataset.x = it.dx; g.dataset.y = 312 + it.dy; g.dataset.rot = it.rot;
  return g;
}

async function dropItems(pan, items, delay = 0) {
  const holder = pan.querySelector('.items');
  holder.innerHTML = '';
  await sleep(delay);
  for (const it of items) {
    const g = makeItem(it);
    holder.append(g);
    const x = +g.dataset.x, y = +g.dataset.y, rot = +g.dataset.rot;
    g.setAttribute('transform', `translate(${x} ${y - 900}) rotate(${rot})`);
    tween(650, t => g.setAttribute('transform', `translate(${x} ${y - 900 * (1 - t)}) rotate(${rot})`), bounce)
      .then(() => audio.play('thud', { volume: 0.5, rate: 1.1 }));
    audio.play('whoosh', { volume: 0.35, rate: 1.2, delay: 0.05 });
    await sleep(items.length > 1 ? 120 : 0);
  }
}

function setTag(pan, text, show) {
  const tag = pan.querySelector('.tag');
  tag.querySelector('text').textContent = text;
  const rect = tag.querySelector('rect');
  const w = Math.max(200, text.length * 24 + 60);
  rect.setAttribute('width', w); rect.setAttribute('x', -w / 2);
  tag.style.transition = 'opacity .3s';
  tag.setAttribute('opacity', show ? 1 : 0);
}

// ---------- Round flow ----------
let idx = 0, revealed = false, busy = false;
const results = [];
const chip = $('#roundChip'), prompt = $('#prompt'), sentence = $('#sentence');
const revealBtn = $('#revealBtn'), nextBtn = $('#nextBtn'), prevBtn = $('#prevBtn');

async function loadRound(i) {
  idx = i; revealed = false; busy = true;
  const r = ROUNDS[i];
  chip.textContent = `Round ${i + 1} / ${ROUNDS.length}`;
  locked = true; target = 0; omega = 0; settled = true;
  lock.style.transition = 'transform .4s cubic-bezier(.2,1.4,.4,1), opacity .3s';
  lock.style.transform = ''; lock.style.opacity = 1;
  setTag(panL, r.L.tag, false); setTag(panR, r.R.tag, false);
  panL.querySelector('.label').textContent = r.L.label;
  panR.querySelector('.label').textContent = r.R.label;
  sentence.classList.add('hidden');
  prompt.classList.remove('out');
  revealBtn.classList.remove('hidden'); revealBtn.disabled = true;
  nextBtn.classList.add('hidden');
  prevBtn.disabled = i === 0;
  await Promise.all([dropItems(panL, r.L.items, 150), dropItems(panR, r.R.items, 550)]);
  await sleep(700);
  revealBtn.disabled = false; busy = false;
}

async function reveal() {
  if (revealed || busy) return;
  busy = true; revealed = true; revealBtn.disabled = true;
  const r = ROUNDS[idx];
  prompt.classList.add('out');
  audio.duckMusic(0.25);
  audio.play('drumroll', { volume: 0.9 });
  await sleep(3950);
  // release the lock
  lock.style.transform = 'translate(800px, 420px) scale(0) rotate(180deg)';
  lock.style.opacity = 0;
  audio.play('boing', { volume: 0.6 });
  locked = false; settled = false;
  target = r.heavier === 'L' ? -MAX : r.heavier === 'R' ? MAX : 0;
  omega = r.heavier === '=' ? (Math.random() < 0.5 ? -1 : 1) * 70 : (target > 0 ? 25 : -25);
  if (r.heavier === '=') {
    // A dramatic wobble: push it hard one way first
    theta = 0;
  }
  await new Promise(res => { onSettle = res; setTimeout(res, 4200); });
  onSettle = null;
  audio.unduckMusic();
  setTag(panL, r.L.tag, true); audio.play('pop', { volume: 0.6 });
  await sleep(250);
  setTag(panR, r.R.tag, true); audio.play('pop', { volume: 0.6, rate: 1.2 });
  if (r.heavier === '=') {
    audio.play('tada', { volume: 0.8 });
    audio.play('ooh', { volume: 0.55, delay: 0.25 });
    confetti({ y: 0.45, count: 140 });
  } else {
    audio.play('ding', { volume: 0.6 });
  }
  await sleep(500);
  showSentence(r.sentence);
  results[idx] = true;
  nextBtn.classList.remove('hidden'); revealBtn.classList.add('hidden');
  nextBtn.textContent = idx === ROUNDS.length - 1 ? 'Look at the sentences ▶' : 'Next ▶';
  busy = false;
}

function showSentence(text) {
  sentence.innerHTML = '';
  const html = highlightSentence(text, 'heavy');
  const tmp = el('div', { html });
  // Split into words while keeping highlight spans
  const nodes = [];
  tmp.childNodes.forEach(n => {
    if (n.nodeType === 3) n.textContent.split(/(\s+)/).forEach(t => { if (t.trim()) nodes.push(el('span', { class: 'w' }, t)); else if (t) nodes.push(document.createTextNode(t)); });
    else { const w = el('span', { class: 'w' }); w.append(n.cloneNode(true)); nodes.push(w); }
  });
  sentence.append(...nodes);
  sentence.classList.remove('hidden');
  sentence.classList.add('pop-in');
  const words = [...sentence.querySelectorAll('.w')];
  words.forEach((w, i) => setTimeout(() => { w.classList.add('on'); audio.play('pop', { volume: 0.25, rate: 0.9 + i * 0.05 }); }, 140 * i));
}

async function next() {
  if (busy) return;
  if (!revealed) return reveal();
  if (idx < ROUNDS.length - 1) loadRound(idx + 1);
  else openNotice();
}
function prev() { if (busy || idx === 0) return; loadRound(idx - 1); }

revealBtn.onclick = reveal;
nextBtn.onclick = next;
prevBtn.onclick = prev;

// ---------- Noticing ----------
const notice = $('#notice');
const thumbs = side => side.items.slice(0, 1).map(i => el('img', { src: S + i.img + '.webp', alt: '' }));
function openNotice() {
  audio.play('whoosh', { volume: 0.6 });
  notice.classList.remove('hidden', 'hl');
  const colAll = $('#colAll');
  $('#cols').innerHTML = ''; $('#cols').append(colAll); colAll.innerHTML = '';
  colAll.className = 'col';
  ROUNDS.forEach((r, i) => {
    const row = el('div', { class: 'srow pop-in', style: { animationDelay: (i * 0.12) + 's' } },
      ...thumbs(r.L), el('span', { class: 'vs' }, '⚖️'), ...thumbs(r.R),
      el('span', { class: 'txt', html: highlightSentence(r.sentence, 'heavy') }));
    row.dataset.eq = r.heavier === '=' ? '1' : '0';
    colAll.append(row);
    setTimeout(() => audio.play('pop', { volume: 0.3 }), i * 120);
  });
  $('#noticeSub').textContent = 'What is the same in all the sentences?';
  $('#hlBtn').classList.remove('hidden'); $('#sortBtn').classList.add('hidden'); $('#goBtn').classList.add('hidden');
  document.querySelectorAll('.formula').forEach(f => f.remove());
}
$('#backBtn').onclick = () => { notice.classList.add('hidden'); };
$('#hlBtn').onclick = () => {
  notice.classList.add('hl');
  audio.play('success', { volume: 0.7 });
  $('#noticeSub').innerHTML = 'Every sentence has <span class="as" style="color:var(--yellow)">as</span> … <span class="as" style="color:var(--yellow)">as</span>! When do we say <span style="color:var(--coral)">isn\'t</span>?';
  $('#hlBtn').classList.add('hidden'); $('#sortBtn').classList.remove('hidden');
};
$('#sortBtn').onclick = () => {
  const rows = [...notice.querySelectorAll('.srow')];
  const first = new Map(rows.map(r => [r, r.getBoundingClientRect()]));
  const cols = $('#cols'); cols.innerHTML = '';
  const eq = el('div', { class: 'col eq' }, el('h3', {}, '⚖️ Balanced = the same'));
  const neq = el('div', { class: 'col neq' }, el('h3', {}, '↘️ Not balanced = not the same'));
  rows.forEach(r => (r.dataset.eq === '1' ? eq : neq).append(r));
  eq.append(el('div', { class: 'formula' }, el('span', { class: 'chip' }, 'A'), el('span', { class: 'chip' }, 'is / are'), el('span', { class: 'chip as' }, 'as'), el('span', { class: 'chip adj' }, 'heavy'), el('span', { class: 'chip as' }, 'as'), el('span', { class: 'chip' }, 'B')));
  neq.append(el('div', { class: 'formula' }, el('span', { class: 'chip' }, 'A'), el('span', { class: 'chip neg' }, "isn't / aren't"), el('span', { class: 'chip as' }, 'as'), el('span', { class: 'chip adj' }, 'heavy'), el('span', { class: 'chip as' }, 'as'), el('span', { class: 'chip' }, 'B')));
  cols.append(eq, neq);
  rows.forEach(r => {
    const a = first.get(r), b = r.getBoundingClientRect();
    r.style.transition = 'none'; r.style.animation = 'none';
    r.style.transform = `translate(${a.left - b.left}px, ${a.top - b.top}px)`;
    requestAnimationFrame(() => requestAnimationFrame(() => { r.style.transition = ''; r.style.transform = ''; }));
  });
  audio.play('whoosh', { volume: 0.7 });
  setTimeout(() => { audio.play('tada', { volume: 0.7 }); confetti({ count: 120 }); }, 600);
  $('#noticeSub').textContent = 'Same weight → as … as.   Not the same → isn\'t as … as.';
  $('#sortBtn').classList.add('hidden'); $('#goBtn').classList.remove('hidden');
};

// ---------- Boot ----------
topbar({ title: 'Warm-up · The Balance' });
pressFx();
onKey({
  ' ': () => (notice.classList.contains('hidden') ? next() : null),
  Enter: () => (notice.classList.contains('hidden') ? next() : null),
  ArrowRight: () => (notice.classList.contains('hidden') ? next() : null),
  ArrowLeft: prev,
  n: openNotice,
});
window.__warm = { loadRound: i => loadRound(i) };
placePans();
startOverlay({ title: '⚖️ The Balance', subtitle: 'Tap anywhere to start', sounds: SOUNDS }).then(() => {
  audio.music('m_calm', { volume: 0.32 });
  loadRound(0);
});
