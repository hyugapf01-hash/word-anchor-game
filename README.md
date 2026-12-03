[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/hyugapf01-hash/word-anchor-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/hyugapf01-hash/word-anchor-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# ⚓ WORD ANCHOR

A small, complete, original browser word game. One round, one 5×5 grid,
one hidden word — spell words, anchor letters, chase the combo.

## How it plays

1. **Spell words.** Drag (or click) across neighbouring letters — up, down,
   sideways or diagonal — to spell a real word of 3+ letters, then Submit
   (or press Enter).
2. **Anchor them.** Every letter you spend locks in place and turns gold.
   Anchored letters can never be used again, so the grid shrinks as you play.
3. **Chase the hidden word.** Each round hides one anchor word — you only
   get its clue (e.g. “The ocean rises and falls”). Words holding its
   letters grow your combo ×2, ×3…; spell the anchor word itself for +150.
4. **Beat the clock.** 90 seconds. The round ends when the timer hits zero
   — or when the whole grid is anchored.

Scoring: 3 letters 30 · 4 letters 50 · 5 letters 80 · 6+ letters 120 —
all multiplied by the combo.

## Controls

- **Mouse:** drag / click tiles to spell, then Submit.
- **Keyboard:** arrow keys move · Space picks a tile · Enter submits ·
  Esc / Backspace clears the word.

## Play it

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome. No build step, no network requests, no external assets.

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

Screenshot scenes (used for the entry's screenshots) are staged with
`?shot=start|play|end&seed=N` — each plays the real rules forward from a
fresh round, so every frame is genuine gameplay.

## Files

- `game/index.html` — the page
- `game/style.css` — all visuals (CSS only)
- `game/src/words.js` — word list, anchor words + clues, scoring
- `game/src/grid.js` — seeded 5×5 grid builder (words laid on real paths)
- `game/src/game.js` — the rules: selection, submit, combo, timer, end
- `game/src/render.js` — DOM drawing: grid, panels, how-to and end screens
- `game/src/shots.js` — staged screenshot scenes (real autopilot play)
- `game/src/main.js` — boot, mouse/keyboard input, the 90-second clock
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — 3 real renders of the game in a browser
