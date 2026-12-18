// ai.js — the Keeper: a readable opponent. His intent is announced before he
// plays, so the player can bait, over-commit, or abandon a lane on purpose.

import { LANES, scoreLane } from './cards.js';

function laneTotals(state, lane) {
  return {
    mine: scoreLane(state.keeperLanes[lane], LANES[lane].id, state.playerLanes[lane]).total,
    yours: scoreLane(state.playerLanes[lane], LANES[lane].id, state.keeperLanes[lane]).total,
  };
}

/** What the Keeper threatens to do next, shown to the player all round. */
export function keeperIntent(state) {
  let weakest = 0, worstGap = -Infinity;
  for (let lane = 0; lane < 3; lane++) {
    const { mine, yours } = laneTotals(state, lane);
    if (yours - mine > worstGap) { worstGap = yours - mine; weakest = lane; }
  }
  const suit = LANES[weakest];
  if (worstGap > 0) return { lane: weakest, text: `“Your ${suit.glyph} ${suit.name} lane burns too bright. I will douse it.”` };
  if (worstGap === 0) return { lane: weakest, text: `“A tied lane? I dislike ties. Watch ${suit.glyph} ${suit.name}.”` };
  return { lane: weakest, text: `“Every lane is mine already. I may simply… wait.”` };
}

/**
 * Pick the Keeper's next play, or null to pass. He values, in order:
 * flipping a lane he narrowly loses, claiming an empty lane cheaply,
 * widening a close lead — and he refuses to waste a legend on a lost cause.
 */
export function keeperChoosePlay(state) {
  const affordable = state.keeperHand.filter((c) => c.cost <= state.keeperTide);
  if (!affordable.length) return null;
  let best = null;
  for (const card of affordable) {
    for (let lane = 0; lane < 3; lane++) {
      if (state.keeperLanes[lane].length >= 3) continue;
      const before = laneTotals(state, lane);
      const trial = [...state.keeperLanes[lane], card];
      const after = scoreLane(trial, LANES[lane].id, state.playerLanes[lane]).total;
      const gain = after - before.mine;
      let value = gain * 2 - card.cost;
      if (before.mine <= before.yours && after > before.yours) value += 14; // flip a lane
      if (before.yours === 0 && before.mine === 0) value += 6;               // claim empty lane
      if (before.mine > before.yours + 6) value -= 10;                       // already safe: hold back
      if (card.power >= 8 && before.yours - before.mine > 9) value -= 12;    // don't feed a rout
      if (card.kind === 'gust' && before.yours >= 7) value += 8;
      if (card.kind === 'mend' && state.keeperLife <= 9) value += 9;
      if (card.kind === 'surge') value += 3;
      if (!best || value > best.value) best = { card, lane, value };
    }
  }
  return best && best.value > 1 ? best : null;
}
