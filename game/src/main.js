// main.js — boots WORD ANCHOR: wires mouse drag, click and keyboard input
// to the rules, runs the 90-second clock, and stages a screenshot scene
// when the page opens with ?shot=start|play|end.

import { GRID_SIZE } from './grid.js';
import { clearPath, endRound, newRound, selectCell, submitWord, tick } from './game.js';
import { buildPage, render, SCREEN_END, SCREEN_HOWTO, SCREEN_PLAY } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '7');
const anchorIndex = Number(params.get('anchor') || '0');
const shot = params.get('shot') || '';

const app = {
  seed,
  anchorIndex,
  state: newRound(seed, anchorIndex),
  screen: SCREEN_HOWTO,
  draw() { render(this.state, this.screen); },
};

buildPage(document.getElementById('app'));

/** Start (or restart) a round with a fresh grid. */
function startRound() {
  app.state = newRound((Math.random() * 1e9) | 0, (Math.random() * 14) | 0);
  app.screen = SCREEN_PLAY;
  app.draw();
}

document.getElementById('start-btn').addEventListener('click', startRound);
document.getElementById('again-btn').addEventListener('click', startRound);
document.getElementById('howto-btn').addEventListener('click', () => {
  app.screen = SCREEN_HOWTO;
  app.draw();
});
document.getElementById('submit-btn').addEventListener('click', () => {
  if (app.screen !== SCREEN_PLAY) return;
  submitWord(app.state);
  if (app.state.over) app.screen = SCREEN_END;
  app.draw();
});
document.getElementById('clear-btn').addEventListener('click', () => {
  clearPath(app.state);
  app.draw();
});

// --- Mouse: click a tile to pick it, drag across tiles to spell. ---
let dragging = false;
const gridEl = document.getElementById('grid');
// With pointer capture on, later pointer events retarget to the grid, so
// the tile under the cursor is found by coordinates, not by event.target.
function tileAtPoint(x, y) {
  const el = document.elementFromPoint(x, y);
  const tile = el ? el.closest('.tile') : null;
  if (!tile) return null;
  return { r: Number(tile.dataset.r), c: Number(tile.dataset.c) };
}
function tileFromEvent(event) {
  return tileAtPoint(event.clientX, event.clientY);
}
gridEl.addEventListener('pointerdown', (event) => {
  if (app.screen !== SCREEN_PLAY || app.state.over) return;
  const cell = tileFromEvent(event);
  if (!cell) return;
  dragging = true;
  gridEl.setPointerCapture(event.pointerId);
  selectCell(app.state, cell.r, cell.c);
  app.draw();
});
gridEl.addEventListener('pointermove', (event) => {
  if (!dragging || app.screen !== SCREEN_PLAY) return;
  const cell = tileFromEvent(event);
  if (!cell) return;
  if (selectCell(app.state, cell.r, cell.c)) app.draw();
});
window.addEventListener('pointerup', () => { dragging = false; });

// --- Keyboard: arrows move a cursor, Space picks, Enter submits. ---
let cursor = { r: 2, c: 2 };
function moveCursor(dr, dc) {
  cursor = {
    r: Math.min(GRID_SIZE - 1, Math.max(0, cursor.r + dr)),
    c: Math.min(GRID_SIZE - 1, Math.max(0, cursor.c + dc)),
  };
  const tile = document.querySelector(`.tile[data-r="${cursor.r}"][data-c="${cursor.c}"]`);
  if (tile) tile.focus();
}
window.addEventListener('keydown', (event) => {
  if (app.screen === SCREEN_HOWTO && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    startRound();
    return;
  }
  if (app.screen !== SCREEN_PLAY || app.state.over) return;
  if (event.key === 'ArrowUp') { event.preventDefault(); moveCursor(-1, 0); }
  else if (event.key === 'ArrowDown') { event.preventDefault(); moveCursor(1, 0); }
  else if (event.key === 'ArrowLeft') { event.preventDefault(); moveCursor(0, -1); }
  else if (event.key === 'ArrowRight') { event.preventDefault(); moveCursor(0, 1); }
  else if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    if (event.key === ' ') {
      selectCell(app.state, cursor.r, cursor.c);
      app.draw();
    } else {
      submitWord(app.state);
      if (app.state.over) app.screen = SCREEN_END;
      app.draw();
    }
  } else if (event.key === 'Escape' || event.key === 'Backspace') {
    event.preventDefault();
    clearPath(app.state);
    app.draw();
  }
});

// --- The 90-second clock: one tick a second while a round is live.
// Staged screenshot scenes freeze the clock, so the frame never moves.
window.setInterval(() => {
  if (shot) return;
  if (app.screen !== SCREEN_PLAY || app.state.over) return;
  tick(app.state, 1);
  if (app.state.over) app.screen = SCREEN_END;
  app.draw();
}, 1000);

// --- Screenshot scenes: ?shot=start|play|end stages a real played frame.
// The clock is frozen in staged scenes, so the frame never changes mid-shot.
if (shot) {
  stageShot(shot, app);
  if (app.state.over) app.screen = SCREEN_END;
}
app.draw();
