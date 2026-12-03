// grid.js — builds the 5x5 letter grid for a round. Words are laid along
// real adjacent paths (like a word search), so every round is playable:
// the anchor word goes in first, then a handful of ordinary words, and
// the leftover cells get random letters.

import { WORD_SET } from './words.js';

/** Tiny seeded random generator (mulberry32) so a seed replays one grid. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const GRID_SIZE = 5;
const FILLERS = 'AEIOUBCDFGHLMNPRST';

/** Words the grid builder may lay down (short, common, all in the word list). */
const PLACE_WORDS = [
  'CAT', 'DOG', 'SUN', 'SEA', 'STAR', 'MOON', 'FIRE', 'WIND', 'RAIN', 'GOLD',
  'BOOK', 'TREE', 'FISH', 'BIRD', 'CAKE', 'BALL', 'BEAR', 'LION', 'SHIP', 'KING',
  'ROSE', 'SAND', 'WAVE', 'SONG', 'GAME', 'PLAY', 'JUMP', 'RUN', 'FAST', 'BLUE',
  'RED', 'GREEN', 'HAND', 'FOOT', 'DOOR', 'WALL', 'ROAD', 'FARM', 'MILK', 'EGG',
  'APPLE', 'BREAD', 'STONE', 'CLOUD', 'RIVER', 'LIGHT', 'MUSIC', 'DREAM', 'PEARL',
];

function neighbours(r, c) {
  const out = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) out.push([nr, nc]);
    }
  }
  return out;
}

/**
 * Try to lay `word` on empty cells (or cells already holding the same
 * letter) along one adjacent path. Returns the placed cells, or null.
 */
export function tryPlace(grid, word, rng) {
  const cells = [];
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const startR = Math.floor(rng() * GRID_SIZE);
    const startC = Math.floor(rng() * GRID_SIZE);
    const path = [[startR, startC]];
    const used = new Set([`${startR},${startC}`]);
    let ok = grid[startR][startC] === '' || grid[startR][startC] === word[0];
    for (let i = 1; i < word.length && ok; i += 1) {
      const [pr, pc] = path[path.length - 1];
      const options = neighbours(pr, pc).filter(([r, c]) => {
        const key = `${r},${c}`;
        return !used.has(key) && (grid[r][c] === '' || grid[r][c] === word[i]);
      });
      if (options.length === 0) { ok = false; break; }
      const [nr, nc] = options[Math.floor(rng() * options.length)];
      path.push([nr, nc]);
      used.add(`${nr},${nc}`);
      if (grid[nr][nc] !== '' && grid[nr][nc] !== word[i]) ok = false;
    }
    if (ok && path.length === word.length) {
      for (let i = 0; i < word.length; i += 1) {
        const [r, c] = path[i];
        grid[r][c] = word[i];
        cells.push({ r, c });
      }
      return cells;
    }
  }
  return null;
}

/**
 * Build one round's grid: the anchor word first, then up to 7 more words,
 * then random filler letters. Returns { letters, placed } where placed maps
 * a word to the cells it occupies (for the autopilot and for debugging).
 */
export function buildGrid(seed, anchorWord) {
  const rng = makeRng(seed);
  const grid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(''));
  const placed = {};
  const anchorCells = tryPlace(grid, anchorWord, rng);
  if (anchorCells) placed[anchorWord] = anchorCells;

  // Only words the game actually accepts may be laid on the grid, so
  // every placed word is a word the player can score.
  const pool = [...PLACE_WORDS].filter((w) => w !== anchorWord && WORD_SET.has(w));
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  let placedCount = 0;
  for (const word of pool) {
    if (placedCount >= 7) break;
    const cells = tryPlace(grid, word, rng);
    if (cells) { placed[word] = cells; placedCount += 1; }
  }
  for (let r = 0; r < GRID_SIZE; r += 1) {
    for (let c = 0; c < GRID_SIZE; c += 1) {
      if (grid[r][c] === '') grid[r][c] = FILLERS[Math.floor(rng() * FILLERS.length)];
    }
  }
  return { letters: grid, placed };
}

/** The 8 neighbours of a cell, as "r,c" keys, for drag validation. */
export function adjacentKeys(r, c) {
  return neighbours(r, c).map(([nr, nc]) => `${nr},${nc}`);
}
