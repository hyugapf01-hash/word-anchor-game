// shots.js — the screenshot scenes behind ?shot=start|play|end&seed=N.
// Each one plays the real rules forward from a fresh round, steered by a
// small solver (it searches the grid for real dictionary words along
// adjacent paths), so every frame is what a short game really looks like
// and the same seed always gives the same frame.

import { GRID_SIZE } from './grid.js';
import { PREFIX_SET, WORD_SET } from './words.js';
import { anchorHits, endRound, newRound, selectCell, submitWord, tick } from './game.js';
import { SCREEN_END, SCREEN_HOWTO, SCREEN_PLAY } from './render.js';

/** All dictionary words findable on the current grid, longest first. */
export function findWords(state) {
  const found = [];
  const seen = new Set();
  const dfs = (r, c, path, word) => {
    const letter = state.letters[r][c];
    const next = word + letter;
    if (next.length >= 3 && WORD_SET.has(next) && !seen.has(next)) {
      seen.add(next);
      found.push({ word: next, path: [...path, { r, c }] });
    }
    if (next.length >= 6 || !PREFIX_SET.has(next)) return;
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE) continue;
        if (state.locked[nr][nc]) continue;
        if (path.some((p) => p.r === nr && p.c === nc)) continue;
        dfs(nr, nc, [...path, { r, c }], next);
      }
    }
  };
  for (let r = 0; r < GRID_SIZE; r += 1) {
    for (let c = 0; c < GRID_SIZE; c += 1) {
      if (!state.locked[r][c]) dfs(r, c, [], '');
    }
  }
  // Anchor-letter words first (they show the combo), then longest.
  found.sort((a, b) => anchorHits(state, b.word) - anchorHits(state, a.word) || b.word.length - a.word.length);
  return found;
}

/** Spell one found word through the real input path, then submit it. */
function playWord(app, entry) {
  for (const cell of entry.path) selectCell(app.state, cell.r, cell.c);
  return submitWord(app.state);
}

/**
 * Set the app to the named scene (start, play or end; any other name is
 * start) and return the screen to draw. `app` is { state, screen, draw }.
 */
export function stageShot(name, app) {
  if (name !== 'play' && name !== 'end') {
    app.state = newRound(app.seed, app.anchorIndex);
    app.screen = SCREEN_HOWTO;
    return app.screen;
  }
  app.state = newRound(app.seed, app.anchorIndex);
  app.screen = SCREEN_PLAY;
  const target = name === 'end' ? 12 : 3;
  let played = 0;
  while (played < target && !app.state.over) {
    const options = findWords(app.state);
    if (options.length === 0) break;
    const result = playWord(app, options[0]);
    if (!result.ok) break;
    played += 1;
  }
  if (name === 'play') {
    // Leave a word half-spelled on the board, mid-round, timer part spent.
    const options = findWords(app.state);
    if (options.length > 0) {
      const entry = options[0];
      for (let i = 0; i < entry.path.length - 1; i += 1) selectCell(app.state, entry.path[i].r, entry.path[i].c);
    }
    app.state.timeLeft = 54;
    app.state.message = 'Mid-round: three words banked, combo climbing — keep going!';
    app.state.messageKind = 'good';
    return SCREEN_PLAY;
  }
  // End scene: play out the round, then let the clock run out.
  tick(app.state, 999);
  if (!app.state.over) endRound(app.state, 'time');
  app.screen = SCREEN_END;
  return SCREEN_END;
}
