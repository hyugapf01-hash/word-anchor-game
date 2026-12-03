// game.js — the rules of WORD ANCHOR: one round, one 5x5 grid, one hidden
// anchor word. Drag or click adjacent letters to spell a word, submit it,
// and the letters you used lock in place ("anchor") and turn gold. Words
// that hold an anchor letter grow a combo multiplier; the round ends when
// the grid is fully anchored or the 90-second timer runs out.

import { ANCHORS, basePoints, isWord } from './words.js';
import { GRID_SIZE, adjacentKeys, buildGrid } from './grid.js';

export const ROUND_SECONDS = 90;
export const MIN_WORD = 3;

/** A fresh round state. `seed` fixes the grid; `anchorIndex` picks the clue. */
export function newRound(seed, anchorIndex) {
  const anchor = ANCHORS[anchorIndex % ANCHORS.length];
  const { letters, placed } = buildGrid(seed, anchor.word);
  return {
    seed,
    anchor,
    placed,
    letters,
    // locked[r][c] is true once that tile was spent in a scored word.
    locked: Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(false)),
    // path: the cells currently selected, in order, as {r, c} objects.
    path: [],
    score: 0,
    combo: 1,
    bestCombo: 1,
    wordsFound: [],
    invalidCount: 0,
    timeLeft: ROUND_SECONDS,
    over: false,
    overReason: '',
    message: '',
    messageKind: '',
    // The anchor word, once somebody spells it, is revealed for a bonus.
    anchorRevealed: false,
    // Last scored word, for the feedback banner.
    lastWord: null,
  };
}

/** The word spelled by the current selection, or '' when nothing is picked. */
export function pathWord(state) {
  return state.path.map(({ r, c }) => state.letters[r][c]).join('');
}

/** Can this cell extend the current path? Adjacent, unused, unlocked. */
export function canSelect(state, r, c) {
  if (state.over) return false;
  if (state.locked[r][c]) return false;
  const key = `${r},${c}`;
  if (state.path.some((p) => `${p.r},${p.c}` === key)) return false;
  if (state.path.length === 0) return true;
  const last = state.path[state.path.length - 1];
  return adjacentKeys(last.r, last.c).includes(key);
}

/** Add a cell to the selection (or remove it when it is the previous one). */
export function selectCell(state, r, c) {
  const key = `${r},${c}`;
  const at = state.path.findIndex((p) => `${p.r},${p.c}` === key);
  // Tapping the second-to-last tile steps back one (undo while dragging);
  // a tile that is not in the path at all must never trigger that branch
  // (findIndex returns -1, which equals length - 2 on a one-tile path).
  if (at >= 0 && at === state.path.length - 2) {
    state.path = state.path.slice(0, -1);
    return true;
  }
  if (at >= 0) return false;
  if (!canSelect(state, r, c)) return false;
  state.path.push({ r, c });
  return true;
}

/** Clear the current selection. */
export function clearPath(state) {
  state.path = [];
}

/** How many letters of `word` belong to the round's anchor word. */
export function anchorHits(state, word) {
  const anchorLetters = state.anchor.word.split('');
  let hits = 0;
  for (const letter of word) {
    const at = anchorLetters.indexOf(letter);
    if (at >= 0) {
      hits += 1;
      anchorLetters.splice(at, 1);
    }
  }
  return hits;
}

/** Submit the current selection as a word. Returns a result for the banner. */
export function submitWord(state) {
  const word = pathWord(state);
  if (word.length < MIN_WORD) {
    state.message = word.length === 0 ? 'Pick letters first — drag across neighbours.' : `"${word}" is too short — words need ${MIN_WORD}+ letters.`;
    state.messageKind = 'bad';
    state.invalidCount += 1;
    state.path = [];
    return { ok: false, word, reason: 'short' };
  }
  if (!isWord(word)) {
    state.message = `"${word}" is not in the word list — combo reset.`;
    state.messageKind = 'bad';
    state.invalidCount += 1;
    state.combo = 1;
    state.path = [];
    return { ok: false, word, reason: 'not-word' };
  }
  // A word only counts when it holds at least one anchor letter: the combo
  // climbs on anchor words and resets on plain ones, so hunting the hidden
  // word's letters is the whole strategy, not an afterthought.
  const hits = anchorHits(state, word);
  if (hits > 0) {
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
  } else {
    state.combo = 1;
  }
  const points = basePoints(word.length) * state.combo;
  state.score += points;
  for (const { r, c } of state.path) state.locked[r][c] = true;
  const isAnchor = word === state.anchor.word;
  if (isAnchor) {
    state.score += 150;
    state.anchorRevealed = true;
  }
  state.wordsFound.push({ word, points, combo: state.combo, hits, anchor: isAnchor });
  state.lastWord = { word, points, combo: state.combo, hits, anchor: isAnchor };
  state.message = isAnchor
    ? `ANCHOR WORD! "${word}" +${points + 150} pts — the hidden word is revealed!`
    : hits > 0
      ? `"${word}" +${points} pts — ${hits} anchor letter${hits > 1 ? 's' : ''}! Combo x${state.combo}`
      : `"${word}" +${points} pts`;
  state.messageKind = 'good';
  state.path = [];
  checkGridFull(state);
  return { ok: true, word, points, combo: state.combo, hits, anchor: isAnchor };
}

/** The round ends early once every tile is anchored. */
export function checkGridFull(state) {
  if (state.over) return;
  const allLocked = state.locked.every((row) => row.every(Boolean));
  if (allLocked) endRound(state, 'grid');
}

/** Tick the timer down by `dt` seconds; the round ends at zero. */
export function tick(state, dt) {
  if (state.over) return;
  state.timeLeft = Math.max(0, state.timeLeft - dt);
  if (state.timeLeft <= 0) endRound(state, 'time');
}

/** Close the round and write its reason. */
export function endRound(state, reason) {
  state.over = true;
  state.overReason = reason === 'grid' ? 'grid' : 'time';
  state.path = [];
  if (!state.anchorRevealed) state.message = `Time! The hidden anchor word was "${state.anchor.word}".`;
}

/** Best word of the round, for the end screen. */
export function bestWord(state) {
  let best = null;
  for (const entry of state.wordsFound) {
    if (!best || entry.points > best.points) best = entry;
  }
  return best;
}

/** Words per minute and accuracy, for the end screen. */
export function roundStats(state) {
  const played = ROUND_SECONDS - state.timeLeft;
  const minutes = Math.max(played, 1) / 60;
  const attempts = state.wordsFound.length + state.invalidCount;
  return {
    wordsPerMinute: (state.wordsFound.length / minutes).toFixed(1),
    accuracy: attempts === 0 ? '—' : `${Math.round((state.wordsFound.length / attempts) * 100)}%`,
  };
}
