import { audio } from './audio.js';
import { $, el, sleep, shuffle, topbar, startOverlay, onKey, confetti, highlightSentence, pressFx, toast } from './ui.js';

const ST = 'assets/img/sticker/', PH = 'assets/img/photo/';

const STUDENT_SVG = `<svg viewBox="0 0 40 60" xmlns="http://www.w3.org/2000/svg"><rect x="9" y="22" width="22" height="24" rx="9" fill="#3aa0ff"/><rect x="4" y="24" width="8" height="16" rx="4" fill="#ff9f1c"/><circle cx="20" cy="13" r="9" fill="#ffcf9e"/><path d="M11 12a9 9 0 0 1 18 0c-3-3-12-3-18 0z" fill="#5b3a29"/><rect x="11" y="44" width="7" height="14" rx="3" fill="#1b1340"/><rect x="22" y="44" width="7" height="14" rx="3" fill="#1b1340"/></svg>`;
const PERSON_SVG = c => `<svg viewBox="0 0 30 50" xmlns="http://www.w3.org/2000/svg"><circle cx="15" cy="9" r="8" fill="${c}"/><path d="M3 48V29a12 12 0 0 1 24 0v19z" fill="${c}"/></svg>`;

const ROUNDS = [
  { type: 'count', viz: 'stack', adj: 'tall',
    a: { name: 'Atakule', img: PH + 'atakule.jpg', fact: '125 m', value: 125 },
    b: { name: 'a giraffe', sticker: 'giraffe', fact: '5 m', value: 5 },
    question: 'Atakule is as tall as <span class="blank">?</span> giraffes.',
    tiles: ['Atakule', 'is', 'as', 'tall', 'as', '# giraffes'],
    answer: 25, final: 'Atakule is as tall as 25 giraffes!', math: '125 m ÷ 5 m = 25' },
  { type: 'count', viz: 'row', adj: 'long',
    a: { name: 'a blue whale', img: PH + 'whale.jpg', fact: '25 m', value: 25 },
    b: { name: 'an EGO bus', sticker: 'bus', fact: '12 m', value: 12 },
    question: 'A blue whale is as long as <span class="blank">?</span> buses.',
    tiles: ['A blue whale', 'is', 'as', 'long', 'as', '# buses'],
    answer: 2, final: 'A blue whale is as long as 2 buses!', math: '25 m ÷ 12 m ≈ 2' },
  { type: 'count', viz: 'grid', adj: 'heavy',
    a: { name: 'an elephant', img: PH + 'elephant.jpg', sticker: 'elephant', fact: '6,000 kg', value: 6000 },
    b: { name: 'a 6th grader', icon: STUDENT_SVG, fact: '40 kg', value: 40 },
    question: 'An elephant is as heavy as <span class="blank">?</span> students.',
    tiles: ['An elephant', 'is', 'as', 'heavy', 'as', '# students'],
    answer: 150, cols: 15, final: 'An elephant is as heavy as 150 students!', math: '6,000 kg ÷ 40 kg = 150' },
  { type: 'yesno', viz: 'bars', adj: 'tall',
    a: { name: 'Atakule', img: PH + 'atakule.jpg', fact: '125 m', value: 125 },
    b: { name: 'the Eiffel Tower', img: PH + 'eiffel.jpg', fact: '330 m', value: 330 },
    question: 'Is Atakule as tall as the Eiffel Tower?', answer: 'no',
    tiles: ['Atakule', "isn't", 'as', 'tall', 'as', 'the Eiffel Tower'], distractors: ['is'],
    final: "Atakule isn't as tall as the Eiffel Tower." },
  { type: 'count', viz: 'grid', adj: 'heavy',
    a: { name: 'an ostrich egg', img: PH + 'ostrichegg.jpg', sticker: 'ostrichegg', fact: '1.4 kg', value: 1440 },
    b: { name: 'a chicken egg', sticker: 'egg', fact: '60 g', value: 60 },
    question: 'An ostrich egg is as heavy as <span class="blank">?</span> chicken eggs.',
    tiles: ['An ostrich egg', 'is', 'as', 'heavy', 'as', '# chicken eggs'],
    answer: 24, cols: 6, final: 'An ostrich egg is as heavy as 24 chicken eggs!', math: '1,440 g ÷ 60 g = 24' },
  { type: 'count', viz: 'stack', adj: 'high',
    a: { name: 'Mount Everest', img: PH + 'everest.jpg', fact: '8,849 m', value: 8849 },
    b: { name: 'the Eiffel Tower', sticker: 'eiffel', fact: '330 m', value: 330 },
    question: 'Mount Everest is as high as <span class="blank">?</span> Eiffel Towers.',
    tiles: ['Mount Everest', 'is', 'as', 'high', 'as', '# Eiffel Towers'],
    answer: 27, final: 'Mount Everest is as high as 27 Eiffel Towers!', math: '8,849 m ÷ 330 m ≈ 27' },
  { type: 'yesno', viz: 'people', adj: 'crowded',
    a: { name: 'Ankara', img: PH + 'ankara.jpg', fact: '≈ 6 million people', value: 6 },
    b: { name: 'Istanbul', img: PH + 'istanbul.jpg', fact: '≈ 16 million people', value: 16 },
    question: 'Is Ankara as crowded as Istanbul?', answer: 'no',
    tiles: ['Ankara', "isn't", 'as', 'crowded', 'as', 'Istanbul'], distractors: ['is'],
    final: "Ankara isn't as crowded as Istanbul." },
  { type: 'count', viz: 'stack', adj: 'tall',
    a: { name: 'Burj Khalifa', img: PH + 'burj.jpg', fact: '828 m', value: 828 },
    b: { name: 'Atakule', img: PH + 'atakule.jpg', unit: 'atakule', fact: '125 m', value: 125 },
    question: 'Burj Khalifa is as tall as <span class="blank">?</span> Atakules.',
    tiles: ['Burj Khalifa', 'is', 'as', 'tall', 'as', '# Atakules'],
    answer: 7, final: 'Burj Khalifa is (almost) as tall as 7 Atakules!', math: '828 m ÷ 125 m ≈ 6.6 → almost 7' },
];

const SOUNDS = ['pop', 'coin', 'drumroll', 'tada', 'fanfare', 'ding', 'boing', 'wrong', 'whoosh', 'cheer', 'ooh', 'aww', 'tick', 'beeps', 'success', 'correct', 'm_upbeat'];

// ---------- refs ----------
const meet = $('#meet'), viz = $('#viz'), qbar = $('#qbar'), question = $('#question'), slotsEl = $('#slots');
const tilesEl = $('#tiles'), yesnoEl = $('#yesno'), stepsEl = $('#steps'), resultEl = $('#result');
const actionBtn = $('#actionBtn'), prevBtn = $('#prevBtn'), timerBtn = $('#timerBtn');
const pad = $('#pad'), padDisplay = $('#padDisplay');

let idx = 0, phase = '', guess = null, vote = null, busy = false;

function setCard(card, side) {
  const ph = card.querySelector('.ph');
  ph.className = 'ph';
  ph.innerHTML = '';
  if (side.img && !side.icon) { ph.append(el('img', { src: side.img, alt: side.name })); }
  else if (side.icon) { ph.classList.add('sticker'); ph.innerHTML = `<div style="height:70%;aspect-ratio:2/3">${side.icon}</div>`; }
  if (side.sticker && !side.img) { ph.classList.add('sticker'); ph.innerHTML = ''; ph.append(el('img', { src: ST + side.sticker + '.webp', alt: side.name })); }
  card.querySelector('.nm').textContent = side.name[0].toUpperCase() + side.name.slice(1);
  const f = card.querySelector('.fact'); f.textContent = side.fact; f.classList.remove('on');
}

function steps(list, on) {
  stepsEl.innerHTML = '';
  list.forEach((s, i) => stepsEl.append(el('span', { class: 'st' + (i < on ? ' done' : i === on ? ' on' : '') }, `${i + 1} ${s}`)));
}

function loadRound(i) {
  idx = i; guess = null; vote = null; busy = false;
  const r = ROUNDS[i];
  $('#roundChip').textContent = `Round ${i + 1} / ${ROUNDS.length}`;
  setCard($('#cardA'), r.a); setCard($('#cardB'), r.b);
  meet.classList.remove('hidden', 'small');
  meet.style.opacity = 1;
  [...meet.children].forEach((c, k) => { c.classList.remove('pop-in'); void c.offsetWidth; c.classList.add('pop-in'); c.style.animationDelay = (k * 0.12) + 's'; });
  audio.play('whoosh', { volume: 0.5 });
  viz.classList.add('hidden'); viz.innerHTML = ''; viz.removeAttribute('style');
  resultEl.classList.add('hidden'); resultEl.innerHTML = '';
  qbar.classList.remove('hidden');
  question.classList.remove('hidden'); question.innerHTML = r.question;
  slotsEl.innerHTML = ''; tilesEl.innerHTML = '';
  prevBtn.disabled = i === 0;
  if (r.type === 'count') {
    phase = 'guess';
    yesnoEl.classList.add('hidden');
    steps(['Guess', 'Build', 'Reveal'], 0);
    actionBtn.textContent = '✍️ Build it';
    actionBtn.className = 'btn big purple';
  } else {
    phase = 'ask';
    yesnoEl.classList.remove('hidden');
    yesnoEl.querySelectorAll('.btn').forEach(b => { b.style.opacity = 1; b.style.transform = ''; });
    steps(['Vote', 'Reveal', 'Build'], 0);
    actionBtn.textContent = '🥁 Reveal!';
    actionBtn.className = 'btn big coral';
  }
}

// ---------- Tiles ----------
let built = [], expected = [];
function startBuild(r) {
  phase = 'build';
  question.classList.add('hidden');
  yesnoEl.classList.add('hidden');
  expected = r.tiles.slice();
  built = [];
  slotsEl.innerHTML = '';
  expected.forEach((w, k) => slotsEl.append(el('div', { class: 'slot' + (k === 0 ? ' next' : '') }, '')));
  tilesEl.innerHTML = '';
  const words = shuffle([...expected, ...(r.distractors || [])]);
  words.forEach((w, k) => {
    const t = el('button', { class: 'tile', style: { animationDelay: (k * 0.06) + 's' } }, w.replace('#', '?'));
    t.dataset.w = w;
    t.onclick = () => tapTile(t, r);
    tilesEl.append(t);
  });
  actionBtn.textContent = '⏭ Skip';
  actionBtn.className = 'btn ghost';
}

function classFor(w, adj) {
  const c = w.toLowerCase();
  if (c === 'as') return 'as';
  if (c === "isn't" || c === "aren't") return 'neg';
  if (c === adj) return 'adj';
  return '';
}

function tapTile(t, r) {
  if (t.classList.contains('used') || phase !== 'build') return;
  const need = expected[built.length];
  // "as" tiles are interchangeable
  if (t.dataset.w === need) {
    t.classList.add('used');
    const slot = slotsEl.children[built.length];
    slot.textContent = need.replace('#', '?');
    slot.className = 'slot filled ' + classFor(need, r.adj);
    built.push(need);
    audio.play('pop', { volume: 0.6, rate: 0.9 + built.length * 0.06 });
    const nx = slotsEl.children[built.length];
    if (nx) nx.classList.add('next');
    if (built.length === expected.length) buildDone(r);
  } else {
    t.classList.remove('bad'); void t.offsetWidth; t.classList.add('bad');
    audio.play('boing', { volume: 0.45, rate: 0.8 });
  }
}

async function buildDone(r) {
  audio.play('correct', { volume: 0.7 });
  tilesEl.innerHTML = '';
  if (r.type === 'count') {
    await sleep(300);
    openPad();
  } else {
    // yes/no rounds: building the answer is the last step
    confetti({ y: 0.65, count: 90 });
    audio.play('cheer', { volume: 0.5 });
    steps(['Vote', 'Reveal', 'Build'], 3);
    phase = 'done';
    actionBtn.textContent = idx === ROUNDS.length - 1 ? '🏁 Finish' : 'Next ▶';
    actionBtn.className = 'btn big green';
  }
}

// ---------- Number pad ----------
let padVal = '';
const keys = $('#keys');
['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'C'].forEach(k => {
  const b = el('button', {}, k);
  b.onclick = () => {
    if (k === '⌫') padVal = padVal.slice(0, -1);
    else if (k === 'C') padVal = '';
    else if (padVal.length < 4) padVal = (padVal === '0' ? '' : padVal) + k;
    padDisplay.textContent = padVal || '0';
    audio.play('pop', { volume: 0.4, rate: 1 + (+k || 0) * 0.03 });
  };
  keys.append(b);
});
function openPad() { padVal = ''; padDisplay.textContent = '0'; pad.classList.remove('hidden'); }
$('#padOk').onclick = () => {
  if (!padVal) { toast('Type a number first!'); return; }
  guess = +padVal;
  pad.classList.add('hidden');
  const r = ROUNDS[idx];
  const last = slotsEl.lastElementChild;
  last.textContent = r.tiles[r.tiles.length - 1].replace('#', guess);
  last.classList.remove('filled'); void last.offsetWidth; last.classList.add('filled', 'num');
  last.onclick = openPad;
  audio.play('ding', { volume: 0.7 });
  phase = 'ready';
  steps(['Guess', 'Build', 'Reveal'], 2);
  actionBtn.textContent = '🥁 Reveal!';
  actionBtn.className = 'btn big coral';
};

// ---------- Yes / No ----------
yesnoEl.querySelectorAll('.btn').forEach(b => b.onclick = () => {
  if (phase !== 'ask') return;
  vote = b.dataset.a;
  yesnoEl.querySelectorAll('.btn').forEach(x => { x.style.opacity = x === b ? 1 : 0.35; x.style.transform = x === b ? 'scale(1.06)' : ''; });
  audio.play('ding', { volume: 0.6 });
});

// ---------- Reveal ----------
async function reveal() {
  const r = ROUNDS[idx];
  busy = true;
  actionBtn.disabled = true;
  audio.duckMusic(0.2);
  audio.play('drumroll', { volume: 0.85 });
  meet.style.transition = 'opacity .4s'; meet.style.opacity = 0;
  slotsEl.innerHTML = ''; tilesEl.innerHTML = ''; question.classList.add('hidden'); yesnoEl.classList.add('hidden');
  await sleep(500);
  meet.classList.add('hidden');
  viz.className = 'viz tall';
  viz.removeAttribute('style');
  viz.innerHTML = '';
  await sleep(1200);
  const builders = { stack: vizStack, row: vizRow, grid: vizGrid, bars: vizBars, people: vizPeople };
  await builders[r.viz](r);
  audio.unduckMusic();
  showResult(r);
  busy = false;
  actionBtn.disabled = false;
}

function counterEl(text = '0', sub = '') {
  const c = el('div', { class: 'counter' }, text);
  if (sub) c.append(el('small', {}, sub));
  return c;
}
function tickSound(i) { audio.play('coin', { volume: 0.35, rate: 0.9 + Math.min(0.8, i * 0.02) }); }
async function countUp(n, add, counter, sub, total = 2600) {
  const dt = Math.max(14, Math.min(200, total / n));
  for (let i = 1; i <= n; i++) {
    add(i);
    counter.firstChild.textContent = i;
    if (n < 40 || i % Math.ceil(n / 40) === 0) tickSound(i);
    await sleep(dt);
  }
  counter.firstChild.textContent = n;
}

function unitNode(r, h) {
  if (r.b.unit === 'atakule') {
    const u = el('div', { class: 'unit atakule', style: { height: h + 'px', width: (h * 0.55) + 'px' } },
      el('img', { class: 'top', src: ST + 'atakule_top.webp', alt: '' }), el('div', { class: 'shaft' }));
    return u;
  }
  return el('img', { src: ST + r.b.sticker + '.webp', alt: '', style: { height: h + 'px' } });
}

function subjectBar(side, heightPx, cls = '') {
  const col = el('div', { class: 'col' });
  const bar = el('div', { class: 'bar ' + cls, style: { height: heightPx + 'px' } },
    el('div', { class: 'cap' }, el('img', { src: side.img, alt: '' })),
    el('div', { class: 'val' }, side.fact));
  col.append(bar, el('div', { class: 'lab' }, cap(side.name)));
  return col;
}
const cap = s => s[0].toUpperCase() + s.slice(1);

async function vizStack(r) {
  // A "zoom-out" tower: units pile up while the camera zooms out until the whole tower fits.
  viz.style.alignItems = 'stretch';
  const H = viz.clientHeight - 10;
  const U = 160; // world px per unit
  const left = el('div', { class: 'col', style: { justifyContent: 'center', width: '24vmin' } },
    el('div', { class: 'card a', style: { height: '30vmin', transform: 'rotate(-2deg)' } },
      el('div', { class: 'ph' }, el('img', { src: r.a.img, alt: '' })), el('div', { class: 'nm', style: { fontSize: '2.6vmin' } }, cap(r.a.name))),
    el('div', { class: 'lab', style: { fontSize: '4vmin', color: 'var(--yellow)' } }, r.a.fact));
  const win = el('div', { style: { position: 'relative', height: H + 'px', width: '46vmin', overflow: 'hidden', borderRadius: '2vmin', background: 'linear-gradient(#ffffff10, #ffffff05)', boxShadow: 'inset 0 0 0 .4vmin #ffffff22' } });
  const world = el('div', { style: { position: 'absolute', left: '50%', bottom: '0', width: '1px', height: '1px', transformOrigin: '0 100%', transition: 'transform .35s ease-out' } });
  const total = r.answer * U;
  const bar = el('div', { style: { position: 'absolute', bottom: 0, left: (-U * 1.05) + 'px', width: (U * 0.75) + 'px', height: total + 'px', borderRadius: '24px 24px 4px 4px',
    background: 'repeating-linear-gradient(0deg, #8b6cff 0 ' + (U - 4) + 'px, #7356ee ' + (U - 4) + 'px ' + U + 'px)', boxShadow: '0 10px 30px rgba(0,0,0,.35)' } });
  const flag = el('div', { style: { position: 'absolute', left: '50%', top: '-46px', transform: 'translateX(-50%)', fontSize: '60px' } }, '🚩');
  bar.append(flag);
  const stack = el('div', { style: { position: 'absolute', bottom: 0, left: (U * 0.1) + 'px', width: (U * 1.2) + 'px', height: '0', display: 'flex', flexDirection: 'column-reverse', alignItems: 'center' } });
  world.append(bar, stack);
  win.append(world);
  const counter = counterEl('0', r.tiles[r.tiles.length - 1].replace('# ', ''));
  counter.style.position = 'relative'; counter.style.transform = 'none'; counter.style.right = 'auto'; counter.style.top = 'auto';
  const right = el('div', { class: 'col', style: { justifyContent: 'center', width: '30vmin' } },
    unitNode(r, Math.min(130, H * 0.3)), el('div', { class: 'lab' }, cap(r.b.name) + ' = ' + r.b.fact), counter);
  viz.append(left, win, right);
  const fit = n => { const s = Math.min(H / (2.6 * U), H / ((n + 1.4) * U)); world.style.transform = `scale(${s})`; };
  fit(0);
  await sleep(800);
  let n = 0;
  await countUp(r.answer, () => { n++; const u = unitNode(r, U); u.style.flex = 'none'; stack.append(u); stack.style.height = (n * U) + 'px'; fit(n); }, counter, '', r.answer > 20 ? 4200 : 2600);
}

async function vizRow(r) {
  viz.className = 'viz tall';
  viz.style.flexDirection = 'column';
  viz.style.alignItems = 'flex-start';
  viz.style.justifyContent = 'center';
  viz.style.alignItems = 'center';
  const rowH = innerHeight * 0.22;
  const W = Math.min(viz.clientWidth * 0.75, (rowH / 0.72) * r.a.value / r.b.value);
  const whale = el('div', { style: { position: 'relative', width: W + 'px', height: '17vh', borderRadius: '9vh', overflow: 'hidden', boxShadow: '0 1vmin 2vmin rgba(0,0,0,.35)', animation: 'grow-x .9s cubic-bezier(.2,1.1,.3,1) both', transformOrigin: '0 50%' } },
    el('img', { src: r.a.img, alt: '', style: { width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 55%' } }),
    el('div', { style: { position: 'absolute', right: '2vmin', top: '50%', transform: 'translateY(-50%)', fontFamily: 'Fredoka', fontWeight: 700, fontSize: '4vmin', background: 'rgba(0,0,0,.45)', padding: '.4vmin 2vmin', borderRadius: '999px' } }, cap(r.a.name) + ' · ' + r.a.fact));
  const style = document.createElement('style');
  style.textContent = '@keyframes grow-x { from { transform: scaleX(0) } to { transform: none } }';
  document.head.append(style);
  const row = el('div', { class: 'row', style: { marginTop: '3vh', position: 'relative', width: W + 'px', height: rowH + 'px' } });
  const counter = counterEl('0', 'buses');
  counter.style.right = '-4vmin';
  row.append(counter);
  viz.append(whale, row);
  await sleep(1000);
  const unitW = W * r.b.value / r.a.value;
  await countUp(r.answer, i => {
    const im = el('img', { src: ST + r.b.sticker + '.webp', alt: '', style: { width: unitW + 'px', position: 'absolute', left: ((i - 1) * unitW) + 'px', bottom: 0, animation: 'drop-in .4s cubic-bezier(.2,1.6,.4,1) both' } });
    row.append(im);
    audio.play('whoosh', { volume: 0.4 });
  }, counter, '', 1400);
}

async function vizGrid(r) {
  const H = viz.clientHeight - 40;
  const left = el('div', { class: 'col', style: { justifyContent: 'center' } },
    el('img', { class: 'big-subject', src: ST + r.a.sticker + '.webp', alt: '', style: { height: (H * 0.62) + 'px' } }),
    el('div', { class: 'lab', style: { fontSize: '3.6vmin' } }, cap(r.a.name) + ' · ' + r.a.fact));
  viz.append(left, el('div', { class: 'display', style: { fontSize: '10vmin', alignSelf: 'center', color: 'var(--yellow)' } }, '='));
  const cols = r.cols, rows = Math.ceil(r.answer / cols);
  const cell = Math.min((H - 50) / rows, (viz.clientWidth * 0.42) / cols);
  const grid = el('div', { class: 'grid', style: { gridTemplateColumns: `repeat(${cols}, ${cell}px)`, gridAutoRows: cell + 'px' } });
  const right = el('div', { class: 'col', style: { justifyContent: 'center' } }, grid, el('div', { class: 'lab' }, cap(r.b.name) + ' = ' + r.b.fact));
  const counter = counterEl('0', r.tiles[r.tiles.length - 1].replace('# ', ''));
  right.append(counter);
  viz.append(right);
  // Reserve full grid size so it does not jump
  grid.style.height = (rows * cell + (rows - 1) * 3) + 'px';
  await sleep(700);
  await countUp(r.answer, () => {
    const n = r.b.icon ? el('div', { html: r.b.icon, style: { width: '100%', height: '100%' } }) : el('img', { src: ST + r.b.sticker + '.webp', alt: '', style: { width: '100%', height: '100%', objectFit: 'contain' } });
    grid.append(n);
  }, counter, '', r.answer > 60 ? 3200 : 2400);
}

async function vizBars(r) {
  const H = viz.clientHeight - 150;
  const max = Math.max(r.a.value, r.b.value);
  viz.append(subjectBar(r.a, H * r.a.value / max));
  await sleep(500);
  audio.play('whoosh', { volume: 0.5 });
  viz.append(subjectBar(r.b, H * r.b.value / max, 'b'));
  await sleep(1100);
}

async function vizPeople(r) {
  viz.style.alignItems = 'center';
  const box = el('div', { class: 'people' });
  viz.append(box);
  for (const [side, color] of [[r.a, '#8b6cff'], [r.b, '#22d3bd']]) {
    const row = el('div', { class: 'prow' }, el('div', { class: 'pl' }, side.name));
    box.append(row);
    for (let i = 0; i < side.value; i++) {
      row.append(el('div', { html: PERSON_SVG(color), style: { width: '4.6vmin', height: '7.6vmin', animation: 'drop-in .3s cubic-bezier(.2,1.6,.4,1) both' } }));
      tickSound(i); await sleep(110);
    }
    row.append(el('div', { class: 'pv' }, side.fact));
    await sleep(400);
  }
  box.append(el('div', { style: { color: 'var(--muted)', fontSize: '2.4vmin', textAlign: 'center' } }, '1 person = 1 million people'));
}

function showResult(r) {
  resultEl.classList.remove('hidden');
  resultEl.innerHTML = '';
  qbar.classList.add('hidden');
  if (r.type === 'count') {
    let verdict = 'Here it is!', cls = 'meh';
    if (guess != null) {
      const diff = Math.abs(guess - r.answer) / r.answer;
      if (guess === r.answer) { verdict = `🎯 WOW! Exactly ${r.answer}!`; cls = ''; }
      else if (diff <= 0.2) { verdict = `🔥 So close! You said ${guess}.`; cls = ''; }
      else if (diff <= 0.5) { verdict = `👍 Not bad! You said ${guess}.`; cls = 'meh'; }
      else { verdict = `😲 Surprise! You said ${guess}.`; cls = 'meh'; }
      if (!cls) { audio.play('fanfare', { volume: 0.8 }); confetti({ count: 170 }); } else audio.play('tada', { volume: 0.7 });
    } else { audio.play('tada', { volume: 0.7 }); }
    audio.play('cheer', { volume: 0.45, delay: 0.3 });
    resultEl.append(el('div', { class: 'verdict ' + cls }, verdict),
      el('div', { class: 'final', html: highlightSentence(r.final, r.adj) }),
      el('div', { class: 'math' }, r.math + '  ·  Who was the closest? ⭐'));
    steps(['Guess', 'Build', 'Reveal'], 3);
    phase = 'done';
    actionBtn.textContent = idx === ROUNDS.length - 1 ? '🏁 Finish' : 'Next ▶';
    actionBtn.className = 'btn big green';
  } else {
    const right = vote ? vote === r.answer : null;
    const ans = r.answer === 'no' ? "No, it isn't!" : 'Yes, it is!';
    resultEl.append(el('div', { class: 'verdict ' + (right === false ? 'meh' : '') }, (right === true ? '✅ ' : right === false ? '❌ ' : '') + ans));
    if (right === false) audio.play('aww', { volume: 0.6 }); else { audio.play('fanfare', { volume: 0.7 }); confetti({ count: 120 }); }
    phase = 'answer';
    steps(['Vote', 'Reveal', 'Build'], 2);
    actionBtn.textContent = '✍️ Build the answer';
    actionBtn.className = 'btn big purple';
  }
}

function buildAnswer(r) {
  // keep the verdict, show the slots under it
  resultEl.classList.add('hidden');
  qbar.classList.remove('hidden');
  startBuild(r);
  phase = 'build';
}

// ---------- Main action ----------
async function action() {
  if (busy) return;
  const r = ROUNDS[idx];
  if (phase === 'guess') { steps(['Guess', 'Build', 'Reveal'], 1); startBuild(r); return; }
  if (phase === 'build' && r.type === 'count') { // skip building
    tilesEl.innerHTML = ''; phase = 'ready'; steps(['Guess', 'Build', 'Reveal'], 2);
    actionBtn.textContent = '🥁 Reveal!'; actionBtn.className = 'btn big coral'; return;
  }
  if (phase === 'build' && r.type === 'yesno') { // skip building the answer
    tilesEl.innerHTML = ''; slotsEl.innerHTML = '';
    resultEl.classList.remove('hidden'); resultEl.append(el('div', { class: 'final', html: highlightSentence(r.final, r.adj) }));
    phase = 'done'; actionBtn.textContent = idx === ROUNDS.length - 1 ? '🏁 Finish' : 'Next ▶'; actionBtn.className = 'btn big green'; return;
  }
  if (phase === 'ready' || phase === 'ask') { stopTimer(); return reveal(); }
  if (phase === 'answer') return buildAnswer(r);
  if (phase === 'done') {
    if (idx < ROUNDS.length - 1) loadRound(idx + 1);
    else finish();
  }
}
actionBtn.onclick = action;
prevBtn.onclick = () => { if (!busy && idx > 0) loadRound(idx - 1); };

function finish() {
  viz.innerHTML = ''; viz.classList.add('hidden'); meet.classList.add('hidden'); qbar.classList.add('hidden');
  resultEl.classList.remove('hidden');
  resultEl.style.top = '30vh';
  resultEl.innerHTML = '';
  resultEl.append(el('div', { class: 'final' }, '🎉 Great guessing!'),
    el('a', { class: 'btn big green', href: 'race.html', style: { marginTop: '3vmin' } }, 'Start the race 🏎️'));
  confetti({ count: 220 }); audio.play('fanfare');
  stepsEl.innerHTML = '';
  actionBtn.classList.add('hidden');
}

// ---------- Timer ----------
let timerInt = null;
const timerEl = $('#timer'), timerArc = $('#timerArc'), timerNum = $('#timerNum');
function stopTimer() { clearInterval(timerInt); timerInt = null; timerEl.classList.add('hidden'); audio.stopLoop('tick'); }
timerBtn.onclick = () => {
  if (timerInt) { stopTimer(); return; }
  let t = 20; const C = 276.5;
  timerEl.classList.remove('hidden', 'hurry');
  timerNum.textContent = t; timerArc.style.transition = 'none'; timerArc.style.strokeDashoffset = 0;
  requestAnimationFrame(() => { timerArc.style.transition = ''; });
  timerInt = setInterval(() => {
    t--; timerNum.textContent = t; timerArc.style.strokeDashoffset = C * (1 - t / 20);
    if (t === 5) { timerEl.classList.add('hurry'); audio.loop('tick', 'tick', { volume: 0.6 }); }
    if (t <= 0) { stopTimer(); audio.play('beeps', { volume: 0.7 }); toast("Time's up! ✋"); }
  }, 1000);
};

// ---------- Boot ----------
topbar({ title: 'Pre-stage · How Many Giraffes?' });
pressFx();
onKey({ ' ': action, Enter: action, ArrowRight: action, ArrowLeft: () => prevBtn.click() });
window.__guess = { loadRound: i => loadRound(i) };
startOverlay({ title: '🦒 How Many Giraffes?', sounds: SOUNDS }).then(() => {
  audio.music('m_upbeat', { volume: 0.22 });
  loadRound(0);
});
