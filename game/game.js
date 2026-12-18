// game.js — Lantern Tide state machine: deal, play, Keeper turn, lane resolution.

import { LANES, buildDeck, makeCard, makeSpecial, mulberry32, scoreLane, SPECIALS } from './cards.js';
import { keeperChoosePlay, keeperIntent } from './ai.js';
import { cardElement, floater, heartsFor, sparkBurst, tidePips } from './render.js';
import { sfx, unlockAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MAX_ROUNDS = 7, START_LIFE = 20, LANE_CAP = 3;

let S = null;
let selected = -1;
let busy = false;
let lastPlayedId = -1;

function newDuel(seed = (Date.now() % 100000) + 7) {
  const deck = buildDeck(mulberry32(seed));
  S = {
    deck, round: 1, score: 0, lanesWon: 0, combos: 0, damageDealt: 0,
    playerLife: START_LIFE, keeperLife: START_LIFE,
    playerHand: [], keeperHand: [],
    playerLanes: [[], [], []], keeperLanes: [[], [], []],
    weakenPlayer: [0, 0, 0], weakenKeeper: [0, 0, 0],
    tide: 3, maxTide: 3, keeperTide: 3, log: [], over: false,
  };
  draw(S.playerHand, 5); draw(S.keeperHand, 5);
  log('The Keeper lights three lanes. Your move, Bearer.');
  selected = -1; busy = false;
  render();
}
function draw(hand, n) { for (let i = 0; i < n && S.deck.length && hand.length < 7; i++) hand.push(S.deck.pop()); }
function log(line) { S.log.unshift(line); S.log = S.log.slice(0, 6); }

function totals(lane) {
  const p = scoreLane(S.playerLanes[lane], LANES[lane].id, S.keeperLanes[lane]);
  const k = scoreLane(S.keeperLanes[lane], LANES[lane].id, S.playerLanes[lane]);
  return {
    player: Math.max(0, p.total - S.weakenPlayer[lane]), playerTags: p.tags,
    keeper: Math.max(0, k.total - S.weakenKeeper[lane]), keeperTags: k.tags,
  };
}

function applySpecial(card, lane, who) {
  const mine = who === 'player';
  if (card.kind === 'surge') {
    if (mine) { S.tide += 2; draw(S.playerHand, 1); } else { S.keeperTide += 2; draw(S.keeperHand, 1); }
    log(`${mine ? 'You ride' : 'Keeper rides'} a Second Wind: +2 Tide, draw 1.`);
  } else if (card.kind === 'gust') {
    if (mine) S.weakenKeeper[lane] += 4; else S.weakenPlayer[lane] += 4;
    log(`Lantern Gust dims the ${LANES[lane].name} lane by 4!`);
  } else if (card.kind === 'mend') {
    if (mine) S.playerLife = Math.min(START_LIFE, S.playerLife + 3);
    else S.keeperLife = Math.min(START_LIFE, S.keeperLife + 3);
    log(`${mine ? 'You sip' : 'Keeper sips'} Warm Broth: +3 life.`);
    if (mine) sfx.heal();
  } else if (card.kind === 'mirror') {
    log(`Mirror Lantern copies the foe's ${LANES[lane].name} strength.`);
  }
}

function playCard(who, handIndex, lane) {
  const hand = who === 'player' ? S.playerHand : S.keeperHand;
  const lanes = who === 'player' ? S.playerLanes : S.keeperLanes;
  const card = hand[handIndex];
  if (!card || lanes[lane].length >= LANE_CAP) return false;
  if (who === 'player') { if (card.cost > S.tide) return false; S.tide -= card.cost; }
  else { if (card.cost > S.keeperTide) return false; S.keeperTide -= card.cost; }
  hand.splice(handIndex, 1);
  lanes[lane].push(card);
  lastPlayedId = card.id;
  applySpecial(card, lane, who);
  const t = totals(lane);
  const tags = who === 'player' ? t.playerTags : t.keeperTags;
  if (tags.length > 1) { if (who === 'player') { S.combos++; sfx.combo(); } log(`✦ COMBO ${tags.join(' · ')} in ${LANES[lane].name}!`); }
  else log(`${who === 'player' ? 'You play' : 'Keeper plays'} ${card.name} (${card.power}) → ${LANES[lane].glyph} ${LANES[lane].name}.`);
  return true;
}

async function endTurn() {
  if (busy || S.over) return;
  busy = true; selected = -1; render();
  banner("KEEPER'S TURN");
  await sleep(650);
  for (let guard = 0; guard < 6; guard++) {
    const move = keeperChoosePlay(S);
    if (!move) break;
    const idx = S.keeperHand.indexOf(move.card);
    if (idx < 0 || !playCard('keeper', idx, move.lane)) break;
    sfx.foePlay(); render();
    await sleep(720);
  }
  await resolveRound();
}

async function resolveRound() {
  banner('LANES CLASH!');
  await sleep(700);
  let dealt = 0, taken = 0;
  for (let lane = 0; lane < 3; lane++) {
    const t = totals(lane);
    const laneEl = document.querySelectorAll('.lane')[lane];
    if (t.player > t.keeper) {
      const dmg = Math.min(8, t.player - t.keeper); // margin capped: no one-lane blowouts
      dealt += dmg; S.lanesWon++;
      laneEl.classList.add('won-player');
      floater($('fx-layer'), 150 + lane * 300, 250, `−${dmg} ♥ KEEPER`, '#ffd23e');
      log(`${LANES[lane].glyph} ${LANES[lane].name} is yours ${t.player}–${t.keeper}: Keeper −${dmg} life.`);
    } else if (t.keeper > t.player) {
      const dmg = Math.min(8, t.keeper - t.player);
      taken += dmg;
      laneEl.classList.add('won-keeper');
      floater($('fx-layer'), 150 + lane * 300, 250, `−${dmg} ♥ YOU`, '#ff8fa0');
      log(`${LANES[lane].glyph} ${LANES[lane].name} falls ${t.player}–${t.keeper}: you −${dmg} life.`);
    } else if (t.player > 0) {
      log(`${LANES[lane].glyph} ${LANES[lane].name} ties ${t.player}–${t.keeper}. No damage.`);
    }
    await sleep(620);
  }
  S.keeperLife -= dealt; S.playerLife -= taken;
  S.damageDealt += dealt; S.score += dealt * 10 + (dealt > taken ? 25 : 0);
  if (dealt) sfx.combo();
  if (taken) { sfx.hurt(); $('stage').classList.add('shake'); setTimeout(() => $('stage').classList.remove('shake'), 500); }
  render();
  await sleep(650);
  if (S.keeperLife <= 0 || S.playerLife <= 0 || S.round >= MAX_ROUNDS) return finishDuel();
  S.round++;
  S.maxTide = Math.min(7, 2 + S.round);
  S.tide = S.maxTide; S.keeperTide = S.maxTide;
  S.playerLanes = [[], [], []]; S.keeperLanes = [[], [], []];
  S.weakenPlayer = [0, 0, 0]; S.weakenKeeper = [0, 0, 0];
  draw(S.playerHand, 5 - S.playerHand.length + 1);
  draw(S.keeperHand, 5 - S.keeperHand.length + 1);
  log(`— Round ${S.round}: Tide rises to ${S.maxTide}. Fresh lanterns! —`);
  banner(`ROUND ${S.round}`);
  busy = false; render();
}

function finishDuel() {
  S.over = true; busy = false;
  const won = S.keeperLife <= 0 || (S.playerLife > 0 &&
    (S.playerLife > S.keeperLife || (S.playerLife === S.keeperLife && S.score > 0)));
  $('end-screen').classList.remove('hidden');
  $('end-screen').classList.toggle('defeat', !won);
  $('end-emoji').textContent = won ? '🏮✨🏮' : '🌑';
  $('end-title').textContent = won ? 'VICTORY!' : 'THE LANTERNS DIM…';
  $('end-text').innerHTML = won
    ? `The Keeper bows and snuffs his own lantern. <b>Your light holds the river tonight</b> — ${Math.max(0, S.playerLife)} life to spare.`
    : `The Keeper gathers your light into his sleeve. <b>“Come back when your combos burn brighter.”</b>`;
  $('end-stats').innerHTML =
    `<div class="stat-chip">SCORE<b>${S.score}</b></div>` +
    `<div class="stat-chip">DAMAGE DEALT<b>${S.damageDealt}</b></div>` +
    `<div class="stat-chip">LANES WON<b>${S.lanesWon}</b></div>` +
    `<div class="stat-chip">COMBOS<b>${S.combos}</b></div>`;
  if (won) { sfx.win(); sparkBurst($('fx-layer'), 640, 300, 34); banner('🏮 VICTORY 🏮'); }
  else sfx.lose();
  render();
}

let bannerTimer = null;
function banner(text) {
  const el = $('banner');
  el.textContent = text;
  el.classList.remove('hidden', 'show');
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.add('hidden'), 1250);
}

/* ---------------- rendering ---------------- */
function render() {
  $('keeper-life').textContent = Math.max(0, S.keeperLife);
  $('player-life').textContent = Math.max(0, S.playerLife);
  $('keeper-hearts').innerHTML = heartsFor(S.keeperLife);
  $('player-hearts').innerHTML = heartsFor(S.playerLife);
  $('round-label').textContent = `ROUND ${S.round} / ${MAX_ROUNDS}`;
  $('score-label').textContent = `SCORE ${S.score}`;
  $('energy-pips').innerHTML = tidePips(S.tide, S.maxTide);
  $('energy-num').textContent = `${S.tide}/${S.maxTide}`;
  $('deck-count').textContent = `DECK ${S.deck.length}`;
  $('intent-text').textContent = keeperIntent(S).text;
  $('log').innerHTML = S.log.map((l) => `<div>${l}</div>`).join('');
  $('end-turn').disabled = busy || S.over;

  const kh = $('keeper-hand');
  kh.innerHTML = '';
  S.keeperHand.forEach((card) => kh.appendChild(cardElement(card, 'mini-card')));

  const lanesEl = $('lanes');
  lanesEl.innerHTML = '';
  LANES.forEach((suit, lane) => {
    const t = totals(lane);
    const el = document.createElement('section');
    el.className = `lane ${suit.id}` + (selected >= 0 && !busy ? ' targetable' : '');
    el.innerHTML =
      `<div class="lane-head" style="color:${suit.id === 'ember' ? '#ff9a55' : suit.id === 'tide' ? '#4fd8ef' : '#8df09a'}">` +
      `${suit.glyph} ${suit.name} <span class="lane-key">[${'QWE'[lane]}]</span></div>` +
      `<div class="lane-cards keeper-side"></div>` +
      `<div class="combo-tag">${t.keeperTags.join(' · ')}</div>` +
      `<div class="lane-vs"><span class="lane-total total-keeper ${t.keeper > t.player ? 'leading' : ''}">${t.keeper}</span>` +
      `<span class="vs-badge">— VS —</span>` +
      `<span class="lane-total total-player ${t.player > t.keeper ? 'leading' : ''}">${t.player}</span></div>` +
      `<div class="combo-tag">${t.playerTags.join(' · ')}</div>` +
      `<div class="lane-cards player-side"></div>`;
    const kSide = el.querySelector('.keeper-side');
    const pSide = el.querySelector('.player-side');
    if (!S.keeperLanes[lane].length) kSide.innerHTML = '<div class="lane-empty">KEEPER</div>';
    if (!S.playerLanes[lane].length) pSide.innerHTML = '<div class="lane-empty">YOUR LANE</div>';
    S.keeperLanes[lane].forEach((c) => kSide.appendChild(cardElement(c, 'lane-card' + (c.id === lastPlayedId ? ' flipped' : ''))));
    S.playerLanes[lane].forEach((c) => pSide.appendChild(cardElement(c, 'lane-card' + (c.id === lastPlayedId ? ' played' : ''))));
    el.addEventListener('click', () => tryPlaySelected(lane));
    lanesEl.appendChild(el);
  });

  const hand = $('player-hand');
  hand.innerHTML = '';
  S.playerHand.forEach((card, i) => {
    const el = cardElement(card, 'hand-card dealt' +
      (i === selected ? ' selected' : '') + (card.cost > S.tide ? ' unaffordable' : ''));
    el.style.animationDelay = `${i * 70}ms`;
    const key = document.createElement('span');
    key.className = 'key-hint';
    key.textContent = `[${i + 1}]`;
    el.appendChild(key);
    el.addEventListener('click', () => {
      unlockAudio();
      if (busy || S.over || card.cost > S.tide) return;
      selected = selected === i ? -1 : i;
      sfx.pick(); render();
    });
    hand.appendChild(el);
  });
}

function tryPlaySelected(lane) {
  unlockAudio();
  if (busy || S.over || selected < 0) return;
  if (playCard('player', selected, lane)) {
    sfx.play();
    selected = -1;
    render();
  }
}

/* ---------------- input & boot ---------------- */
document.addEventListener('keydown', (e) => {
  unlockAudio();
  if (!$('title-screen').classList.contains('hidden')) {
    if (e.key === 'Enter' || e.key === ' ') startFromTitle();
    return;
  }
  if (S && S.over) { if (e.key === 'Enter') restart(); return; }
  if (busy || !S) return;
  const n = Number(e.key);
  if (n >= 1 && n <= S.playerHand.length && S.playerHand[n - 1].cost <= S.tide) {
    selected = selected === n - 1 ? -1 : n - 1; sfx.pick(); render();
  } else if (['q', 'w', 'e'].includes(e.key.toLowerCase())) {
    tryPlaySelected('qwe'.indexOf(e.key.toLowerCase()));
  } else if (e.key === 'Enter') endTurn();
});
function startFromTitle() {
  unlockAudio();
  $('title-screen').classList.add('hidden');
  newDuel();
  banner('ROUND 1 — YOUR MOVE');
}
function restart() {
  $('end-screen').classList.add('hidden');
  newDuel();
  banner('ROUND 1 — YOUR MOVE');
}
$('start-btn').addEventListener('click', startFromTitle);
$('again-btn').addEventListener('click', () => { unlockAudio(); restart(); });
$('end-turn').addEventListener('click', () => { unlockAudio(); endTurn(); });

/* Title showcase cards + a staged table behind the title. */
(function boot() {
  const showcase = [makeCard('ember', 8), makeSpecial(SPECIALS[2]), makeCard('leaf', 9)];
  showcase.forEach((c) => $('title-cards').appendChild(cardElement(c)));
  newDuel(20261219);
  const shot = new URLSearchParams(location.search).get('shot');
  if (shot) stageShot(shot);
  window.__game = { get state() { return S; }, endTurn, newDuel };
  window.__shotReady = true;
})();

/** Deterministic mid-duel staging so screenshots show the real game at its best. */
function stageShot(kind) {
  $('title-screen').classList.add('hidden');
  S.round = 3; S.score = 145; S.lanesWon = 4; S.combos = 3; S.damageDealt = 11;
  S.playerLife = 16; S.keeperLife = 13;
  S.maxTide = 5; S.tide = 3; S.keeperTide = 5;
  S.playerLanes = [
    [makeCard('ember', 6), makeCard('ember', 4)],
    [makeCard('tide', 7)],
    [makeCard('leaf', 5), makeCard('ember', 3)],
  ];
  S.keeperLanes = [
    [makeCard('tide', 5)],
    [makeCard('tide', 6), makeCard('leaf', 4)],
    [makeCard('leaf', 8)],
  ];
  S.playerHand = [makeCard('leaf', 7), makeSpecial(SPECIALS[1]), makeCard('tide', 4), makeCard('ember', 9), makeSpecial(SPECIALS[0])];
  S.keeperHand = [makeCard('ember', 7), makeCard('leaf', 3), makeSpecial(SPECIALS[3]), makeCard('tide', 8)];
  S.log = [
    '✦ COMBO HOME +2 · PAIR +3 in EMBER!',
    'Keeper plays Moon Jelly (6) → ● TIDE.',
    'You play Wave Dancer (7) → ● TIDE.',
    '— Round 3: Tide rises to 5. Fresh lanterns! —',
  ];
  selected = 0;
  render();
  if (kind === 'win') { S.keeperLife = 0; S.score = 320; S.damageDealt = 20; S.lanesWon = 9; S.combos = 5; S.round = 6; finishDuel(); }
  if (kind === 'loss') { S.playerLife = 0; S.score = 95; S.damageDealt = 8; S.lanesWon = 3; S.combos = 2; S.round = 6; finishDuel(); }
  if (kind === 'title') $('title-screen').classList.remove('hidden');
}
