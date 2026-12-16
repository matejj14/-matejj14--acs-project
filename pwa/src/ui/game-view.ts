/** Game view — manages rendering of the main game screen. */

import { Puzzle, FoundWordEntry } from '../game/types.js';

// DOM element references (set by init)
let container: HTMLElement;
let honeycombContainer: HTMLElement;
let currentWordDisplay: HTMLElement;
let foundWordsList: HTMLElement;
let scoreValue: HTMLElement;
let progressFill: HTMLDivElement;
let feedbackArea: HTMLElement;

export type GameViewCallbacks = {
  onLetterClick: (letter: string) => void;
  onSubmit: () => void;
  onDelete: () => void;
  onNewGame: () => void;
  onEndGame: () => void;
  onStats: () => void;
};

let callbacks: GameViewCallbacks | null = null;

/** Initialize the game view. Call once before using other methods. */
export function init(containerEl: HTMLElement): void {
  container = containerEl;

  // Build the full DOM structure
  buildStructure();
}

function buildStructure(): void {
  container.innerHTML = `
    <!-- Offline Banner -->
    <div class="offline-banner" id="offlineBanner">
      ⚠ Deluje brez povezave (predpomnjeno)
    </div>

    <!-- Loading Screen -->
    <div class="loading-screen" id="loadingScreen">
      <div class="loading-spinner"></div>
      <div class="loading-text">Nalaganje...</div>
    </div>

    <!-- Game Screen -->
    <div id="gameScreen" style="display: none;">
      <div class="game-header">
        <h1 class="game-title">Slovenska Bocma</h1>
        <p class="game-subtitle">Poišči čim več besed iz sedmih črk!</p>
      </div>

      <!-- Score Bar -->
      <div class="score-bar">
        <span class="score-label">Točke</span>
        <span class="score-value" id="scoreValue">0</span>
        <span class="score-progress" id="progressText"></span>
      </div>

      <!-- Progress Bar -->
      <div class="progress-bar-container">
        <div class="progress-bar-fill" id="progressFill"></div>
      </div>

      <!-- Honeycomb Letters -->
      <div class="honeycomb-container" id="honeycombContainer"></div>

      <!-- Current Word -->
      <div class="current-word-display">
        <span class="current-word" id="currentWordDisplay"></span>
      </div>

      <!-- Feedback -->
      <div class="feedback-area" id="feedbackArea"></div>

      <!-- Found Words -->
      <div class="found-words-container">
        <div class="found-words-header">
          Najdene besede (<span class="found-words-count" id="foundCount">0</span>)
        </div>
        <div class="found-words-list" id="foundWordsList"></div>
      </div>

      <!-- On-screen Keyboard -->
      <div class="keyboard-row" id="keyboardRow"></div>

      <!-- Action Buttons -->
      <div class="action-buttons">
        <button class="action-button" data-action="end-game">⏹ Končaj</button>
        <button class="action-button" data-action="stats">📊 Statistika</button>
        <button class="action-button primary" data-action="new-game">🔄 Nova uganka</button>
      </div>
    </div>

    <!-- End Screen -->
    <div class="end-screen" id="endScreen" style="display: none;">
      <div class="end-summary-header">
        <h2 class="end-summary-title">Konec igre</h2>
        <div class="end-score" id="endScore"></div>
      </div>

      <div class="end-stats">
        <div class="stat-card">
          <div class="stat-value" id="endFoundCount">0</div>
          <div class="stat-label">Najdene besede</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" id="endPangramCount">0</div>
          <div class="stat-label">Pangrami</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" id="endMaxWords">0</div>
          <div class="stat-label">Skupaj besed</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" id="endMaxScore"></div>
          <div class="stat-label">Maks. točke</div>
        </div>
      </div>

      <h3 class="end-section-title">Besede po dolžini</h3>
      <div id="endWordGroups"></div>

      <div class="action-buttons" style="margin-top: var(--spacing-lg);">
        <button class="action-button" data-action2="stats">📊 Statistika</button>
        <button class="action-button primary" data-action2="new-game">🔄 Nova uganka</button>
      </div>
    </div>
  `;

  // Cache references to DOM elements
  honeycombContainer = document.getElementById('honeycombContainer')! as HTMLElement;
  currentWordDisplay = document.getElementById('currentWordDisplay')! as HTMLElement;
  foundWordsList = document.getElementById('foundWordsList')! as HTMLElement;
  scoreValue = document.getElementById('scoreValue')! as HTMLElement;
  progressFill = document.getElementById('progressFill')! as HTMLDivElement;
  feedbackArea = document.getElementById('feedbackArea')! as HTMLElement;

  // End screen element references (stored on window for access from main.ts)
  (window as any).__endScreenElements = {
    score: document.getElementById('endScore')!,
    foundCount: document.getElementById('endFoundCount')!,
    pangramCount: document.getElementById('endPangramCount')!,
    maxWords: document.getElementById('endMaxWords')!,
    maxScore: document.getElementById('endMaxScore')!,
    wordGroups: document.getElementById('endWordGroups')!,
  };

  // Setup action button event listeners using data-action attributes
  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const action = target.getAttribute('data-action');
    const action2 = target.getAttribute('data-action2');

    if (action === 'new-game' && callbacks?.onNewGame) {
      callbacks.onNewGame();
    } else if (action === 'stats' && callbacks?.onStats) {
      callbacks.onStats();
    } else if (action === 'end-game' && callbacks?.onEndGame) {
      callbacks.onEndGame();
    } else if (action2 === 'new-game' && callbacks?.onNewGame) {
      callbacks.onNewGame();
    } else if (action2 === 'stats' && callbacks?.onStats) {
      callbacks.onStats();
    }
  });
}

// ==================== Render Methods ====================

/** Show the loading screen. */
export function showLoading(): void {
  const ls = document.getElementById('loadingScreen') as HTMLElement | null;
  const gs = document.getElementById('gameScreen') as HTMLElement | null;
  const es = document.getElementById('endScreen') as HTMLElement | null;
  if (ls) ls.style.display = 'flex';
  if (gs) gs.style.display = 'none';
  if (es) es.style.display = 'none';
}

/** Show the game screen. */
export function showGame(): void {
  const ls = document.getElementById('loadingScreen') as HTMLElement | null;
  const gs = document.getElementById('gameScreen') as HTMLElement | null;
  const es = document.getElementById('endScreen') as HTMLElement | null;
  if (ls) ls.style.display = 'none';
  if (gs) gs.style.display = 'block';
  if (es) es.style.display = 'none';
}

/** Show the end screen. */
export function showEnd(): void {
  const ls = document.getElementById('loadingScreen') as HTMLElement | null;
  const gs = document.getElementById('gameScreen') as HTMLElement | null;
  const es = document.getElementById('endScreen') as HTMLElement | null;
  if (ls) ls.style.display = 'none';
  if (gs) gs.style.display = 'none';
  if (es) es.style.display = 'block';
}

/** Render the honeycomb letter layout. */
export function renderHoneycomb(puzzle: Puzzle): void {
  honeycombContainer.innerHTML = '';

  // Position letters in a honeycomb pattern (center + ring of 6)
  // Using relative percentages for positions within the container
  const positions: Array<{ rowPct: number; colPct: number }> = [
    { rowPct: 0, colPct: 1 },       // top-left
    { rowPct: 0, colPct: 2.5 },     // top-center
    { rowPct: 0, colPct: 4 },       // top-right
    { rowPct: 1.5, colPct: 0.5 },   // mid-left
    { rowPct: 1.5, colPct: 2 },      // center (center letter)
    { rowPct: 1.5, colPct: 3.5 },   // mid-right
    { rowPct: 3, colPct: 1 },       // bot-left
    { rowPct: 3, colPct: 2.5 },     // bot-center
    { rowPct: 3, colPct: 4 },       // bot-right
  ];

  for (let i = 0; i < puzzle.letterSet.size && i < positions.length; i++) {
    const ch = puzzle.lettersList[i];
    const isCenter = ch === puzzle.centerChar;

    const letterEl = document.createElement('button');
    letterEl.className = 'key-button' + (isCenter ? ' center-key' : '');
    letterEl.textContent = ch;
    letterEl.setAttribute('data-letter', ch);
    letterEl.setAttribute('aria-label', `Črka ${ch}${isCenter ? ' — obvezna črka' : ''}`);

    const pos = positions[i];
    if (pos) {
      (letterEl.style as any).top = `${(pos.rowPct / 4) * 100}%`;
      (letterEl.style as any).left = `${(pos.colPct / 5) * 80}%`;
    }

    (letterEl.style as any).position = 'absolute';
    (letterEl.style as any).transform = 'translate(-50%, -50%)';

    letterEl.addEventListener('click', () => {
      if (callbacks?.onLetterClick) callbacks.onLetterClick(ch);
    });

    honeycombContainer.appendChild(letterEl);
  }
}

/** Render the current word being typed. */
export function renderCurrentWord(word: string): void {
  if (word.length > 0) {
    currentWordDisplay.innerHTML = `<span class="current-word">${escapeHtml(word)}</span>`;
  } else {
    currentWordDisplay.innerHTML =
      '<span class="current-word-placeholder">Vnesi besedo...</span>';
  }
}

/** Render the found words list. */
export function renderFoundWords(
  foundWords: Map<string, FoundWordEntry>,
): void {
  const count = foundWords.size;

  // Update count
  const countEl = document.getElementById('foundCount') as HTMLElement | null;
  if (countEl) countEl.textContent = String(count);

  // Render chips
  foundWordsList.innerHTML = '';

  const sortedWords = Array.from(foundWords.keys()).sort();

  for (const word of sortedWords) {
    const entry = foundWords.get(word)!;
    const chip = document.createElement('span');
    chip.className = 'found-word-chip' + (entry.isPangram ? ' pangram' : '');
    chip.textContent = word + (entry.isPangram ? ' ★' : '');
    chip.title = entry.points + ' točk';
    foundWordsList.appendChild(chip);
  }

  if (count === 0) {
    foundWordsList.innerHTML = '<span style="color: var(--color-hint);">Še ni najdenih besed</span>';
  }
}

/** Render the score. */
export function renderScore(score: number, progressRatio?: { found: number; total: number }): void {
  scoreValue.textContent = String(score);

  if (progressRatio) {
    const textEl = document.getElementById('progressText') as HTMLElement | null;
    if (textEl) {
      textEl.textContent = `${progressRatio.found}/${progressRatio.total}`;
    }
  }
}

/** Render the progress bar. */
export function renderProgress(percentage: number): void {
  progressFill.style.width = `${Math.min(100, Math.max(0, percentage))}%`;
}

/** Show a feedback message. */
export function showFeedback(message: string, type: 'success' | 'error' | 'pangram'): void {
  feedbackArea.innerHTML = `<span class="feedback-message ${type} fade-in">${message}</span>`;

  // Clear after delay
  setTimeout(() => {
    const el = feedbackArea.querySelector('.feedback-message');
    if (el) {
      (el as HTMLElement).style.opacity = '0';
      (el as HTMLElement).style.transition = 'opacity 0.3s ease';
      setTimeout(() => {
        if (el.parentNode) feedbackArea.innerHTML = '';
      }, 300);
    }
  }, 1800);
}

/** Clear feedback. */
export function clearFeedback(): void {
  feedbackArea.innerHTML = '';
}

/** Render the end-of-game summary. */
export function renderEndScreen(
  score: number,
  foundWords: Map<string, FoundWordEntry>,
  maxWords: number,
  maxScore: number,
): void {
  const es = (window as any).__endScreenElements;

  if (!es) return;

  // Stats
  const pangrams = Array.from(foundWords.values()).filter((w) => w.isPangram).length;

  (es.score as HTMLElement).textContent = String(score);
  (es.foundCount as HTMLElement).textContent = String(foundWords.size);
  (es.pangramCount as HTMLElement).textContent = String(pangrams);
  (es.maxWords as HTMLElement).textContent = String(maxWords);
  (es.maxScore as HTMLElement).textContent = String(maxScore);

  // Word groups by length
  const groups = new Map<number, Array<{ word: string; pangram: boolean }>>();
  for (const [word, entry] of foundWords) {
    const group = groups.get(entry.length) || [];
    group.push({ word, pangram: entry.isPangram });
    groups.set(entry.length, group);
  }

  (es.wordGroups as HTMLElement).innerHTML = '';
  for (const length of Array.from(groups.keys()).sort()) {
    const words = groups.get(length)!;
    words.sort((a, b) => a.word.localeCompare(b.word));

    const groupEl = document.createElement('div');
    groupEl.className = 'end-word-group';

    const header = document.createElement('div');
    header.className = 'end-word-group-header';
    header.textContent = `${words[0].word.length} črke — ${words.length} besed`;
    groupEl.appendChild(header);

    const wordList = document.createElement('div');
    wordList.className = 'end-word-list';

    for (const { word, pangram } of words) {
      const chip = document.createElement('span');
      chip.className = 'end-word-chip' + (pangram ? ' pangram' : '');
      chip.textContent = word + (pangram ? ' ★' : '');
      wordList.appendChild(chip);
    }

    groupEl.appendChild(wordList);
    (es.wordGroups as HTMLElement).appendChild(groupEl);
  }
}

/** Show/hide offline banner. */
export function setOfflineBanner(visible: boolean): void {
  const offlineBanner = document.getElementById('offlineBanner');
  if (offlineBanner) {
    visible ? offlineBanner.classList.add('visible') : offlineBanner.classList.remove('visible');
  }
}

/** Register callback handlers. */
export function setCallbacks(cb: GameViewCallbacks): void {
  callbacks = cb;
}

// ==================== Utility ====================

function escapeHtml(str: string): string {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
