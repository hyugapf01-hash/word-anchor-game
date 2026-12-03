// render.js — draws WORD ANCHOR into the DOM: the grid, the score and
// timer bar, the clue panel, the found-words list, and the how-to-play and
// end-of-round screens. No canvas: every letter is real text, so the game
// stays readable when a screenshot is shrunk.

import { GRID_SIZE } from './grid.js';
import { bestWord, pathWord, roundStats } from './game.js';

export const SCREEN_HOWTO = 'howto';
export const SCREEN_PLAY = 'play';
export const SCREEN_END = 'end';

/** Build the static page skeleton once; later calls only update it. */
export function buildPage(root) {
  root.innerHTML = `
  <header class="topbar">
    <div class="brand"><span class="logo">⚓</span><div><h1>WORD ANCHOR</h1><p>Spell words. Anchor letters. Chase the hidden word.</p></div></div>
    <div class="meters">
      <div class="meter"><span class="label">SCORE</span><strong id="score">0</strong></div>
      <div class="meter"><span class="label">COMBO</span><strong id="combo">×1</strong></div>
      <div class="meter"><span class="label">TIME</span><strong id="timer">1:30</strong></div>
    </div>
  </header>
  <div class="timerbar"><div id="timer-fill"></div></div>
  <main class="layout">
    <section class="board-wrap">
      <div id="grid" class="grid" aria-label="Letter grid"></div>
      <div class="under-grid">
        <button id="submit-btn" class="btn primary">✓ Submit word</button>
        <button id="clear-btn" class="btn">✕ Clear</button>
        <button id="howto-btn" class="btn">? How to play</button>
      </div>
    </section>
    <aside class="panel">
      <div class="clue-box">
        <span class="label">🔎 HIDDEN ANCHOR WORD — CLUE</span>
        <p id="clue">…</p>
        <p id="anchor-state" class="anchor-state">Letters of this word are your combo fuel.</p>
      </div>
      <div class="current-box">
        <span class="label">YOUR WORD</span>
        <p id="current-word" class="current-word">—</p>
        <p id="message" class="message">Drag across neighbouring letters to spell a word.</p>
      </div>
      <div class="found-box">
        <span class="label">WORDS FOUND <b id="found-count">0</b></span>
        <ul id="found-list" class="found-list"></ul>
      </div>
    </aside>
  </main>
  <div id="howto" class="overlay">
    <div class="card">
      <h2>⚓ WORD ANCHOR — How to play</h2>
      <ol class="rules">
        <li><b>Spell words.</b> Drag (or click) across <b>neighbouring</b> letters — up, down, sideways or diagonal — to spell a real word of <b>3+ letters</b>, then hit <b>Submit</b> or press <b>Enter</b>.</li>
        <li><b>Anchor them.</b> Every letter you spend locks in place and turns <b class="gold">gold</b>. Anchored letters can never be used again — the grid shrinks as you play.</li>
        <li><b>Chase the hidden word.</b> Each round hides one <b>anchor word</b> — you only get its clue. Words holding its letters grow your <b>combo ×2, ×3…</b>; spell the anchor word itself for <b>+150</b>.</li>
        <li><b>Beat the clock.</b> You have <b>90 seconds</b>. The round ends when the timer hits zero — or when the whole grid is anchored.</li>
      </ol>
      <div class="controls">
        <span><b>Mouse:</b> drag / click tiles</span>
        <span><b>Keyboard:</b> arrows move · <b>Space</b> pick · <b>Enter</b> submit · <b>Esc</b> clear</span>
        <span><b>Score:</b> 3 letters 30 · 4 letters 50 · 5 letters 80 · 6+ letters 120 — all × combo</span>
      </div>
      <button id="start-btn" class="btn primary big">▶ Start round — 90 seconds</button>
      <p class="fine">One round, one grid, one hidden word. No two rounds play the same.</p>
    </div>
  </div>
  <div id="end-screen" class="overlay hidden">
    <div class="card">
      <h2 id="end-title">⏱ Time's up!</h2>
      <p id="end-anchor" class="end-anchor"></p>
      <div class="big-score"><span class="label">FINAL SCORE</span><strong id="end-score">0</strong></div>
      <div class="stats">
        <div><span class="label">WORDS</span><strong id="end-words">0</strong></div>
        <div><span class="label">BEST WORD</span><strong id="end-best">—</strong></div>
        <div><span class="label">BEST COMBO</span><strong id="end-combo">×1</strong></div>
        <div><span class="label">ACCURACY</span><strong id="end-acc">—</strong></div>
      </div>
      <ul id="end-list" class="found-list end-list"></ul>
      <button id="again-btn" class="btn primary big">↻ Play again</button>
    </div>
  </div>`;
  const grid = root.querySelector('#grid');
  for (let r = 0; r < GRID_SIZE; r += 1) {
    for (let c = 0; c < GRID_SIZE; c += 1) {
      const tile = document.createElement('button');
      tile.className = 'tile';
      tile.dataset.r = String(r);
      tile.dataset.c = String(c);
      tile.type = 'button';
      tile.setAttribute('aria-label', `Tile row ${r + 1} column ${c + 1}`);
      grid.appendChild(tile);
    }
  }
}

/** Format seconds as M:SS. */
export function formatTime(seconds) {
  const s = Math.ceil(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Repaint everything that can change during a round. */
export function render(state, screen) {
  const q = (sel) => document.querySelector(sel);
  q('#score').textContent = String(state.score);
  const comboEl = q('#combo');
  comboEl.textContent = `×${state.combo}`;
  comboEl.classList.toggle('hot', state.combo >= 3);
  q('#timer').textContent = formatTime(state.timeLeft);
  q('#timer-fill').style.width = `${(state.timeLeft / 90) * 100}%`;
  q('#timer-fill').classList.toggle('low', state.timeLeft <= 15);
  q('#clue').textContent = state.anchorRevealed
    ? `“${state.anchor.clue}” — the word was ${state.anchor.word}!`
    : `“${state.anchor.clue}”`;
  q('#anchor-state').textContent = state.anchorRevealed
    ? `⚓ Anchor word found: ${state.anchor.word} — nice catch!`
    : `The hidden word has ${state.anchor.word.length} letters. Its letters are your combo fuel.`;
  q('#current-word').textContent = pathWord(state) || '—';
  const message = q('#message');
  message.textContent = state.message || 'Drag across neighbouring letters to spell a word.';
  message.className = `message ${state.messageKind || ''}`;
  q('#found-count').textContent = String(state.wordsFound.length);

  const tiles = [...document.querySelectorAll('.tile')];
  for (const tile of tiles) {
    const r = Number(tile.dataset.r);
    const c = Number(tile.dataset.c);
    tile.textContent = state.letters[r][c];
    const selected = state.path.some((p) => p.r === r && p.c === c);
    const order = state.path.findIndex((p) => p.r === r && p.c === c);
    tile.classList.toggle('locked', state.locked[r][c]);
    tile.classList.toggle('selected', selected);
    tile.classList.toggle('anchor-hit', selected && state.anchor.word.includes(state.letters[r][c]));
    tile.disabled = state.over || state.locked[r][c];
    tile.style.setProperty('--order', selected ? `"${order + 1}"` : '""');
  }

  const list = q('#found-list');
  list.innerHTML = state.wordsFound.slice(-8).reverse().map((entry) => (
    `<li class="${entry.anchor ? 'anchor-word' : ''}"><b>${entry.word}</b><span>${entry.hits > 0 ? `⚓×${entry.hits} ` : ''}×${entry.combo} · +${entry.points}</span></li>`
  )).join('') || '<li class="empty">No words yet — your first word sets the pace.</li>';

  q('#howto').classList.toggle('hidden', screen !== SCREEN_HOWTO);
  const end = q('#end-screen');
  end.classList.toggle('hidden', screen !== SCREEN_END);
  if (screen === SCREEN_END) {
    const best = bestWord(state);
    const stats = roundStats(state);
    q('#end-title').textContent = state.overReason === 'grid' ? '🏆 Grid fully anchored!' : "⏱ Time's up!";
    q('#end-anchor').textContent = state.anchorRevealed
      ? `You found the hidden anchor word: ${state.anchor.word} (+150).`
      : `The hidden anchor word was: ${state.anchor.word} — “${state.anchor.clue}”.`;
    q('#end-score').textContent = String(state.score);
    q('#end-words').textContent = String(state.wordsFound.length);
    q('#end-best').textContent = best ? `${best.word} (+${best.points})` : '—';
    q('#end-combo').textContent = `×${state.bestCombo}`;
    q('#end-acc').textContent = stats.accuracy;
    q('#end-list').innerHTML = state.wordsFound.map((entry) => (
      `<li class="${entry.anchor ? 'anchor-word' : ''}"><b>${entry.word}</b><span>×${entry.combo} · +${entry.points}</span></li>`
    )).join('') || '<li class="empty">No words found this round.</li>';
  }
}
