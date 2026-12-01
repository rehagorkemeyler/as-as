import { audio } from './audio.js';
import { $, el, sleep, shuffle, topbar, startOverlay, onKey, confetti, highlightSentence, pressFx } from './ui.js';

// ---------------------------------------------------------------
//  The Balance: things are spread over the two pans at random.
//  Students tell the teacher what to move; the teacher drags.
//  "Check!" opens the lock and the scale shows the result.
// ---------------------------------------------------------------
const S = 'assets/img/sticker/';
const SIZE = {
  football: [548, 548], watermelon: [469, 548], feather: [418, 548], stones: [548, 408], basketball: [548, 547],
  bottle: [239, 548], kgweight: [548, 548], egg: [548, 530], brick: [548, 316],
};
const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
// weight in grams, width on screen, how to say it
const KINDS = {
  egg:        { g: 60,   w: 64,  one: 'an egg',            many: n => `${NUM[n]} eggs` },
  football:   { g: 430,  w: 118, one: 'a football',        many: n => `${NUM[n]} footballs` },
  basketball: { g: 620,  w: 136, one: 'a basketball',      many: n => `${NUM[n]} basketballs` },
  bottle:     { g: 1000, w: 60,  one: 'a bottle of water', many: n => `${NUM[n]} bottles of water` },
  kgweight:   { g: 1000, w: 112, one: 'a 1 kg weight',     many: n => `${NUM[n]} 1 kg weights` },
  brick:      { g: 2500, w: 168, one: 'a brick',           many: n => `${NUM[n]} bricks` },
  watermelon: { g: 5000, w: 160, one: 'a watermelon',      many: n => `${NUM[n]} watermelons` },
  stones:     { g: 300,  w: 122, one: 'five stones',       many: n => `${NUM[n * 5] || n * 5} stones`, plural: true },
  feather:    { g: 1,    w: 70,  one: 'a feather',         many: n => `${NUM[n]} feathers` },
};
// everything in the room (7 eggs!)
const POOL = ['egg', 'egg', 'egg', 'egg', 'egg', 'egg', 'egg', 'football', 'basketball', 'bottle', 'kgweight', 'brick', 'watermelon', 'stones', 'feather'];
const TOL = 0.06; // within 6% counts as balanced
const SOUNDS = ['drumroll', 'creak', 'thud', 'pop', 'tada', 'ooh', 'boing', 'whoosh', 'ding', 'cheer', 'success', 'm_calm'];

const NS = 'http://www.w3.org/2000/svg';
const svg = $('#scene');
const beam = $('#beam');
const panL = $('#panL'), panR = $('#panR'), shelf = $('#shelf');
const lock = $('#lock');
const dragLayer = $('#dragLayer');
const PIVOT = { x: 800, y: 236 }, ARM = 500, MAX = 11;

const ticks = $('#ticks');
for (let a = -40; a <= 40; a += 10) {
  const r1 = a === 0 ? 156 : 162, r2 = a === 0 ? 190 : 180, rad = a * Math.PI / 180;
  const ln = document.createElementNS(NS, 'line');
  ln.setAttribute('x1', 800 + Math.sin(rad) * r1); ln.setAttribute('y1', 236 + Math.cos(rad) * r1);
  ln.setAttribute('x2', 800 + Math.sin(rad) * r2); ln.setAttribute('y2', 236 + Math.cos(rad) * r2);
  if (a === 0) { ln.setAttribute('stroke', '#3ee07f'); ln.setAttribute('stroke-opacity', '1'); ln.setAttribute('stroke-width', '9'); }
  ticks.append(ln);
}

// ---------- Physics ----------
let theta = 0, omega = 0, target = 0, locked = true, settled = true, lastPeak = 0, onSettle = null;
function placePans() {
  const r = theta * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  beam.setAttribute('transform', `rotate(${theta} ${PIVOT.x} ${PIVOT.y})`);
  panL.setAttribute('transform', `translate(${PIVOT.x - ARM * c} ${PIVOT.y - ARM * s})`);
  panR.setAttribute('transform', `translate(${PIVOT.x + ARM * c} ${PIVOT.y + ARM * s})`);
}
let last = performance.now();
function tick(now) {
  const dt = Math.min(0.033, (now - last) / 1000); last = now;
  if (!locked) {
    const k = 22, c = target === 0 ? 1.6 : 3.2;
    omega += (-k * (theta - target) - c * omega) * dt; theta += omega * dt;
    if (target < 0 && theta < target) { if (omega < -6) audio.play('thud', { volume: Math.min(1, -omega / 40) }); theta = target; omega = -omega * 0.25; }
    if (target > 0 && theta > target) { if (omega > 6) audio.play('thud', { volume: Math.min(1, omega / 40) }); theta = target; omega = -omega * 0.25; }
    if (Math.abs(omega) > 18 && now - lastPeak > 650) { lastPeak = now; audio.play('creak', { volume: 0.55, rate: 0.85 + Math.random() * 0.3 }); }
    if (!settled && Math.abs(theta - target) < 0.15 && Math.abs(omega) < 0.8) { settled = true; onSettle && onSettle(); }
  } else {
    theta += (Math.sin(now / 260) * 0.25 + (lockTilt || 0) - theta) * 0.1;
  }
  placePans();
  requestAnimationFrame(tick);
}
let lockTilt = 0;
requestAnimationFrame(tick);

// ---------- Things ----------
let things = [];
function makeThing(kind, id) {
  const [W, H] = SIZE[kind];
  const w = KINDS[kind].w, h = w * H / W;
  const g = document.createElementNS(NS, 'g');
  g.classList.add('drag-item');
  const im = document.createElementNS(NS, 'image');
  im.setAttribute('href', S + kind + '.webp');
  im.setAttribute('width', w); im.setAttribute('height', h);
  im.setAttribute('x', -w / 2); im.setAttribute('y', -h);
  g.append(im);
  const t = { id, kind, where: 'S', g, w, h };
  g.addEventListener('pointerdown', e => startDrag(e, t));
  return t;
}

function layout(animate = true) {
  const zones = { L: [], R: [], S: [] };
  for (const t of things) zones[t.where].push(t);
  for (const side of ['L', 'R']) {
    const holder = (side === 'L' ? panL : panR).querySelector('.items');
    const list = zones[side].slice().sort((a, b) => KINDS[b.kind].w - KINDS[a.kind].w);
    let x = -178, y = 308, rowH = 0;
    for (const t of list) {
      if (x + t.w > 182 && x > -178) { x = -178; y -= rowH * 0.8; rowH = 0; }
      place(t, holder, x + t.w / 2, y, animate);
      x += t.w + 4; rowH = Math.max(rowH, t.h);
    }
  }
  const holder = shelf.querySelector('.items');
  let x = 44, right = false;
  for (const t of zones.S) {
    if (!right && x + t.w > 610) { x = 1000; right = true; }
    place(t, holder, x + t.w / 2, 862, animate);
    x += t.w + 10;
  }
}
function place(t, holder, x, y, animate) {
  if (t.g.parentNode !== holder) holder.append(t.g);
  t.g.style.transition = animate ? 'transform .35s cubic-bezier(.2,1.3,.4,1)' : 'none';
  t.g.style.transform = `translate(${x}px, ${y}px)`;
}

const total = side => things.filter(t => t.where === side).reduce((s, t) => s + KINDS[t.kind].g, 0);
function isBalanced() {
  const L = total('L'), R = total('R');
  if (!L || !R) return false;
  return Math.abs(L - R) / Math.max(L, R) <= TOL;
}

function deal() {
  things.forEach(t => t.g.remove());
  things = POOL.map((k, i) => makeThing(k, i));
  let tries = 0;
  do {
    things.forEach(t => { t.where = 'S'; });
    const chosen = shuffle(things.filter(t => t.kind !== 'watermelon' || Math.random() < 0.4)).slice(0, 4 + Math.floor(Math.random() * 3));
    chosen.forEach((t, i) => { t.where = i % 2 ? 'L' : 'R'; });
    tries++;
  } while (isBalanced() && tries < 20);
  layout(false);
  things.forEach((t, i) => {
    if (t.where === 'S') return;
    const tr = t.g.style.transform;
    t.g.style.transform = tr + ' translateY(-900px)';
    setTimeout(() => { t.g.style.transition = 'transform .7s cubic-bezier(.3,1.35,.5,1)'; t.g.style.transform = tr; setTimeout(() => audio.play('thud', { volume: 0.45, rate: 1.1 }), 550); }, 150 + i * 70);
  });
  relock();
}

// ---------- Drag & drop ----------
let drag = null;
function svgPoint(e) {
  const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
  return p.matrixTransform(svg.getScreenCTM().inverse());
}
function startDrag(e, t) {
  if (busy) return;
  e.preventDefault();
  dragLayer.append(t.g);
  t.g.classList.add('dragging');
  t.g.style.transition = 'none';
  drag = { t };
  moveTo(svgPoint(e));
  audio.play('pop', { volume: 0.4 });
}
function moveTo(p) { drag.t.g.style.transform = `translate(${p.x}px, ${p.y + drag.t.h / 2}px) scale(1.08)`; }
svg.addEventListener('pointermove', e => { if (drag) moveTo(svgPoint(e)); });
const endDrag = e => {
  if (!drag) return;
  const { t } = drag; drag = null;
  t.g.classList.remove('dragging');
  const p = svgPoint(e);
  const pos = pan => { const m = pan.getAttribute('transform').match(/translate\(([-\d.e]+) ([-\d.e]+)\)/); return { x: +m[1], y: +m[2] }; };
  const near = pp => Math.abs(p.x - pp.x) < 270 && p.y > pp.y - 80 && p.y < pp.y + 430;
  const before = t.where;
  t.where = near(pos(panL)) ? 'L' : near(pos(panR)) ? 'R' : 'S';
  layout(true);
  audio.play(t.where === 'S' ? 'whoosh' : 'thud', { volume: 0.5, rate: 1.15 });
  if (before !== t.where) relock();
};
addEventListener('pointerup', endDrag);
addEventListener('pointercancel', endDrag);

// ---------- Check ----------
const prompt = $('#prompt'), sentence = $('#sentence'), checkBtn = $('#checkBtn');
let busy = false;
const history = [];
function relock() {
  if (!locked) {
    locked = true; target = 0; omega = 0; settled = true;
    lock.style.transform = ''; lock.style.opacity = 1;
  }
  setTag(panL, '', false); setTag(panR, '', false);
  sentence.classList.add('hidden');
  prompt.classList.remove('out');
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
const fmt = g => g >= 1000 ? (g / 1000).toLocaleString('en', { maximumFractionDigits: 2 }) + ' kg' : g + ' g';

function phrase(side) {
  const counts = {};
  things.filter(t => t.where === side).forEach(t => { counts[t.kind] = (counts[t.kind] || 0) + 1; });
  const entries = Object.entries(counts).sort((a, b) => KINDS[b[0]].g * b[1] - KINDS[a[0]].g * a[1]);
  const parts = entries.map(([k, n]) => (n === 1 ? KINDS[k].one : KINDS[k].many(n)));
  const plural = parts.length > 1 || entries.some(([k, n]) => n > 1 || KINDS[k].plural);
  const text = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0];
  return { text, plural };
}
const capFirst = s => s[0].toUpperCase() + s.slice(1);
function makeSentence() {
  const L = total('L'), R = total('R'), pl = phrase('L'), pr = phrase('R');
  if (isBalanced()) return { text: `${capFirst(pl.text)} ${pl.plural ? 'are' : 'is'} as heavy as ${pr.text}!`, eq: true };
  const [light, heavy] = L < R ? [pl, pr] : [pr, pl];
  return { text: `${capFirst(light.text)} ${light.plural ? "aren't" : "isn't"} as heavy as ${heavy.text}.`, eq: false };
}

async function check() {
  if (busy || !locked) return;
  const L = total('L'), R = total('R');
  if (!L || !R) { shakeBtn(); return; }
  busy = true; checkBtn.disabled = true;
  prompt.classList.add('out');
  audio.duckMusic(0.25);
  audio.play('drumroll', { volume: 0.85, offset: 1.6 });
  await sleep(2380);
  lock.style.transition = 'transform .4s cubic-bezier(.2,1.4,.4,1), opacity .3s';
  lock.style.transform = 'translate(800px, 420px) scale(0) rotate(180deg)';
  lock.style.opacity = 0;
  audio.play('boing', { volume: 0.6 });
  locked = false; settled = false;
  if (isBalanced()) { target = 0; omega = (Math.random() < 0.5 ? -1 : 1) * 70; }
  else {
    const strength = Math.min(1, Math.abs(Math.log(L / R)) / Math.log(2.2));
    const ang = 3 + (MAX - 3) * strength;
    target = L > R ? -ang : ang; omega = target > 0 ? 25 : -25;
  }
  await new Promise(res => { onSettle = res; setTimeout(res, 4200); });
  onSettle = null;
  audio.unduckMusic();
  setTag(panL, fmt(L), true); audio.play('pop', { volume: 0.6 });
  await sleep(220);
  setTag(panR, fmt(R), true); audio.play('pop', { volume: 0.6, rate: 1.2 });
  const s = makeSentence();
  if (s.eq) { audio.play('tada', { volume: 0.8 }); audio.play('ooh', { volume: 0.5, delay: 0.25 }); confetti({ y: 0.45, count: 150 }); }
  else audio.play('ding', { volume: 0.6 });
  await sleep(400);
  showSentence(s.text);
  if (!history.some(h => h.text === s.text)) { history.push(s); $('#nCount').textContent = history.length; }
  busy = false; checkBtn.disabled = false;
}
function shakeBtn() { checkBtn.classList.remove('shake'); void checkBtn.offsetWidth; checkBtn.classList.add('shake'); audio.play('boing', { volume: 0.4 }); }

function showSentence(text) {
  sentence.innerHTML = '';
  const tmp = el('div', { html: highlightSentence(text, 'heavy') });
  const nodes = [];
  tmp.childNodes.forEach(n => {
    if (n.nodeType === 3) n.textContent.split(/(\s+)/).forEach(t => { if (t.trim()) nodes.push(el('span', { class: 'w' }, t)); else if (t) nodes.push(document.createTextNode(t)); });
    else { const w = el('span', { class: 'w' }); w.append(n.cloneNode(true)); nodes.push(w); }
  });
  sentence.append(...nodes);
  sentence.classList.remove('hidden', 'pop-in'); void sentence.offsetWidth; sentence.classList.add('pop-in');
  [...sentence.querySelectorAll('.w')].forEach((w, i) => setTimeout(() => { w.classList.add('on'); audio.play('pop', { volume: 0.22, rate: 0.9 + i * 0.04 }); }, 110 * i));
}

checkBtn.onclick = check;
$('#shuffleBtn').onclick = () => { if (!busy) { audio.play('whoosh', { volume: 0.6 }); deal(); } };

// ---------- Noticing ----------
const notice = $('#notice');
function openNotice() {
  if (!history.length) { shakeBtn(); return; }
  audio.play('whoosh', { volume: 0.6 });
  notice.classList.remove('hidden', 'hl');
  const cols = $('#cols'); cols.innerHTML = '';
  const colAll = el('div', { class: 'col' });
  cols.append(colAll);
  history.slice(-8).forEach((r, i) => {
    const row = el('div', { class: 'srow pop-in', style: { animationDelay: (i * 0.1) + 's' } }, el('span', { class: 'txt', html: highlightSentence(r.text, 'heavy') }));
    row.dataset.eq = r.eq ? '1' : '0';
    colAll.append(row);
    setTimeout(() => audio.play('pop', { volume: 0.3 }), i * 100);
  });
  $('#noticeSub').textContent = 'What is the same in all the sentences?';
  $('#hlBtn').classList.remove('hidden'); $('#sortBtn').classList.add('hidden'); $('#goBtn').classList.add('hidden');
}
$('#noticeBtn').onclick = openNotice;
$('#backBtn').onclick = () => notice.classList.add('hidden');
$('#hlBtn').onclick = () => {
  notice.classList.add('hl');
  audio.play('success', { volume: 0.7 });
  $('#noticeSub').innerHTML = 'Every sentence has <span style="color:var(--yellow)">as</span> … <span style="color:var(--yellow)">as</span>! When do we say <span style="color:var(--coral)">isn\'t</span>?';
  $('#hlBtn').classList.add('hidden'); $('#sortBtn').classList.remove('hidden');
};
$('#sortBtn').onclick = () => {
  const rows = [...notice.querySelectorAll('.srow')];
  const first = new Map(rows.map(r => [r, r.getBoundingClientRect()]));
  const cols = $('#cols'); cols.innerHTML = '';
  const eq = el('div', { class: 'col eq' }, el('h3', {}, '⚖️ Balanced = the same'));
  const neq = el('div', { class: 'col neq' }, el('h3', {}, '↘️ Not balanced = not the same'));
  rows.forEach(r => (r.dataset.eq === '1' ? eq : neq).append(r));
  const chip = (c, t) => el('span', { class: 'chip ' + c }, t);
  eq.append(el('div', { class: 'formula' }, chip('', 'A'), chip('', 'is / are'), chip('as', 'as'), chip('adj', 'heavy'), chip('as', 'as'), chip('', 'B')));
  neq.append(el('div', { class: 'formula' }, chip('', 'A'), chip('neg', "isn't / aren't"), chip('as', 'as'), chip('adj', 'heavy'), chip('as', 'as'), chip('', 'B')));
  cols.append(eq, neq);
  rows.forEach(r => {
    const a = first.get(r), b = r.getBoundingClientRect();
    r.style.transition = 'none'; r.style.animation = 'none';
    r.style.transform = `translate(${a.left - b.left}px, ${a.top - b.top}px)`;
    requestAnimationFrame(() => requestAnimationFrame(() => { r.style.transition = ''; r.style.transform = ''; }));
  });
  audio.play('whoosh', { volume: 0.7 });
  setTimeout(() => { audio.play('tada', { volume: 0.7 }); confetti({ count: 120 }); }, 600);
  $('#noticeSub').textContent = "Same weight → as … as.   Not the same → isn't as … as.";
  $('#sortBtn').classList.add('hidden'); $('#goBtn').classList.remove('hidden');
};

// ---------- Boot ----------
topbar({ title: 'The Balance' });
pressFx();
onKey({
  ' ': () => (notice.classList.contains('hidden') ? check() : null),
  Enter: () => (notice.classList.contains('hidden') ? check() : null),
  n: openNotice,
  s: () => $('#shuffleBtn').click(),
});
placePans();
window.__warm = { deal, things: () => things, layout, check, makeSentence };
startOverlay({ title: '⚖️ The Balance', subtitle: 'Tap anywhere to start', sounds: SOUNDS }).then(() => {
  audio.music('m_calm', { volume: 0.32 });
  deal();
});
