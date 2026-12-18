# Lantern Tide — Duel of Three Lanes

An original browser card game. Out-light the Keeper across three lanes —
**▲ Ember**, **● Tide**, **◆ Leaf** — over 7 rounds with 20 life each.

- The Keeper's hand lies **face up** and his intent is announced every round:
  read him, bait his counter, then strike where he cannot answer.
- Combos stack: home suit +2, same-suit pair +3, all three suits +5,
  a three-power run +4. Specials bend the rules — Second Wind, Lantern Gust,
  Mirror Lantern, Warm Broth.
- Win a lane and deal its margin as damage. First to snuff the other's
  lanterns wins; otherwise the higher life after round 7 takes the river.

## Play

Serve `game/` with any static HTTP server and open `index.html`.
Mouse: click a card, then a lane. Keyboard: `1–7` pick, `Q W E` play,
`Enter` ends your turn. No network, no build step, no dependencies.

## Source layout

- `game/cards.js` — suits, deck, lane scoring and combos
- `game/ai.js` — the Keeper's readable intent and counter-play
- `game/render.js` — card faces, hearts, tide pips, floating FX
- `game/audio.js` — WebAudio chimes
- `game/game.js` — duel state machine, input, resolution, win/loss
- `main.ts` — copies `game/` + `screenshots/` to the output and writes the dossier

MIT licensed; see `LICENSE`.
