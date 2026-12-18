// cards.js — suits, deck building, and lane scoring with stacking combos.

export const SUITS = {
  ember: { id: 'ember', name: 'EMBER', glyph: '▲', lane: 0 },
  tide: { id: 'tide', name: 'TIDE', glyph: '●', lane: 1 },
  leaf: { id: 'leaf', name: 'LEAF', glyph: '◆', lane: 2 },
};
export const LANES = [SUITS.ember, SUITS.tide, SUITS.leaf];

const NAMES = {
  ember: ['Cinder Imp', 'Spark Fox', 'Coal Sprite', 'Ember Hound', 'Flame Dancer', 'Pyre Owl', 'Magma Ox', 'Solar Phoenix', 'Heart of the Kiln'],
  tide: ['Puddle Newt', 'Brook Otter', 'Wave Dancer', 'Reef Turtle', 'Storm Eel', 'Moon Jelly', 'Deep Leviathan', 'Tide Serpent', 'Voice of the Deep'],
  leaf: ['Seed Mouse', 'Fern Sprite', 'Moss Badger', 'Vine Dancer', 'Thorn Stag', 'Canopy Ape', 'Elder Treant', 'Bloom Dragon', 'Root of the World'],
};

export const SPECIALS = [
  { kind: 'surge', name: 'Second Wind', glyph: '✦', cost: 1, power: 1, text: '+2 Tide, draw 1' },
  { kind: 'gust', name: 'Lantern Gust', glyph: '≋', cost: 2, power: 2, text: 'Foe lane −4' },
  { kind: 'mirror', name: 'Mirror Lantern', glyph: '◐', cost: 2, power: 0, text: 'Copies foe lane' },
  { kind: 'mend', name: 'Warm Broth', glyph: '♥', cost: 1, power: 1, text: 'Heal 3 life' },
];

let nextId = 1;
export function makeCard(suit, power) {
  return {
    id: nextId++, suit, kind: 'beast', power,
    cost: Math.max(1, Math.ceil(power / 3)),
    name: NAMES[suit][power - 1],
    glyph: SUITS[suit].glyph, text: power >= 7 ? 'A legend stirs…' : '',
  };
}
export function makeSpecial(spec) {
  return { id: nextId++, suit: 'special', ...spec };
}

/** Seeded RNG so a duel replays the same shuffle for the same seed. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One shared 40-card deck: 3 suits × powers 1–9, a second copy of the mid powers, 4 specials. */
export function buildDeck(rng) {
  const deck = [];
  for (const suit of Object.keys(SUITS)) {
    for (let p = 1; p <= 9; p++) deck.push(makeCard(suit, p));
    for (const p of [3, 5, 7]) deck.push(makeCard(suit, p));
  }
  for (const spec of SPECIALS) deck.push(makeSpecial(spec));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/**
 * Score one side of a lane. Combos stack, so a card can be right three ways:
 * home suit +2 each, a same-suit pair +3, all three suits +5, a 3-power run +4.
 * Returns { total, tags } where tags names the combos for the UI.
 */
export function scoreLane(cards, laneSuit, foeCards = []) {
  let total = 0;
  const tags = [];
  const suits = new Set();
  const powers = [];
  for (const c of cards) {
    if (c.kind === 'mirror') {
      const copied = foeCards.reduce((s, f) => s + f.power, 0);
      total += copied;
      if (copied > 0) tags.push(`MIRROR +${copied}`);
      continue;
    }
    total += c.power;
    if (c.suit === laneSuit) { total += 2; }
    if (c.suit !== 'special') { suits.add(c.suit); powers.push(c.power); }
  }
  if (cards.some((c) => c.suit === laneSuit)) tags.push('HOME +2');
  const counts = {};
  for (const c of cards) if (c.suit !== 'special') counts[c.suit] = (counts[c.suit] || 0) + 1;
  if (Object.values(counts).some((n) => n >= 2)) { total += 3; tags.push('PAIR +3'); }
  if (suits.size === 3) { total += 5; tags.push('TRIO +5'); }
  const uniq = [...new Set(powers)].sort((a, b) => a - b);
  if (uniq.some((p, i) => uniq[i + 1] === p + 1 && uniq[i + 2] === p + 2)) { total += 4; tags.push('RUN +4'); }
  return { total, tags };
}
