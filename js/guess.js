import { audio } from './audio.js';
import { $, el, sleep, topbar, startOverlay, onKey, confetti, highlightSentence, pressFx, toast } from './ui.js';

const ST = 'assets/img/sticker/', PH = 'assets/img/photo/';

// sides: img = photo on the card, sticker = cut-out picture, unit/subject = how it is drawn in the reveal
const ROUNDS = [
  { type: 'count', viz: 'stack', adj: 'tall',
    a: { name: 'Atakule', img: PH + 'atakule.jpg', draw: 'atakule', fact: '125 m', value: 125 },
    b: { name: 'a giraffe', sticker: 'giraffe', draw: 'giraffe', fact: '5 m', value: 5 },
    question: 'Atakule is as tall as <span class="blank">?</span> giraffes.',
    answer: 25, unitWord: 'giraffes', final: 'Atakule is as tall as 25 giraffes!', math: '125 m ÷ 5 m = 25',
    fun: "Fun fact: a giraffe's neck alone is about 2 metres long!" },
  { type: 'count', viz: 'row', adj: 'long',
    a: { name: 'a blue whale', sticker: 'whale', fact: '25 m', value: 25 },
    b: { name: 'an EGO bus', sticker: 'bus', fact: '12 m', value: 12 },
    question: 'A blue whale is as long as <span class="blank">?</span> buses.',
    answer: 2, unitWord: 'buses', final: 'A blue whale is as long as 2 buses!', math: '25 m ÷ 12 m ≈ 2',
    fun: 'Fun fact: the blue whale is the biggest animal that ever lived. It is bigger than any dinosaur!' },
  { type: 'count', viz: 'grid', adj: 'heavy',
    a: { name: 'an elephant', img: PH + 'elephant.jpg', sticker: 'elephant', fact: '6,000 kg', value: 6000 },
    b: { name: 'a 6th grader', sticker: 'student', fact: '40 kg', value: 40 },
    question: 'An elephant is as heavy as <span class="blank">?</span> students.',
    answer: 150, cols: 15, unitWord: 'students', final: 'An elephant is as heavy as 150 students!', math: '6,000 kg ÷ 40 kg = 150',
    fun: 'Fun fact: an elephant can eat up to 150 kg of food in one day!' },
  { type: 'yesno', viz: 'bars', adj: 'tall',
    a: { name: 'Atakule', img: PH + 'atakule.jpg', draw: 'atakule', fact: '125 m', value: 125 },
    b: { name: 'the Eiffel Tower', sticker: 'eiffel', draw: 'eiffel', fact: '330 m', value: 330 },
    question: 'Is Atakule as tall as the Eiffel Tower?', answer: 'no',
    final: "Atakule isn't as tall as the Eiffel Tower.", math: 'Atakule: 125 metres tall  ·  Eiffel Tower: 330 metres tall',
    fun: 'Fun fact: the Eiffel Tower grows about 15 cm in summer, because hot metal gets bigger!' },
  { type: 'count', viz: 'grid', adj: 'heavy',
    a: { name: 'an ostrich egg', img: PH + 'ostrichegg.jpg', sticker: 'ostrichegg', fact: '1.4 kg', value: 1440 },
    b: { name: 'a chicken egg', sticker: 'egg', fact: '60 g', value: 60 },
    question: 'An ostrich egg is as heavy as <span class="blank">?</span> chicken eggs.',
    answer: 24, cols: 6, unitWord: 'chicken eggs', final: 'An ostrich egg is as heavy as 24 chicken eggs!', math: '1,440 g ÷ 60 g = 24',
    fun: 'Fun fact: an ostrich egg is so strong that a person can stand on it!' },
  { type: 'count', viz: 'stack', adj: 'high',
    a: { name: 'Mount Everest', sticker: 'mountain', draw: 'mountain', fact: '8,849 m', value: 8849 },
    b: { name: 'the Eiffel Tower', sticker: 'eiffel', draw: 'eiffel', fact: '330 m', value: 330 },
    question: 'Mount Everest is as high as <span class="blank">?</span> Eiffel Towers.',
    answer: 27, unitWord: 'Eiffel Towers', final: 'Mount Everest is as high as 27 Eiffel Towers!', math: '8,849 m ÷ 330 m ≈ 27',
    fun: 'Fun fact: Mount Everest gets about 4 millimetres higher every year!' },
  { type: 'yesno', viz: 'people', adj: 'crowded',
    a: { name: 'Ankara', img: PH + 'ankara.jpg', fact: '≈ 6 million people', value: 6 },
    b: { name: 'Istanbul', img: PH + 'istanbul.jpg', fact: '≈ 16 million people', value: 16 },
    question: 'Is Ankara as crowded as Istanbul?', answer: 'no',
    final: "Ankara isn't as crowded as Istanbul.", math: 'Ankara: about 6 million people  ·  Istanbul: about 16 million people',
    fun: 'Fun fact: Istanbul is in two continents, Europe and Asia!' },
  { type: 'count', viz: 'stack', adj: 'tall',
    a: { name: 'Burj Khalifa', img: PH + 'burj.jpg', draw: 'burj', fact: '828 m', value: 828 },
    b: { name: 'Atakule', img: PH + 'atakule.jpg', draw: 'atakule', fact: '125 m', value: 125 },
    question: 'Burj Khalifa is as tall as <span class="blank">?</span> Atakules.',
    answer: 7, unitWord: 'Atakules', final: 'Burj Khalifa is (almost) as tall as 7 Atakules!', math: '828 m ÷ 125 m ≈ 6.6 → almost 7',
    fun: 'Fun fact: Burj Khalifa has 163 floors!' },
];

const SOUNDS = ['pop', 'coin', 'drumroll', 'tada', 'fanfare', 'ding', 'boing', 'whoosh', 'cheer', 'ooh', 'aww', 'tick', 'beeps', 'success', 'correct', 'm_upbeat'];

const meet = $('#meet'), viz = $('#viz'), qbar = $('#qbar'), question = $('#question');
const yesnoEl = $('#yesno'), stepsEl = $('#steps'), resultEl = $('#result');
const actionBtn = $('#actionBtn'), prevBtn = $('#prevBtn'), guessBtn = $('#guessBtn');
const pad = $('#pad'), padDisplay = $('#padDisplay');
let idx = 0, phase = '', guess = null, vote = null, busy = false;
const cap = s => s[0].toUpperCase() + s.slice(1);

function setCard(card, side) {
  const ph = card.querySelector('.ph');
  ph.className = 'ph'; ph.innerHTML = '';
  if (side.img) ph.append(el('img', { src: side.img, alt: side.name }));
  else { ph.classList.add('sticker'); ph.append(el('img', { src: ST + side.sticker + '.webp', alt: side.name })); }
  card.querySelector('.nm').textContent = cap(side.name);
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
  // the Eiffel Tower is tall and thin: show the whole tower, not a crop
  setCard($('#cardA'), r.a); setCard($('#cardB'), r.b);
  meet.classList.remove('hidden'); meet.style.opacity = 1;
  [...meet.children].forEach((c, k) => { c.classList.remove('pop-in'); void c.offsetWidth; c.classList.add('pop-in'); c.style.animationDelay = (k * 0.12) + 's'; });
  audio.play('whoosh', { volume: 0.5 });
  viz.classList.add('hidden'); viz.innerHTML = ''; viz.removeAttribute('style');
  resultEl.classList.add('hidden'); resultEl.innerHTML = '';
  qbar.classList.remove('hidden'); question.innerHTML = r.question;
  prevBtn.disabled = i === 0;
  actionBtn.textContent = '🥁 Reveal!'; actionBtn.className = 'btn big coral'; actionBtn.disabled = false;
  if (r.type === 'count') {
    phase = 'guess';
    yesnoEl.classList.add('hidden'); guessBtn.classList.remove('hidden');
    steps(['Guess', 'Reveal'], 0);
  } else {
    phase = 'ask';
    yesnoEl.classList.remove('hidden'); guessBtn.classList.add('hidden');
    yesnoEl.querySelectorAll('.btn').forEach(b => { b.style.opacity = 1; b.style.transform = ''; });
    steps(['Vote', 'Reveal'], 0);
  }
}

// ---------- number pad (optional class guess) ----------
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
guessBtn.onclick = () => { if (phase !== 'guess') return; padVal = ''; padDisplay.textContent = '0'; pad.classList.remove('hidden'); };
$('#padOk').onclick = () => {
  if (!padVal) { toast('Type a number first!'); return; }
  guess = +padVal;
  pad.classList.add('hidden');
  const r = ROUNDS[idx];
  question.innerHTML = r.question.replace('<span class="blank">?</span>', `<span class="blank">${guess}</span>`);
  audio.play('ding', { volume: 0.7 });
};

yesnoEl.querySelectorAll('.btn').forEach(b => b.onclick = () => {
  if (phase !== 'ask') return;
  vote = b.dataset.a;
  yesnoEl.querySelectorAll('.btn').forEach(x => { x.style.opacity = x === b ? 1 : 0.35; x.style.transform = x === b ? 'scale(1.06)' : ''; });
  audio.play('ding', { volume: 0.6 });
});

// ---------- drawing helpers ----------
function drawNode(side, h) {
  const k = side.draw || side.sticker;
  if (k === 'atakule') {
    return el('div', { class: 'unit atakule', style: { height: h + 'px', width: (h * 0.5) + 'px' } },
      el('img', { class: 'top', src: ST + 'atakule_top.webp', alt: '' }), el('div', { class: 'shaft' }));
  }
  return el('img', { src: ST + k + '.webp', alt: '', style: { height: h + 'px', display: 'block' } });
}
function counterEl(sub) {
  const c = el('div', { class: 'counter' }, '0');
  c.append(el('small', {}, sub));
  return c;
}
async function countUp(n, add, counter, total = 2600) {
  const dt = Math.max(14, Math.min(200, total / n));
  for (let i = 1; i <= n; i++) {
    add(i);
    counter.firstChild.textContent = i;
    if (n < 40 || i % Math.ceil(n / 40) === 0) audio.play('coin', { volume: 0.35, rate: 0.9 + Math.min(0.8, i * 0.02) });
    await sleep(dt);
  }
}

// tower that grows while the camera zooms out
async function vizStack(r) {
  viz.style.alignItems = 'stretch';
  const H = viz.clientHeight - 10;
  const U = 160;
  const total = r.answer * U;
  const left = el('div', { class: 'col', style: { justifyContent: 'center', width: '24vmin' } },
    el('div', { class: 'lab', style: { fontSize: '3.6vmin' } }, cap(r.a.name)),
    el('div', { class: 'lab', style: { fontSize: '5vmin', color: 'var(--yellow)' } }, r.a.fact));
  const win = el('div', { style: { position: 'relative', height: H + 'px', width: '58vmin', overflow: 'hidden', borderRadius: '2vmin', background: 'linear-gradient(#ffffff12, #ffffff04)', boxShadow: 'inset 0 0 0 .4vmin #ffffff22' } });
  const world = el('div', { style: { position: 'absolute', left: '50%', bottom: '0', width: '1px', height: '1px', transformOrigin: '0 100%', transition: 'transform .35s ease-out' } });
  // the subject, drawn at its real height
  const subj = drawNode(r.a, total);
  subj.style.position = 'absolute'; subj.style.bottom = '0'; subj.style.right = (U * 0.1) + 'px';
  const overlay = r.a.draw === 'mountain';
  if (overlay) { subj.style.right = 'auto'; subj.style.left = (-0.38 * total * 540 / 278) + 'px'; }
  const stack = el('div', { style: { position: 'absolute', bottom: 0, left: overlay ? (-U * 0.25) + 'px' : (U * 0.25) + 'px', width: (U * 0.5) + 'px', display: 'flex', flexDirection: 'column-reverse', alignItems: 'center', background: overlay ? 'rgba(255,210,63,.45)' : 'none', boxShadow: overlay ? '0 0 40px 20px rgba(255,210,63,.35)' : 'none', borderRadius: '20px' } });
  world.append(subj, stack);
  win.append(world);
  const counter = counterEl(r.unitWord);
  counter.style.cssText += 'position:relative;transform:none;right:auto;top:auto;';
  const right = el('div', { class: 'col', style: { justifyContent: 'center', width: '28vmin' } },
    drawNode(r.b, Math.min(120, H * 0.28)), el('div', { class: 'lab' }, cap(r.b.name) + ' = ' + r.b.fact), counter);
  viz.append(left, win, right);
  const fit = n => { const s = Math.min(H / (2.6 * U), H / ((Math.max(n, r.answer * 0.15) + 1.4) * U)); world.style.transform = `scale(${s})`; };
  fit(0);
  await sleep(900);
  let n = 0;
  await countUp(r.answer, () => { n++; const u = drawNode(r.b, U); u.style.flex = 'none'; u.style.animation = 'drop-in .35s cubic-bezier(.2,1.6,.4,1) both'; stack.append(u); fit(n); }, counter, r.answer > 20 ? 4200 : 2600);
  world.style.transform = `scale(${H / ((r.answer + 0.4) * U)})`;
}

async function vizRow(r) {
  viz.style.flexDirection = 'column'; viz.style.alignItems = 'center'; viz.style.justifyContent = 'center';
  const rowH = innerHeight * 0.2;
  const W = Math.min(viz.clientWidth * 0.8, (rowH / 0.72) * r.a.value / r.b.value);
  const whale = el('div', { style: { position: 'relative', width: W + 'px' } },
    el('img', { src: ST + r.a.sticker + '.webp', alt: '', style: { width: '100%', display: 'block', animation: 'pop-in .6s cubic-bezier(.2,1.4,.4,1) both' } }),
    el('div', { class: 'lab', style: { position: 'absolute', left: '50%', top: '-1vmin', transform: 'translate(-50%,-100%)' } }, cap(r.a.name) + ' · ' + r.a.fact));
  const row = el('div', { style: { marginTop: '2vh', position: 'relative', width: W + 'px', height: rowH + 'px' } });
  const counter = counterEl(r.unitWord);
  counter.style.right = '-4vmin';
  row.append(counter);
  viz.append(whale, row);
  await sleep(1000);
  const unitW = W * r.b.value / r.a.value;
  await countUp(r.answer, i => {
    row.append(el('img', { src: ST + r.b.sticker + '.webp', alt: '', style: { width: unitW + 'px', position: 'absolute', left: ((i - 1) * unitW) + 'px', bottom: 0, animation: 'drop-in .4s cubic-bezier(.2,1.6,.4,1) both' } }));
    audio.play('whoosh', { volume: 0.4 });
  }, counter, 1400);
}

async function vizGrid(r) {
  const H = viz.clientHeight - 40;
  viz.append(el('div', { class: 'col', style: { justifyContent: 'center' } },
    el('img', { class: 'big-subject', src: ST + r.a.sticker + '.webp', alt: '', style: { height: (H * 0.62) + 'px' } }),
    el('div', { class: 'lab', style: { fontSize: '3.6vmin' } }, cap(r.a.name) + ' · ' + r.a.fact)),
    el('div', { class: 'display', style: { fontSize: '10vmin', alignSelf: 'center', color: 'var(--yellow)' } }, '='));
  const cols = r.cols, rows = Math.ceil(r.answer / cols);
  const cell = Math.min((H - 50) / rows, (viz.clientWidth * 0.42) / cols);
  const grid = el('div', { class: 'grid', style: { gridTemplateColumns: `repeat(${cols}, ${cell}px)`, gridAutoRows: cell + 'px', height: (rows * cell + (rows - 1) * 3) + 'px' } });
  const counter = counterEl(r.unitWord);
  viz.append(el('div', { class: 'col', style: { justifyContent: 'center' } }, grid, el('div', { class: 'lab' }, cap(r.b.name) + ' = ' + r.b.fact), counter));
  await sleep(700);
  await countUp(r.answer, () => grid.append(el('img', { src: ST + r.b.sticker + '.webp', alt: '', style: { width: '100%', height: '100%', objectFit: 'contain' } })), counter, r.answer > 60 ? 3200 : 2400);
}

async function vizBars(r) {
  const H = viz.clientHeight - 70;
  const max = Math.max(r.a.value, r.b.value);
  for (const side of [r.a, r.b]) {
    const n = drawNode(side, H * side.value / max);
    n.style.animation = 'grow .9s cubic-bezier(.2,1.1,.3,1) both';
    n.style.transformOrigin = '50% 100%';
    viz.append(el('div', { class: 'col' }, n, el('div', { class: 'lab' }, cap(side.name) + ' · ' + side.fact)));
    audio.play('whoosh', { volume: 0.5 });
    await sleep(700);
  }
  await sleep(600);
}

async function vizPeople(r) {
  viz.style.alignItems = 'center';
  const box = el('div', { class: 'people' });
  viz.append(box);
  for (const side of [r.a, r.b]) {
    const row = el('div', { class: 'prow' }, el('div', { class: 'pl' }, side.name));
    box.append(row);
    for (let i = 0; i < side.value; i++) {
      row.append(el('img', { src: ST + 'student.webp', alt: '', style: { height: '8vmin', animation: 'drop-in .3s cubic-bezier(.2,1.6,.4,1) both' } }));
      audio.play('coin', { volume: 0.35, rate: 0.9 + i * 0.03 }); await sleep(110);
    }
    row.append(el('div', { class: 'pv' }, side.fact));
    await sleep(400);
  }
  box.append(el('div', { style: { color: 'var(--muted)', fontSize: '2.4vmin', textAlign: 'center' } }, '1 person = 1 million people'));
}

async function reveal() {
  const r = ROUNDS[idx];
  busy = true; actionBtn.disabled = true; guessBtn.classList.add('hidden');
  audio.duckMusic(0.2);
  audio.play('drumroll', { volume: 0.85 });
  meet.style.transition = 'opacity .4s'; meet.style.opacity = 0;
  qbar.classList.add('hidden'); yesnoEl.classList.add('hidden');
  await sleep(500);
  meet.classList.add('hidden');
  viz.className = 'viz tall'; viz.removeAttribute('style'); viz.innerHTML = '';
  await sleep(1200);
  await ({ stack: vizStack, row: vizRow, grid: vizGrid, bars: vizBars, people: vizPeople })[r.viz](r);
  audio.unduckMusic();
  showResult(r);
  busy = false; actionBtn.disabled = false;
}

function showResult(r) {
  resultEl.classList.remove('hidden'); resultEl.innerHTML = '';
  let verdict, good;
  if (r.type === 'count') {
    if (guess == null) { verdict = '🎉 Who was the closest?'; good = true; }
    else {
      const diff = Math.abs(guess - r.answer) / r.answer;
      good = diff <= 0.2;
      verdict = guess === r.answer ? `🎯 WOW! Exactly ${r.answer}!` : diff <= 0.2 ? `🔥 So close! You said ${guess}.` : diff <= 0.5 ? `👍 Not bad! You said ${guess}.` : `😲 Surprise! You said ${guess}.`;
    }
  } else {
    good = vote ? vote === r.answer : true;
    verdict = vote ? (good ? '✅ You were right!' : '❌ Oh no!') : null;
  }
  if (good) { audio.play('fanfare', { volume: 0.8 }); confetti({ count: 160 }); } else { audio.play('aww', { volume: 0.6 }); audio.play('tada', { volume: 0.5, delay: 0.4 }); }
  audio.play('cheer', { volume: 0.4, delay: 0.3 });
  if (verdict) resultEl.append(el('div', { class: 'verdict ' + (good ? '' : 'meh') }, verdict));
  resultEl.append(
    el('div', { class: 'final', html: highlightSentence(r.final, r.adj) }),
    el('div', { class: 'math' }, r.math),
    el('div', { class: 'fun' }, '💡 ' + r.fun));
  phase = 'done';
  steps(r.type === 'count' ? ['Guess', 'Reveal'] : ['Vote', 'Reveal'], 2);
  actionBtn.textContent = idx === ROUNDS.length - 1 ? '🏁 Finish' : 'Next ▶';
  actionBtn.className = 'btn big green';
}

async function action() {
  if (busy) return;
  if (phase === 'guess' || phase === 'ask') { stopTimer(); return reveal(); }
  if (phase === 'done') { if (idx < ROUNDS.length - 1) loadRound(idx + 1); else finish(); }
}
actionBtn.onclick = action;
prevBtn.onclick = () => { if (!busy && idx > 0) loadRound(idx - 1); };

function finish() {
  viz.innerHTML = ''; viz.classList.add('hidden'); meet.classList.add('hidden'); qbar.classList.add('hidden');
  resultEl.classList.remove('hidden'); resultEl.style.top = '30vh'; resultEl.innerHTML = '';
  resultEl.append(el('div', { class: 'final' }, '🎉 Great guessing!'),
    el('a', { class: 'btn big green', href: 'race.html', style: { marginTop: '3vmin' } }, 'Start the race 🏎️'));
  confetti({ count: 220 }); audio.play('fanfare');
  stepsEl.innerHTML = ''; actionBtn.classList.add('hidden'); guessBtn.classList.add('hidden');
}

// ---------- timer ----------
let timerInt = null;
const timerEl = $('#timer'), timerArc = $('#timerArc'), timerNum = $('#timerNum');
function stopTimer() { clearInterval(timerInt); timerInt = null; timerEl.classList.add('hidden'); audio.stopLoop('tick'); }
$('#timerBtn').onclick = () => {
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

topbar({ title: 'How Many Giraffes?' });
pressFx();
onKey({ ' ': action, Enter: action, ArrowRight: action, ArrowLeft: () => prevBtn.click() });
window.__guess = { loadRound: i => loadRound(i) };
startOverlay({ title: '🦒 How Many Giraffes?', sounds: SOUNDS }).then(() => {
  audio.music('m_upbeat', { volume: 0.22 });
  loadRound(0);
});
