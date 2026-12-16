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
  buildStructure();
}

function buildStructure(): void {
  container.innerHTML = `
    <div class="offline-banner" id="offlineBanner">⚠ Deluje brez povezave</div>

    <!-- Loading Screen -->
    <div class="loading-screen" id="loadingScreen" style="display:none;">
      <div class="loading-spinner"></div>
      <div class="loading-text">Nalaganje...</div>
    </div>

    <!-- LEFT + RIGHT SPLIT GAME SCREEN -->
    <div id="gameScreen">
      <div class="game-panel-left">
        <h1 class="game-title">Slovenian Spelling Bee</h1>

        <!-- Honeycomb: 7 letters in tight cluster centered under title -->
        <div class="honeycomb-wrapper" id="honeycombContainer"></div>

        <!-- Input box (shows current word) -->
        <div class="input-box" id="currentWordDisplay">
          <span class="placeholder">Vnesi besedo...</span>
        </div>

        <!-- Feedback message -->
        <div class="feedback-area" id="feedbackArea"></div>
      </div>

      <div class="game-panel-right">
        <div class="score-header">
          <span class="score-label">Točke</span>
          <span class="score-value" id="scoreValue">0</span>
          <span class="score-progress" id="progressText"></span>
        </div>

        <div class="progress-track">
          <div class="progress-fill" id="progressFill"></div>
        </div>

        <div class="found-section">
          <div class="found-header">Najdene besede (<span class="found-count" id="foundCount">0</span>)</div>
          <div class="found-list" id="foundWordsList"></div>
        </div>

        <div class="action-buttons">
          <button class="btn" data-action="end-game">⏹ Končaj</button>
          <button class="btn" data-action="stats">📊 Statistika</button>
          <button class="btn primary" data-action="new-game">🔄 Nova uganka</button>
        </div>
      </div>
    </div>

    <!-- End Screen (full-width centered summary) -->
    <div id="endScreen" style="display:none;">
      <h2 class="end-title">Konec igre</h2>
      <div class="end-score-val" id="endScore"></div>

      <div class="end-stats-grid">
        <div class="stat-box"><div class="val" id="endFoundCount">0</div><div class="lbl">Najdene besede</div></div>
        <div class="stat-box"><div class="val" id="endPangramCount">0</div><div class="lbl">Pangrami</div></div>
        <div class="stat-box"><div class="val" id="endMaxWords">0</div><div class="lbl">Skupaj besed</div></div>
        <div class="stat-box"><div class="val" id="endMaxScore"></div><div class="lbl">Maks. točke</div></div>
      </div>

      <h3 class="end-group-title">Besede po dolžini</h3>
      <div id="endWordGroups"></div>

      <div class="action-buttons" style="margin-top:var(--spacing-lg);">
        <button class="btn" data-action2="stats">📊 Statistika</button>
        <button class="btn primary" data-action2="new-game">🔄 Nova uganka</button>
      </div>
    </div>
  `;

  honeycombContainer = document.getElementById('honeycombContainer')! as HTMLElement;
  currentWordDisplay = document.getElementById('currentWordDisplay')! as HTMLElement;
  foundWordsList   = document.getElementById('foundWordsList')! as HTMLElement;
  scoreValue       = document.getElementById('scoreValue')! as HTMLElement;
  progressFill     = document.getElementById('progressFill')! as HTMLDivElement;
  feedbackArea     = document.getElementById('feedbackArea')! as HTMLElement;

  // End-screen references (used from main.ts)
  (window as any).__endScreenElements = {
    score:        document.getElementById('endScore')!,
    foundCount:   document.getElementById('endFoundCount')!,
    pangramCount: document.getElementById('endPangramCount')!,
    maxWords:     document.getElementById('endMaxWords')!,
    maxScore:     document.getElementById('endMaxScore')!,
    wordGroups:   document.getElementById('endWordGroups')!,
  };

  // Action buttons
  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const a = target.getAttribute('data-action');
    const a2 = target.getAttribute('data-action2');
    if (a === 'new-game' && callbacks?.onNewGame) callbacks.onNewGame();
    else if (a === 'stats'  && callbacks?.onStats)  callbacks.onStats();
    else if (a === 'end-game' && callbacks?.onEndGame) callbacks.onEndGame();
    else if (a2 === 'new-game' && callbacks?.onNewGame) callbacks.onNewGame();
    else if (a2 === 'stats' && callbacks?.onStats) callbacks.onStats();
  });
}

// ==================== Show / hide screens ====================

export function showLoading(): void {
  el('loadingScreen')!.style.display = 'flex';
  el('gameScreen')!.style.display    = 'none';
  el('endScreen')!.style.display     = 'none';
}

export function showGame(): void {
  el('loadingScreen')!.style.display = 'none';
  el('gameScreen')!.style.display    = 'flex';
  el('endScreen')!.style.display     = 'none';
}

export function showEnd(): void {
  el('loadingScreen')!.style.display = 'none';
  el('gameScreen')!.style.display    = 'none';
  el('endScreen')!.style.display     = 'block';
}

// ==================== Render methods ====================

/** Render honeycomb — tight hexagonal cluster centered in the wrapper. */
export function renderHoneycomb(puzzle: Puzzle): void {
  honeycombContainer.innerHTML = '';

  // Hex arrangement (all inside a square container, centre at 50%/50%)
  //          top-left    top-center    top-right
  //      mid-left   [CENTER]        mid-right
  //        bot-left   bot-center       bot-right
  // Spacing is tight: letters are ~70px apart center-to-center.
  // Hard-coded calc offsets (tight hex cluster)
  const cx = '50%', cy = '50%';

  const positions = [
    { x: `calc(${cx} - 42px)`, y: `calc(${cy} - 42px)` },
    { x: cx,                           y: `calc(${cy} - 76px)` },
    { x: `calc(${cx} + 42px)`, y: `calc(${cy} - 42px)` },
    { x: `calc(${cx} - 84px)`, y: `calc(${cy} - 17px)` },
    { x: cx, y: cy },
    { x: `calc(${cx} + 84px)`, y: `calc(${cy} - 17px)` },
    { x: `calc(${cx} - 42px)`, y: cy },
    { x: `calc(${cx} + 42px)`, y: cy },
  ];

  for (let i = 0; i < puzzle.letterSet.size && i < positions.length; i++) {
    const ch   = puzzle.lettersList[i];
    const isC  = ch === puzzle.centerChar;
    const el   = document.createElement('button');
    el.className = 'honeycomb-letter' + (isC ? ' center' : '');
    el.textContent = ch;
    el.setAttribute('data-letter', ch);
    el.setAttribute('aria-label', `Črka ${ch}${isC ? ' — obvezna črka' : ''}`);

    (el.style as any).left  = positions[i].x;
    (el.style as any).top   = positions[i].y;
    el.style.position       = 'absolute';
    el.style.transform      = 'translate(-50%, -50%)';

    el.addEventListener('click', () => { if (callbacks?.onLetterClick) callbacks.onLetterClick(ch); });
    honeycombContainer.appendChild(el);
  }
}

export function renderCurrentWord(word: string): void {
  currentWordDisplay.innerHTML = word.length > 0
    ? `<span class="word-text">${escapeHtml(word)}</span>`
    : '<span class="placeholder">Vnesi besedo...</span>';
}

export function renderFoundWords(foundWords: Map<string, FoundWordEntry>): void {
  const count = foundWords.size;
  const countEl = document.getElementById('foundCount') as HTMLElement | null;
  if (countEl) countEl.textContent = String(count);

  foundWordsList.innerHTML = '';
  if (count === 0) {
    foundWordsList.innerHTML = '<span style="color:var(--color-text-light)">Še ni najdenih besed</span>';
    return;
  }

  for (const word of Array.from(foundWords.keys()).sort()) {
    const entry = foundWords.get(word)!;
    const chip = document.createElement('span');
    chip.className = 'found-chip' + (entry.isPangram ? ' pangram' : '');
    chip.textContent = word + (entry.isPangram ? ' ★' : '');
    chip.title = entry.points + ' točk';
    foundWordsList.appendChild(chip);
  }
}

export function renderScore(score: number, progressRatio?: { found: number; total: number }): void {
  scoreValue.textContent = String(score);
  if (progressRatio) {
    const t = document.getElementById('progressText') as HTMLElement | null;
    if (t) t.textContent = `${progressRatio.found}/${progressRatio.total}`;
  }
}

export function renderProgress(percentage: number): void {
  progressFill.style.width = `${Math.max(0, Math.min(100, percentage))}%`;
}

export function showFeedback(message: string, type: 'success' | 'error' | 'pangram'): void {
  feedbackArea.innerHTML = `<span class="feedback-msg ${type}">${message}</span>`;
  setTimeout(() => {
    const el = feedbackArea.querySelector('.feedback-msg');
    if (el) { (el as HTMLElement).style.opacity = '0'; (el as HTMLElement).style.transition = 'opacity 0.3s'; }
    setTimeout(() => { if (feedbackArea.querySelector('.feedback-msg')) feedbackArea.innerHTML = ''; }, 300);
  }, 1800);
}

export function clearFeedback(): void { feedbackArea.innerHTML = ''; }

/** Render end-of-game summary. */
export function renderEndScreen(score: number, foundWords: Map<string, FoundWordEntry>, maxWords: number, maxScore: number): void {
  const es = (window as any).__endScreenElements;
  if (!es) return;

  const pangrams = Array.from(foundWords.values()).filter(w => w.isPangram).length;
  (es.score        as HTMLElement).textContent = String(score);
  (es.foundCount   as HTMLElement).textContent = String(foundWords.size);
  (es.pangramCount as HTMLElement).textContent = String(pangrams);
  (es.maxWords     as HTMLElement).textContent = String(maxWords);
  (es.maxScore     as HTMLElement).textContent = String(maxScore);

  // Group by length
  const groups = new Map<number, Array<{ word: string; pangram: boolean }>>();
  for (const [word, entry] of foundWords) {
    let g = groups.get(entry.length);
    if (!g) { g = []; groups.set(entry.length, g); }
    g.push({ word, pangram: entry.isPangram });
    groups.set(entry.length, g);
  }

  (es.wordGroups as HTMLElement).innerHTML = '';
  for (const len of Array.from(groups.keys()).sort()) {
    const words = groups.get(len)!.sort((a,b) => a.word.localeCompare(b.word));
    const grp = document.createElement('div');
    (grp.style as any).flexWrap = 'wrap';
    grp.className = 'found-list';
    grp.innerHTML = `<span style="padding:2px 8px;font-size:0.8125rem;color:var(--color-text-light)">[${len} črke — ${words.length}]</span>`;
    words.forEach(w => {
      const c = document.createElement('span');
      c.className = 'end-chip' + (w.pangram ? ' pangram' : '');
      c.textContent = w.word + (w.pangram ? ' ★' : '');
      grp.appendChild(c);
    });
    (es.wordGroups as HTMLElement).appendChild(grp);
  }
}

export function setOfflineBanner(visible: boolean): void {
  const b = document.getElementById('offlineBanner');
  if (b) visible ? b.classList.add('visible') : b.classList.remove('visible');
}

export function setCallbacks(cb: GameViewCallbacks): void { callbacks = cb; }

// ==================== Helpers ====================

function escapeHtml(s: string): string { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
function el(id: string): HTMLElement | null { return document.getElementById(id); }
