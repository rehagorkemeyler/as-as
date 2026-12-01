import { audio } from '../audio.js';
import { $, el, sleep, shuffle, pick, topbar, onKey, confetti, highlightSentence, toast, pressFx } from '../ui.js';
import { World } from './world.js';
import { TEAMS, LEVELS, CARDS, DECKS, QUESTIONS, TAUNTS } from './data.js';

const SOUNDS = ['pop', 'correct', 'wrong', 'cheer', 'aww', 'dice', 'dice2', 'card_flip', 'shuffle', 'whoosh', 'woosh2', 'engine', 'kart_loop', 'skid',
  'nitro', 'freeze', 'thunder', 'zap', 'wind', 'teleport', 'poof', 'shield', 'powerup', 'boing', 'cartoon_fall', 'slip', 'kids_laugh', 'raspberry',
  'airhorn', 'beeps', 'fanfare', 'tada', 'tick', 'ding', 'yay', 'boo', 'ooh', 'success', 'm_race', 'm_final', 'm_victory'];
const SAVE_KEY = 'asas-race-v1';
const SETTINGS_KEY = 'asas-race-settings';

// ------------------------------------------------------------------ state
let world = null;
let S = null;
let history = [];
const teams = TEAMS.map(t => ({ ...t }));

function store(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* storage may be blocked */ } }
function load(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }

const settings = Object.assign({ tiles: 20, timer: 1, quality: 'high', names: teams.map(t => t.name) }, load(SETTINGS_KEY) || {});
const params = new URLSearchParams(location.search);

function newState() {
  return { tiles: settings.tiles, turn: 0, turnNo: 1, pos: [0, 0, 0, 0, 0], shield: [0, 0, 0, 0, 0].map(() => false), frozen: [0, 0, 0, 0, 0].map(() => false),
    snail: [0, 0, 0, 0, 0].map(() => false), final: false, finalLeft: [], used: { easy: [], medium: [], hard: [] }, over: false, phase: 'setup' };
}
const snap = () => JSON.parse(JSON.stringify(S));
const save = () => { try { if (S && !S.over) localStorage.setItem(SAVE_KEY, JSON.stringify(S)); else localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } };

// ------------------------------------------------------------------ helpers
const K = i => world.karts[i];
const name = i => teams[i].name;
const the = i => 'the ' + teams[i].name;
function waitClick(...els) { return new Promise(res => els.forEach((e, n) => e.addEventListener('click', () => res(n), { once: true }))); }
function ranks() {
  const order = [0, 1, 2, 3, 4].sort((a, b) => S.pos[b] - S.pos[a] || a - b);
  const r = [];
  order.forEach((t, k) => { r[t] = k > 0 && S.pos[t] === S.pos[order[k - 1]] ? r[order[k - 1]] : k; });
  return { order, r };
}
function deckFor(i) {
  const { r } = ranks();
  const allSame = S.pos.every(p => p === S.pos[0]);
  if (allSame) return 'middle';
  if (r[i] === 0) return 'front';
  if (r[i] <= 2) return 'middle';
  return 'back';
}

// ------------------------------------------------------------------ HUD
const board = $('#board');
function renderBoard() {
  const { order, r } = ranks();
  if (!board.children.length) {
    teams.forEach((t, i) => {
      const row = el('div', { class: 'row-team', style: { '--c': t.color, position: 'absolute', left: 0, right: 0 } },
        el('div', { class: 'rank' }, '1'),
        el('div', {}, el('div', { class: 'nm' }, t.name), el('div', { class: 'bar' }, el('i'))),
        el('div', { class: 'pos' }, el('div', { class: 'p' }), el('div', { class: 'st' })));
      row.style.setProperty('--c', t.color);
      board.append(row);
    });
  }
  const rowH = board.children[0].offsetHeight + 8;
  board.style.height = (rowH * 5) + 'px';
  order.forEach((t, k) => {
    const row = board.children[t];
    row.style.transform = `translateY(${k * rowH}px)`;
    row.querySelector('.rank').textContent = r[t] + 1;
    row.querySelector('.nm').textContent = teams[t].name;
    row.querySelector('.bar i').style.width = (100 * S.pos[t] / S.tiles) + '%';
    row.querySelector('.p').textContent = `${S.pos[t]}/${S.tiles}`;
    row.querySelector('.st').textContent = (S.shield[t] ? '🛡️' : '') + (S.frozen[t] ? '❄️' : '') + (S.snail[t] ? '🐌' : '');
    row.classList.toggle('active', t === S.turn && !S.over);
  });
  $('#roundChip').textContent = S.final ? `🏁 FINAL ROUND · ${S.finalLeft.length} turn${S.finalLeft.length === 1 ? '' : 's'} left` : `Turn ${S.turnNo}`;
}

function banner(i, text) {
  const b = $('#turnBanner');
  b.classList.remove('hidden', 'pop'); void b.offsetWidth; b.classList.add('pop');
  b.style.setProperty('--c', teams[i].color);
  b.querySelector('.dot').textContent = teams[i].emoji;
  b.querySelector('.txt').textContent = text;
}

// ------------------------------------------------------------------ turn flow
async function startTurn() {
  if (S.over) return;
  if (S.final && !S.finalLeft.length) return finishRace();
  const i = S.turn;
  S.phase = 'start';
  renderBoard();
  if (S.final && !S.finalLeft.includes(i)) return nextTurn();
  if (S.frozen[i]) {
    banner(i, `${name(i)} are frozen! ❄️`);
    world.follow(i);
    audio.play('freeze', { volume: 0.7 });
    world.say(i, 'Brrr! We are as cold as ice!', 3200, true);
    await sleep(3000);
    S.frozen[i] = false; world.setFrozen(i, false);
    audio.play('poof');
    world.say(i, 'Free again!', 1800);
    await sleep(1200);
    return endTurn();
  }
  banner(i, `${name(i)}: send a player to the board!`);
  world.follow(i);
  world.faceCam(K(i));
  world.play(K(i), 'Wave');
  world.say(i, pick(['Our turn!', 'Let’s go!', 'We can do it!']), 2200);
  audio.play('whoosh', { volume: 0.5 });
  history.push(snap()); if (history.length > 30) history.shift();
  showLevels(i);
}

function showLevels(i) {
  S.phase = 'choose';
  const bar = $('#actionBar');
  bar.innerHTML = '';
  bar.classList.remove('hidden');
  LEVELS.forEach((lv, n) => {
    const b = el('button', { class: 'level ' + lv.key, style: { animationDelay: (n * 0.08) + 's' } },
      el('div', { class: 'stars' }, '⭐'.repeat(lv.stars)), el('div', { class: 'lv' }, lv.label), el('div', { class: 'd' }, lv.desc + (lv.card ? ' 🎁' : '')));
    b.onclick = () => { if (S.phase !== 'choose') return; bar.classList.add('hidden'); audio.play('ding', { volume: 0.6 }); runTurn(i, lv); };
    bar.append(b);
  });
}

async function runTurn(i, lv) {
  S.phase = 'question';
  const ok = await askQuestion(i, lv);
  if (!ok) { return endTurn(); }
  let cards = lv.card ? 1 : 0;
  const steps = await rollDice(i, lv.bonus);
  cards += await driveTeam(i, steps);
  if (checkWin()) return;
  let guard = 0;
  while (cards > 0 && guard++ < 4) {
    cards--;
    cards += await luckCard(i);
    renderBoard();
    if (checkWin()) return;
  }
  endTurn();
}

async function endTurn() {
  if (S.over) return;
  world.lookAt(K(S.turn), null);
  if (S.final) S.finalLeft = S.finalLeft.filter(t => t !== S.turn);
  nextTurn();
}
async function nextTurn() {
  S.turn = (S.turn + 1) % 5;
  S.turnNo++;
  save();
  world.overview();
  renderBoard();
  await sleep(900);
  startTurn();
}

function checkWin() {
  const w = S.pos.findIndex(p => p >= S.tiles);
  if (w >= 0) { finishRace(); return true; }
  return false;
}

// ------------------------------------------------------------------ questions
function pickQuestion(level) {
  const list = QUESTIONS[level];
  let free = list.map((q, n) => n).filter(n => !S.used[level].includes(n));
  if (!free.length) { S.used[level] = []; free = list.map((q, n) => n); }
  const n = pick(free);
  S.used[level].push(n);
  return list[n];
}

function askQuestion(i, lv) {
  return new Promise(resolve => {
    const q = pickQuestion(lv.key);
    window.__lastQ = q;
    const modal = $('#qModal'), card = modal.querySelector('.qcard');
    card.style.setProperty('--c', teams[i].color);
    card.style.animation = 'none'; void card.offsetWidth; card.style.animation = '';
    modal.querySelector('.qteam').textContent = teams[i].emoji + ' ' + name(i);
    modal.querySelector('.qlevel').textContent = '⭐'.repeat(lv.stars);
    const qt = modal.querySelector('.qtext'), body = modal.querySelector('.qbody'), foot = modal.querySelector('.qfoot');
    body.className = 'qbody'; body.innerHTML = ''; foot.innerHTML = '';
    modal.classList.remove('hidden');
    audio.duckMusic(0.35);
    audio.play('woosh2', { volume: 0.6 });
    let done = false;

    // timer
    const timerBox = modal.querySelector('.qtimer'), arc = timerBox.querySelector('.fg'), num = timerBox.querySelector('span');
    let left = lv.time, iv = null;
    timerBox.classList.toggle('off', !settings.timer);
    timerBox.classList.remove('hurry');
    arc.style.transition = 'none'; arc.style.strokeDashoffset = 0; num.textContent = left;
    requestAnimationFrame(() => { arc.style.transition = ''; });
    const stopTimer = () => { clearInterval(iv); audio.stopLoop('tick'); };
    if (settings.timer) iv = setInterval(() => {
      left--; num.textContent = left; arc.style.strokeDashoffset = 276.5 * (1 - left / lv.time);
      if (left === 5) { timerBox.classList.add('hurry'); audio.loop('tick', 'tick', { volume: 0.55 }); }
      if (left <= 0) { stopTimer(); finish(false, "⏰ Time's up!"); }
    }, 1000);

    const finish = async (ok, msg, showRight) => {
      if (done) return; done = true; stopTimer();
      if (showRight) showRight();
      const fb = el('div', { class: 'qfb ' + (ok ? 'ok' : 'no') }, msg || (ok ? pick(['Correct! 🎉', 'Great! 🎉', 'Yes! Well done! 🎉']) : 'Oops! ❌'));
      foot.innerHTML = ''; foot.append(fb);
      if (ok) {
        audio.play('correct'); audio.play('cheer', { volume: 0.5, delay: 0.2 }); world.cheer = 1.2;
        world.faceCam(K(i)); world.play(K(i), pick(['Yes', 'ThumbsUp', 'Jump'])); world.face(K(i), null);
        world.say(i, pick(TAUNTS.happy), 2400);
        confetti({ y: 0.25, count: 110, colors: [teams[i].color, '#ffd23f', '#ffffff'] });
        await sleep(1500);
        close(true);
      } else {
        audio.play('wrong'); audio.play('aww', { volume: 0.6, delay: 0.25 });
        world.faceCam(K(i)); world.play(K(i), 'No'); world.face(K(i), 'Sad', 1, 3000);
        world.say(i, pick(TAUNTS.sad), 2400);
        const cont = el('button', { class: 'btn green' }, 'Continue ▶');
        const acc = el('button', { class: 'btn small ghost', style: { '--c': '#e9ecfb', '--t': '#4a4f72' }, title: 'Teacher: accept the answer' }, '✓ Count it as correct');
        foot.append(cont, acc);
        const n = await waitClick(cont, acc);
        if (n === 1) { audio.play('correct'); world.play(K(i), 'ThumbsUp'); world.face(K(i), null); close(true); }
        else close(false);
      }
    };
    const close = ok => { modal.classList.add('hidden'); audio.unduckMusic(); resolve(ok); };

    // ---- render by type
    if (q.type === 'mc') {
      qt.innerHTML = q.q.replace('___', '<span class="blank"></span>');
      const short = q.options.every(o => o.length <= 12);
      body.classList.add(short ? 'optsWords' : 'opts3');
      const btns = q.options.map((o, n) => {
        const b = el('button', { class: 'opt' }, short ? '' : el('span', { class: 'key' }, 'ABC'[n]), o);
        b.onclick = () => {
          if (done) return;
          const ok = n === q.answer;
          b.classList.add(ok ? 'right' : 'wrong');
          finish(ok, null, () => { if (!ok) btns[q.answer].classList.add('right'); btns.forEach((x, m) => { if (m !== n && m !== q.answer) x.classList.add('dim'); }); if (short && ok) qt.innerHTML = q.q.replace('___', `<u>${o}</u>`); });
        };
        return b;
      });
      body.append(...btns);
    } else if (q.type === 'tf') {
      qt.textContent = q.q;
      body.classList.add('tf');
      const t = el('button', { class: 'opt t' }, '✔ True'), f = el('button', { class: 'opt f' }, '✘ False');
      [t, f].forEach((b, n) => b.onclick = () => {
        if (done) return;
        const ok = (n === 0) === q.answer;
        b.classList.add(ok ? 'right' : 'wrong');
        finish(ok, null, () => { if (!ok) [t, f][q.answer ? 0 : 1].classList.add('right'); });
      });
      body.append(t, f);
    } else if (q.type === 'tiles') {
      qt.textContent = 'Put the words in the right order:';
      const slots = el('div', { class: 'slots-q' }), tiles = el('div', { class: 'tiles-q' });
      const placed = [];
      q.words.forEach(() => slots.append(el('div', { class: 's' })));
      const all = shuffle([...q.words, ...(q.extra || [])]);
      const tileEls = all.map(w => {
        const t = el('button', { class: 'tile' }, w);
        t.onclick = () => {
          if (done || t.classList.contains('used') || placed.length >= q.words.length) return;
          t.classList.add('used');
          const s = slots.children[placed.length];
          s.textContent = w; s.classList.add('f');
          placed.push({ w, t });
          audio.play('pop', { volume: 0.5, rate: 0.9 + placed.length * 0.06 });
          if (placed.length === q.words.length) {
            const ok = placed.map(p => p.w).join(' ') === q.words.join(' ');
            finish(ok, ok ? null : 'Oops! ❌', () => {
              if (!ok) foot.append(el('div', { class: 'fixnote', style: { width: '100%' } }, '✔ ' + q.words.join(' ')));
            });
          }
        };
        return t;
      });
      slots.onclick = e => { // tap a filled slot to take back the last word
        if (done || !placed.length) return;
        const last = placed.pop();
        last.t.classList.remove('used');
        const s = slots.children[placed.length]; s.textContent = ''; s.classList.remove('f');
      };
      tiles.append(...tileEls);
      body.append(slots, tiles);
    } else if (q.type === 'fix') {
      qt.textContent = 'Find the mistake! Tap the wrong word.';
      const line = el('div', { class: 'fixline' });
      const ws = q.words.map((w, n) => {
        const b = el('button', { class: 'w' }, w);
        b.onclick = () => {
          if (done) return;
          const ok = n === q.wrong;
          b.classList.add(ok ? 'right' : 'wrong');
          finish(ok, null, () => {
            ws[q.wrong].classList.add('right');
            const fixed = q.words.map((x, m) => m === q.wrong ? (q.fix.startsWith('(') ? '' : q.fix) : x).filter(Boolean).join(' ');
            body.append(el('div', { class: 'fixnote' }, `${q.words[q.wrong]} → ${q.fix}   ·   ${fixed}`));
          });
        };
        return b;
      });
      line.append(...ws);
      body.append(line);
    }
  });
}

// ------------------------------------------------------------------ dice
const FACE = { 1: [[0, 0], [0, 90]], 2: [[0, -90], [-90, 0]], 3: [[0, -180], [90, 0]] };
let dieSpin = 0;
function rollDice(i, bonus = 0, title = 'Tap the dice!') {
  return new Promise(resolve => {
    S.phase = 'dice';
    const ov = $('#dice'), die = $('#die'), res = $('#diceResult');
    ov.classList.remove('hidden');
    ov.querySelector('.dice-title').textContent = title;
    die.style.setProperty('--c', teams[i].color);
    res.innerHTML = bonus ? `<span class="plus">+${bonus} bonus</span>` : '';
    let rolled = false;
    const roll = async () => {
      if (rolled) return; rolled = true;
      ov.querySelector('.dice-title').textContent = '…';
      let v = 1 + Math.floor(Math.random() * 3);
      const snail = S.snail[i];
      if (snail) v = 1;
      audio.play('dice', { volume: 0.9 }); audio.play('dice2', { volume: 0.5, delay: 0.45 });
      dieSpin += 2;
      const [ax, ay] = pick(FACE[v]);
      die.style.transform = `rotateX(${-14 + ax + 360 * dieSpin}deg) rotateY(${18 + ay + 360 * (dieSpin + 1)}deg)`;
      await sleep(1450);
      audio.play('ding');
      const total = v + bonus;
      res.innerHTML = `${v}${bonus ? ` <span class="plus">+ ${bonus}</span>` : ''} = ${total} square${total > 1 ? 's' : ''}!`;
      ov.querySelector('.dice-title').textContent = snail ? '🐌 Snail! Only 1…' : teams[i].emoji + ' ' + name(i);
      if (snail) { S.snail[i] = false; world.setSnail(i, false); audio.play('boing'); }
      await sleep(snail ? 1900 : 1300);
      ov.classList.add('hidden');
      resolve(total);
    };
    die.onclick = roll;
    ov.onclick = e => { if (e.target === ov) roll(); };
    rollDice.current = roll;
  });
}

// ------------------------------------------------------------------ driving
async function driveTeam(i, steps, { boost = false } = {}) {
  S.phase = 'drive';
  world.follow(i);
  world.lookAt(K(i), null);
  audio.play('engine', { volume: 0.55 });
  audio.loop('kart', 'kart_loop', { volume: 0.32 });
  if (boost) { world.boostFx(i); audio.play('nitro', { volume: 0.8 }); }
  let items = 0;
  let lastLaugh = 0;
  await world.drive(i, S.pos[i] + steps, {
    speed: boost ? 1.5 : 1,
    onPass: j => {
      world.lookAt(K(i), j);
      world.play(K(i), pick(['Wave', 'ThumbsUp']));
      world.say(i, pick(TAUNTS.overtake), 2200);
      world.face(K(j), 'Surprised', 1, 1600);
      setTimeout(() => world.say(j, pick(TAUNTS.overtaken), 1800), 350);
      if (performance.now() - lastLaugh > 1200) { audio.play(pick(['kids_laugh', 'raspberry']), { volume: 0.6 }); lastLaugh = performance.now(); }
      audio.play('whoosh', { volume: 0.6 });
      world.cheer = 0.8;
      setTimeout(() => world.lookAt(K(i), null), 1300);
    },
    onItem: () => { items++; audio.play('powerup', { volume: 0.8 }); world.say(i, '🎁 Luck card!', 1600); },
  });
  audio.stopLoop('kart', 0.3);
  audio.play('skid', { volume: 0.35 });
  S.pos[i] = K(i).tile;
  renderBoard();
  await sleep(500);
  return items;
}

// ------------------------------------------------------------------ luck cards
function blocked(j) {
  if (!S.shield[j]) return false;
  S.shield[j] = false; world.setShield(j, false);
  audio.play('zap'); audio.play('boing', { delay: 0.15 });
  world.say(j, 'Ha! Our shield is as strong as a wall!', 3200, true);
  world.play(K(j), 'ThumbsUp');
  renderBoard();
  return true;
}

async function sayIt(team, sentence, adj) {
  S.phase = 'say';
  const b = $('#sayBanner');
  b.style.setProperty('--c', teams[team].color);
  b.querySelector('.who').textContent = `${teams[team].emoji} ${name(team)}, say it out loud:`;
  b.querySelector('.line').innerHTML = highlightSentence(sentence, adj);
  b.classList.remove('hidden');
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  await waitClick($('#sayOk'));
  audio.play('yay', { volume: 0.6 });
  b.classList.add('hidden');
}

function adjOf(sentence) { const m = sentence.match(/as (\w+) as/); return m ? m[1] : null; }

// returns number of extra cards earned (from item boxes during card moves)
async function luckCard(i, force) {
  S.phase = 'card';
  const deck = deckFor(i);
  let key = force || pick(DECKS[deck]);
  const ahead = [0, 1, 2, 3, 4].filter(j => j !== i && S.pos[j] > S.pos[i]);
  if ((key === 'twin' || key === 'swap') && !ahead.length) key = 'rocket';
  const c = CARDS[key];
  const rocketN = deck === 'front' ? 2 : deck === 'middle' ? 3 : 4;

  // --- show the card
  const modal = $('#cardModal'), card = $('#card3d'), acts = $('#cardActions');
  card.classList.remove('flip');
  card.style.setProperty('--cc', c.color);
  card.querySelector('.c-icon').textContent = c.icon;
  card.querySelector('.c-name').textContent = c.name;
  card.querySelector('.c-text').textContent = c.text.replace('{N}', rocketN);
  const sayEl = card.querySelector('.c-say');
  const sayWho = c.sayBy === 'target' ? 'The other team says:' : 'You say:';
  const preview = c.say.replace('{T}', '…').replace('{ME}', teams[i].name);
  sayEl.innerHTML = `<small>${sayWho}</small>${highlightSentence(preview, adjOf(preview))}`;
  acts.innerHTML = '';
  modal.classList.remove('hidden');
  audio.play('shuffle', { volume: 0.7 });
  await sleep(700);
  card.classList.add('flip');
  audio.play('card_flip', { volume: 0.9 });
  audio.play(c.good ? 'tada' : 'boing', { volume: 0.6, delay: 0.4 });
  await sleep(900);

  // --- choose a target if needed
  let target = null;
  if (c.target) {
    const valid = c.target === 'ahead' ? ahead : [0, 1, 2, 3, 4].filter(j => j !== i);
    acts.append(el('div', { class: 'pick-title' }, c.target === 'ahead' ? 'Choose a team in front of you:' : 'Choose a team:'));
    const btns = valid.map(j => el('button', { class: 'tbtn', style: { '--c': teams[j].color } }, `${teams[j].emoji} ${teams[j].short}`, S.shield[j] ? el('span', { class: 'shield' }, '🛡️') : null));
    acts.append(...btns);
    world.overview();
    const n = await waitClick(...btns);
    target = valid[n];
    audio.play('ding');
  } else {
    const go = el('button', { class: 'btn big green' }, 'Use it! ▶');
    acts.append(go);
    await waitClick(go);
  }
  modal.classList.add('hidden');

  // --- play the effect
  let extra = 0;
  let sentence = c.say.replace('{T}', target != null ? teams[target].name : '').replace('{ME}', teams[i].name);
  let speaker = c.sayBy === 'target' && target != null ? target : i;
  const ki = K(i);
  switch (key) {
    case 'rocket': {
      world.play(ki, 'Jump');
      world.say(i, 'ROCKET!', 1800, true);
      extra += await driveTeam(i, rocketN, { boost: true });
      break;
    }
    case 'shield': {
      world.follow(i);
      S.shield[i] = true; world.setShield(i, true);
      audio.play('shield', { volume: 0.9 }); audio.play('powerup', { volume: 0.5 });
      world.play(ki, 'ThumbsUp');
      await sleep(1500);
      break;
    }
    case 'twin': {
      world.duo(i, target);
      world.lookAt(ki, target);
      world.play(ki, 'Wave');
      world.say(i, 'Here we come!', 1800);
      await sleep(900);
      audio.play('teleport', { volume: 0.9 });
      await world.teleport(i, S.pos[target]);
      S.pos[i] = S.pos[target];
      world.lookAt(ki, null);
      world.play(ki, 'Dance', { once: false });
      setTimeout(() => world.play(ki, 'Idle', { once: false }), 2400);
      world.face(K(target), 'Angry', 1, 2500);
      world.say(target, 'Hey! Not fair!', 2000);
      await sleep(1200);
      break;
    }
    case 'push': case 'freeze': case 'snail': {
      world.duo(i, target);
      world.lookAt(ki, target);
      world.play(ki, key === 'push' ? 'Punch' : 'ThumbsUp');
      world.say(i, key === 'push' ? "You aren't as fast as us!" : pick(TAUNTS.attack), 2400, true);
      await sleep(700);
      audio.play('whoosh', { volume: 0.8 });
      await world.projectile(i, target, key === 'push' ? 0xff5d73 : key === 'freeze' ? 0x7fd6ff : 0xb5e655);
      world.lookAt(ki, null);
      if (blocked(target)) { sentence = 'Our shield is as strong as a wall!'; speaker = target; await sleep(1600); break; }
      const kt = K(target);
      if (key === 'push') {
        audio.play('cartoon_fall', { volume: 0.8 }); audio.play('skid', { volume: 0.6 });
        await world.spinBack(target, S.pos[target] - 3);
        S.pos[target] = kt.tile;
        audio.play(pick(['kids_laugh', 'boo']), { volume: 0.55 });
      } else if (key === 'freeze') {
        audio.play('freeze', { volume: 0.9 });
        S.frozen[target] = true; world.setFrozen(target, true);
        world.face(kt, 'Surprised', 1, 0);
        await sleep(1300);
      } else {
        audio.play('slip', { volume: 0.7 }); audio.play('boing', { volume: 0.5, delay: 0.3 });
        S.snail[target] = true; world.setSnail(target, true);
        world.face(kt, 'Sad', 1, 2500); world.play(kt, 'No');
        await sleep(1300);
      }
      world.play(ki, 'Dance', { once: false });
      setTimeout(() => world.play(ki, 'Idle', { once: false }), 2200);
      break;
    }
    case 'swap': {
      world.duo(i, target);
      world.lookAt(ki, target);
      world.play(ki, 'Wave');
      await sleep(600);
      if (blocked(target)) { sentence = 'Our shield is as strong as a wall!'; speaker = target; await sleep(1600); break; }
      audio.play('teleport', { volume: 0.9 }); audio.play('poof', { volume: 0.7, delay: 0.2 });
      const a = S.pos[i], b = S.pos[target];
      await Promise.all([world.teleport(i, b), world.teleport(target, a)]);
      S.pos[i] = b; S.pos[target] = a;
      world.lookAt(ki, null);
      world.face(K(target), 'Angry', 1, 2500); world.play(K(target), 'No');
      world.say(target, 'Nooo!', 1800);
      world.play(ki, 'Dance', { once: false }); setTimeout(() => world.play(ki, 'Idle', { once: false }), 2200);
      await sleep(1200);
      break;
    }
    case 'lightning': {
      world.overview();
      world.play(ki, 'ThumbsUp');
      world.say(i, 'Nobody is as fast as us!', 2600, true);
      await sleep(900);
      const others = [0, 1, 2, 3, 4].filter(j => j !== i);
      const hit = others.filter(j => !blocked(j));
      $('#flash').classList.add('on'); setTimeout(() => $('#flash').classList.remove('on'), 60);
      audio.play('thunder', { volume: 1 }); audio.play('zap', { volume: 0.8 });
      await world.lightning(hit);
      await Promise.all(hit.map(j => world.spinBack(j, S.pos[j] - 2).then(() => { S.pos[j] = K(j).tile; })));
      audio.play('ooh', { volume: 0.5 });
      await sleep(600);
      break;
    }
    case 'tornado': {
      world.overview();
      audio.play('wind', { volume: 1 }); audio.play('thunder', { volume: 0.5, delay: 0.8 });
      world.karts.forEach(k => world.face(k, 'Surprised', 1, 4000));
      const perm = shuffle(S.pos.slice());
      await world.tornado(perm);
      S.pos = perm;
      audio.play('thud');
      await sleep(500);
      break;
    }
    case 'oil': {
      world.follow(i);
      if (S.shield[i]) { blocked(i); sentence = 'Our shield is as strong as a wall!'; await sleep(1600); break; }
      audio.play('slip', { volume: 0.8 });
      await world.spinBack(i, S.pos[i] - 2);
      S.pos[i] = ki.tile;
      world.say(i, 'Oops!', 1800);
      break;
    }
    case 'double': {
      world.play(ki, 'Jump');
      const steps = await rollDice(i, 0, 'Lucky dice! Tap again!');
      extra += await driveTeam(i, steps);
      break;
    }
  }
  renderBoard();
  save();
  if (sentence) await sayIt(speaker, sentence, adjOf(sentence));
  world.overview();
  return extra;
}

// ------------------------------------------------------------------ finish
async function finishRace() {
  if (S.over) return;
  S.over = true; S.phase = 'over';
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
  ['#actionBar', '#qModal', '#dice', '#cardModal', '#sayBanner'].forEach(s => $(s).classList.add('hidden'));
  const { order, r } = ranks();
  const win = order[0];
  renderBoard();
  audio.stopLoop('kart');
  audio.play('airhorn'); audio.play('fanfare', { delay: 0.3 }); audio.play('cheer', { volume: 0.8, delay: 0.2 });
  audio.music('m_victory', { volume: 0.4 });
  world.cheer = 3;
  world.orbit(win);
  world.karts.forEach((k, j) => {
    if (r[j] === 0) { world.faceCam(k); world.play(k, 'Dance', { once: false }); world.face(k, null); }
    else { world.play(k, j % 2 ? 'Wave' : 'No'); world.face(k, 'Sad', 1, 6000); }
  });
  banner(win, `${name(win)} win! 🏆`);
  world.say(win, 'We are as fast as lightning!', 6000, true);
  for (let n = 0; n < 5; n++) setTimeout(() => confetti({ x: 0.2 + Math.random() * 0.6, y: 0.3, count: 140 }), n * 500);
  await sleep(3200);
  const p = $('#podium');
  p.querySelector('.p-title').textContent = `🏆 ${name(win)} win!`;
  p.querySelector('.p-line').innerHTML = highlightSentence(`The ${name(win)} are as fast as lightning!`, 'fast');
  const steps = $('#steps3'); steps.innerHTML = '';
  const heights = { 0: '30vmin', 1: '21vmin', 2: '14vmin' };
  [order[1], order[0], order[2]].forEach((t, n) => {
    if (t == null) return;
    steps.append(el('div', { class: 'step', style: { '--c': teams[t].color, animationDelay: (n * 0.2) + 's' } },
      el('div', { class: 'who' }, `${teams[t].emoji} ${name(t)}`, el('div', { style: { fontSize: '2.2vmin', opacity: 0.8 } }, `${S.pos[t]} squares`)),
      el('div', { class: 'blk', style: { height: heights[r[t]] || '10vmin' } }, String(r[t] + 1))));
  });
  const rest = $('#pRest'); rest.innerHTML = '';
  order.slice(3).forEach(t => rest.append(el('span', { style: { borderLeft: `1vmin solid ${teams[t].color}` } }, `${r[t] + 1}. ${name(t)} · ${S.pos[t]}`)));
  p.classList.remove('hidden');
  $('#turnBanner').classList.add('hidden');
}

// ------------------------------------------------------------------ teacher panel
const tp = $('#teacher');
function renderTeacher() {
  const box = $('#tTeams'); box.innerHTML = '';
  teams.forEach((t, i) => {
    const row = el('div', { class: 't-team', style: { '--c': t.color } }, el('div', {}, `${t.emoji} ${t.short} · ${S.pos[i]}`));
    const minus = el('button', {}, '−'), plus = el('button', {}, '+');
    const sh = el('button', { class: S.shield[i] ? 'on' : '' }, '🛡️'), fr = el('button', { class: S.frozen[i] ? 'on' : '' }, '❄️');
    minus.onclick = () => moveBy(i, -1); plus.onclick = () => moveBy(i, 1);
    sh.onclick = () => { S.shield[i] = !S.shield[i]; world.setShield(i, S.shield[i]); renderBoard(); renderTeacher(); save(); };
    fr.onclick = () => { S.frozen[i] = !S.frozen[i]; world.setFrozen(i, S.frozen[i]); renderBoard(); renderTeacher(); save(); };
    row.append(minus, plus, sh, fr);
    box.append(row);
  });
}
function moveBy(i, d) {
  const to = Math.max(0, Math.min(S.tiles, S.pos[i] + d));
  S.pos[i] = to; world.karts[i].tile = to; world.karts[i].root.position.z = world.tileZ(to);
  renderBoard(); renderTeacher(); save();
}
function openTeacher() { if (!S || S.phase === 'setup') return; renderTeacher(); tp.classList.toggle('hidden'); }
$('#tClose').onclick = () => tp.classList.add('hidden');
const onlyWhenChoosing = f => () => { if (S.phase !== 'choose') { toast('Wait until the team chooses a level.'); return; } f(); };
$('#tSkip').onclick = onlyWhenChoosing(() => { $('#actionBar').classList.add('hidden'); tp.classList.add('hidden'); endTurn(); });
$('#tUndo').onclick = onlyWhenChoosing(() => {
  if (history.length < 2) { toast('Nothing to undo yet.'); return; }
  history.pop();
  const prev = history.pop();
  S = prev;
  world.placeAll(S.pos);
  S.pos.forEach((p, i) => { world.setShield(i, S.shield[i]); world.setFrozen(i, S.frozen[i]); world.setSnail(i, S.snail[i]); });
  $('#actionBar').classList.add('hidden'); tp.classList.add('hidden');
  toast('Last turn undone ↶');
  renderBoard(); startTurn();
});
$('#tFinal').onclick = () => {
  if (S.over || S.final) return;
  S.final = true; S.finalLeft = [0, 1, 2, 3, 4];
  audio.play('airhorn'); audio.music('m_final', { volume: 0.32 });
  toast('🏁 FINAL ROUND: one more turn for every team!', 3500);
  tp.classList.add('hidden'); renderBoard(); save();
};
$('#tEnd').onclick = () => { tp.classList.add('hidden'); finishRace(); };
$('#pAgain').onclick = () => { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } location.href = 'race.html'; };
let newArmed = false;
$('#tNew').onclick = () => {
  if (!newArmed) { newArmed = true; $('#tNew').textContent = '🔄 Tap again to confirm'; setTimeout(() => { newArmed = false; $('#tNew').textContent = '🔄 New race'; }, 3000); return; }
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
  location.href = 'race.html';
};

// ------------------------------------------------------------------ setup & boot
function setupScreen() {
  const box = $('#teamsEdit'); box.innerHTML = '';
  teams.forEach((t, i) => {
    t.name = settings.names[i] || t.name;
    const inp = el('input', { value: t.name, maxlength: 18, 'aria-label': `Team ${i + 1} name` });
    inp.oninput = () => { t.name = inp.value.trim() || TEAMS[i].name; };
    box.append(el('div', { class: 'te', style: { '--c': t.color } }, el('div', { class: 'num' }, t.emoji), inp));
  });
  $('#optTiles').value = String(settings.tiles);
  $('#optTimer').value = String(settings.timer);
  $('#optQuality').value = settings.quality;
  const saved = load(SAVE_KEY);
  if (saved && !saved.over && saved.tiles === settings.tiles) $('#continueBtn').style.display = '';
}

async function begin(resume) {
  settings.names = teams.map(t => t.name);
  settings.tiles = +$('#optTiles').value;
  settings.timer = +$('#optTimer').value;
  const q = $('#optQuality').value;
  const needReload = settings.tiles !== world.tiles;
  if (q !== settings.quality) { settings.quality = q; world.setQuality(q); }
  store(SETTINGS_KEY, settings);
  if (needReload) { store('asas-autostart', 1); location.reload(); return; }
  audio.ensure();
  $('#setup').classList.add('hidden');
  world.teams.forEach((t, i) => { t.name = teams[i].name; });
  if (resume) {
    S = load(SAVE_KEY);
    world.startArch.visible = false;
    world.placeAll(S.pos);
    S.pos.forEach((p, i) => { world.setShield(i, S.shield[i]); world.setFrozen(i, S.frozen[i]); world.setSnail(i, S.snail[i]); });
    $('#board').classList.remove('hidden'); $('#roundChip').classList.remove('hidden');
    renderBoard();
    audio.music(S.final ? 'm_final' : 'm_race', { volume: 0.3 });
    startTurn();
    return;
  }
  S = newState();
  history = [];
  world.resetKarts();
  $('#board').classList.remove('hidden'); $('#roundChip').classList.remove('hidden');
  renderBoard();
  // intro fly-over + start lights
  S.phase = 'intro';
  world.intro();
  audio.music('m_race2', { volume: 0.28 });
  world.karts.forEach((k, j) => setTimeout(() => { world.play(k, 'Wave'); world.say(j, pick(['Ready!', 'Let’s race!', 'Go go go!', 'We are as fast as rockets!', 'Yes!']), 2000); }, 4200 + j * 250));
  await sleep(6400);
  audio.stopMusic(0.6);
  audio.play('engine', { volume: 0.6 });
  for (let n = 1; n <= 3; n++) { world.startLight(n === 3 ? 2.5 : n); audio.play('ding', { volume: 0.7, rate: 0.8 }); await sleep(850); }
  world.startLight(3);
  audio.play('airhorn', { volume: 0.9 });
  audio.play('cheer', { volume: 0.6 });
  world.cheer = 2;
  banner(0, 'GO! 🏁');
  setTimeout(() => world.liftStartArch(), 900);
  audio.music('m_race', { volume: 0.3 });
  await sleep(1200);
  startTurn();
}

async function boot() {
  topbar({ title: 'While-stage · Kart Race', extra: [el('button', { class: 'icon-btn', title: 'Teacher panel (T)', onclick: openTeacher }, '⚙')] });
  pressFx();
  setupScreen();
  const startBtn = $('#startBtn');
  startBtn.disabled = true; startBtn.textContent = 'Loading…';
  world = new World($('#stage'), teams.map(t => ({ ...t })), { tiles: settings.tiles, quality: settings.quality });
  window.__world = world; // handy for debugging
  window.__game = { luckCard, state: () => S, finishRace };
  let p1 = 0, p2 = 0;
  const fill = () => { $('#loadFill').style.width = Math.round((p1 * 0.4 + p2 * 0.6) * 100) + '%'; };
  await Promise.all([
    world.load(p => { p1 = p; fill(); }),
    audio.preload(SOUNDS, p => { p2 = p; fill(); }),
  ]);
  world.init();
  world.bindBubbles($('#bubbles'));
  world.cam.mode = 'orbit'; world.cam.team = 2;
  startBtn.disabled = false; startBtn.textContent = 'Start the race ▶';
  startBtn.onclick = () => begin(false);
  $('#continueBtn').onclick = () => begin(true);
  if (load('asas-autostart')) { try { localStorage.removeItem('asas-autostart'); } catch (e) { /* ignore */ } }
}

onKey({
  ' ': () => {
    if (!S) return;
    if (!$('#dice').classList.contains('hidden') && rollDice.current) rollDice.current();
    else if (!$('#sayBanner').classList.contains('hidden')) $('#sayOk').click();
  },
  t: openTeacher,
  T: openTeacher,
});

boot().catch(err => {
  console.error(err);
  const s = $('#startBtn'); s.textContent = 'Error: ' + err.message;
});
