/** Game view — manages rendering of the main game screen. */

import { Puzzle, FoundWordEntry } from '../game/types.js';

// DOM element references (set by init)
let container: HTMLElement;
let honeycombContainer: HTMLElement;
let currentWordDisplay: HTMLElement;
let foundWordsList: HTMLElement;
let scoreValue: HTMLElement;
let rankLabelEl: HTMLElement | null;
let feedbackArea: HTMLElement;

// Cache for multi-column found-words layout
let colCountCache: number | null = null;
let _colWordCount = 0;

export type GameViewCallbacks = {
  onLetterClick: (letter: string) => void;
  onSubmit: () => void;
  onDelete: () => void;
  onNewGame: () => void;
  onEndGame: () => void;
  onStats: () => void;
  onHint: () => void;
  onReplaceHint: () => void;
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

        <!-- Hint row: pattern display + hint buttons -->
        <div class="hint-row" id="hintRow">
          <div class="hint-display" id="hintDisplay" style="display:none;"></div>
          <div class="hint-buttons">
            <button class="btn hint-btn" id="hintBtn" data-action="hint">Namig</button>
            <button class="btn hint-btn" id="replaceHintBtn" data-action="replace-hint" disabled>Zamenjaj namig</button>
          </div>
        </div>
      </div>

      <div class="game-panel-right">
        <!-- Score above rank indicator -->
        <div class="score-header">
          <span class="score-label">Točke</span>
          <span class="score-value" id="scoreValue">0</span>
        </div>

        <!-- Rank label on the left, connected dots on the right -->
        <div class="rank-row">
          <span class="rank-label" id="rankLabel">Začetnik</span>
          <div class="dots-container" id="progressDots"></div>
        </div>

        <!-- Found words list -->
        <div class="found-section">
          <div class="found-header">Najdene besede (<span class="found-current" id="foundCount">0</span>/<span class="found-total" id="foundTotal">0</span>)</div>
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
      <div id="endLevelInfo"></div>
      <div class="end-score-val" id="endScore"></div>

      <div class="end-stats-grid">
        <div class="stat-box"><div class="val" id="endFoundCount">0</div><div class="lbl">Najdene besede</div></div>
        <div class="stat-box"><div class="val" id="endPangramCount">0</div><div class="lbl">Pangrami</div></div>
        <div class="stat-box"><div class="val" id="endMaxWords">0</div><div class="lbl">Skupaj besed</div></div>
        <div class="stat-box"><div class="val" id="endMaxScore"></div><div class="lbl">Maks. točke</div></div>
      </div>

      <!-- All possible pangrams and discovered ones -->
      <h3 class="end-section-title">Pangrami</h3>
      <div id="pangramSection"></div>

      <h3 class="end-group-title">Besede po dolžini</h3>
      <div id="endWordGroups"></div>

      <div class="action-buttons" style="margin-top:var(--spacing-lg);">
        <button class="btn primary" data-action2="new-game">🔄 Nova uganka</button>
      </div>
    </div>
  `;

  honeycombContainer = document.getElementById('honeycombContainer')! as HTMLElement;
  currentWordDisplay = document.getElementById('currentWordDisplay')! as HTMLElement;
  foundWordsList   = document.getElementById('foundWordsList')! as HTMLElement;
  scoreValue       = document.getElementById('scoreValue')! as HTMLElement;
  rankLabelEl      = document.getElementById('rankLabel')! as HTMLElement | null;
  feedbackArea     = document.getElementById('feedbackArea')! as HTMLElement;

  // End-screen references (used from main.ts)
  (window as any).__endScreenElements = {
    score:        document.getElementById('endScore')!,
    foundCount:   document.getElementById('endFoundCount')!,
    pangramCount: document.getElementById('endPangramCount')!,
    maxWords:     document.getElementById('endMaxWords')!,
    maxScore:     document.getElementById('endMaxScore')!,
    wordGroups:   document.getElementById('endWordGroups')!,
    levelInfo:    document.getElementById('endLevelInfo'),
    pangramSection: document.getElementById('pangramSection'),
  };

  // Action buttons
  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const a = target.getAttribute('data-action');
    const a2 = target.getAttribute('data-action2');
    if (a === 'new-game' && callbacks?.onNewGame) callbacks.onNewGame();
    else if (a === 'stats'  && callbacks?.onStats)  callbacks.onStats();
    else if (a === 'end-game' && callbacks?.onEndGame) callbacks.onEndGame();
    else if (a === 'hint' && callbacks?.onHint) callbacks.onHint();
    else if (a === 'replace-hint' && callbacks?.onReplaceHint) callbacks.onReplaceHint();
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

/** Render honeycomb — proper hexagonal cluster with center letter surrounded by 6 others. */
export function renderHoneycomb(puzzle: Puzzle): void {
  honeycombContainer.innerHTML = '';

  const n = puzzle.letterSet.size; // should be 7
  if (n === 0) return;

  // Position center letter first, then place remaining 6 in a hexagon around it.
  const isCenter = (ch: string) => ch === puzzle.centerChar;

  // Determine which letters are "center" and which are "outer"
  const outerLetters: string[] = [];
  for (const ch of puzzle.lettersList) {
    if (!isCenter(ch)) outerLetters.push(ch);
  }

  // Sort outer letters alphabetically for consistent layout
  outerLetters.sort();

  // Place center letter at the center
  const centerEl = document.createElement('button');
  centerEl.className = 'honeycomb-letter center';
  centerEl.textContent = puzzle.centerChar;
  centerEl.setAttribute('data-letter', puzzle.centerChar);
  centerEl.setAttribute('aria-label', `Črka ${puzzle.centerChar} — obvezna črka`);
  centerEl.style.position = 'absolute';
  centerEl.style.left = '50%';
  centerEl.style.top = '50%';
  centerEl.style.transform = 'translate(-50%, -50%)';
  centerEl.addEventListener('click', () => { if (callbacks?.onLetterClick) callbacks.onLetterClick(puzzle.centerChar); });
  honeycombContainer.appendChild(centerEl);

  // Place 6 outer letters in a hexagon around the center
  const radius = 72; // px from center — tight enough to look connected but no overlap
  for (let i = 0; i < n - 1 && i < outerLetters.length; i++) {
    const ch = outerLetters[i];
    // Hexagon: start at top (-90°) and go clockwise in 60° increments
    const angleDeg = (i * 60) - 90;
    const angleRad = (angleDeg * Math.PI) / 180;
    const cx = `calc(50% + ${Math.cos(angleRad).toFixed(4)} * ${radius}px)`;
    const cy = `calc(50% + ${Math.sin(angleRad).toFixed(4)} * ${radius}px)`;

    const letterEl = document.createElement('button');
    letterEl.className = 'honeycomb-letter';
    letterEl.textContent = ch;
    letterEl.setAttribute('data-letter', ch);
    letterEl.setAttribute('aria-label', `Črka ${ch}`);
    letterEl.style.position = 'absolute';
    letterEl.style.left = cx;
    letterEl.style.top = cy;
    letterEl.style.transform = 'translate(-50%, -50%)';
    letterEl.addEventListener('click', () => { if (callbacks?.onLetterClick) callbacks.onLetterClick(ch); });
    honeycombContainer.appendChild(letterEl);
  }
}

export function renderCurrentWord(word: string): void {
  currentWordDisplay.innerHTML = word.length > 0
    ? `<span class="word-text">${escapeHtml(word)}</span>`
    : '<span class="placeholder">Vnesi besedo...</span>';
}

export function renderFoundWords(foundWords: Map<string, FoundWordEntry>, totalAvailable: number): void {
  const count = foundWords.size;

  // Update the header with "NAJDENE BESEDE (X/Y)"
  const currentEl = document.getElementById('foundCount') as HTMLElement | null;
  if (currentEl) currentEl.textContent = String(count);
  const totalEl = document.getElementById('foundTotal') as HTMLElement | null;
  if (totalEl) totalEl.textContent = String(totalAvailable);

  foundWordsList.innerHTML = '';
  if (count === 0) {
    foundWordsList.innerHTML = '<span style="color:var(--color-text-light)">Še ni najdenih besed</span>';
    colCountCache = null;
    _colWordCount = 0;
    return;
  }

  // Determine number of columns based on word count
  let colCount: number;
  if (colCountCache !== null && _colWordCount === count) {
    colCount = colCountCache;
  } else {
    if (count <= 15) colCount = 1;
    else if (count <= 30) colCount = 2;
    else if (count <= 50) colCount = 3;
    else colCount = 4;
    colCountCache = colCount;
    _colWordCount = count;

    // Apply column styles dynamically
    foundWordsList.style.display = 'none';
    foundWordsList.style.columnCount = String(colCount);
    foundWordsList.style.columnGap = '6px';
    foundWordsList.style.columnFill = 'balance';
    foundWordsList.style.display = '';
  }

  // Sort alphabetically and distribute into columns using column-fill balance
  const sortedWords = Array.from(foundWords.keys()).sort((a, b) => a.localeCompare(b));
  for (const word of sortedWords) {
    const entry = foundWords.get(word)!;
    const chip = document.createElement('span');
    chip.className = 'found-chip' + (entry.isPangram ? ' pangram' : '');
    chip.textContent = word + (entry.isPangram ? ' ★' : '');
    chip.title = entry.points + ' točk';
    foundWordsList.appendChild(chip);
  }
}

export function renderScore(score: number, rankLabel?: string, progressPct?: number): void {
  scoreValue.textContent = String(score);
  if (rankLabel)
    renderRank(rankLabel, progressPct ?? score); // pass percentage for dot filling
}

/** Total number of rank stages (for the dots). */
const TOTAL_DOTS = 10;

function renderRank(label: string, progressPct: number): void {
  if (!rankLabelEl) return;
  rankLabelEl.textContent = label;

  const container = document.getElementById('progressDots');
  if (!container) return;

  // Build dots only once
  if (container.children.length === 0) {
    for (let i = 0; i < TOTAL_DOTS; i++) {
      const dot = document.createElement('div');
      dot.className = 'rank-dot';
      container.appendChild(dot);
    }
  }

  // Determine how many dots to fill based on score thresholds (percentages)
  const ranks = [
    { name: 'Začetnik',          threshold: 0   },
    { name: 'Dober začetek',     threshold: 2   },
    { name: 'Napredovanje',      threshold: 5   },
    { name: 'Dobro',            threshold: 8   },
    { name: 'Solidno',          threshold: 15  },
    { name: 'Lepo',             threshold: 25  },
    { name: 'Super',            threshold: 40  },
    { name: 'Neverjetno',       threshold: 50  },
    { name: 'Genialno',         threshold: 70  },
    { name: 'Čebelar',          threshold: 100 },
  ];

  let filledDots = 0;
  for (let i = 0; i < ranks.length; i++) {
    if (progressPct >= ranks[i].threshold) filledDots = i + 1;
  }

  // Update dot classes
  const dots = container.children;
  for (let i = 0; i < TOTAL_DOTS; i++) {
    if (i < filledDots) {
      dots[i].classList.add('filled');
    } else {
      dots[i].classList.remove('filled');
    }
  }
}

export function showFeedback(message: string, type: 'success' | 'error' | 'pangram'): void {
  feedbackArea.innerHTML = `<span class="feedback-msg ${type}">${message}</span>`;
  setTimeout(() => {
    const e = feedbackArea.querySelector('.feedback-msg');
    if (e) { (e as HTMLElement).style.opacity = '0'; (e as HTMLElement).style.transition = 'opacity 0.3s'; }
    setTimeout(() => { if (feedbackArea.querySelector('.feedback-msg')) feedbackArea.innerHTML = ''; }, 300);
  }, 1800);
}

export function clearFeedback(): void { feedbackArea.innerHTML = ''; }

// ==================== Hint rendering ====================

/** Render the hint state: pattern display, "Namig"/"Dodatni namig" label and
 * the enabled states of the two hint buttons.
 * @param pattern  current hint pattern (e.g. "K___") or null when no hint is active.
 * @param hintButtonLabel  label for the primary hint button.
 * @param hintButtonEnabled  whether the primary hint button is clickable.
 * @param replaceEnabled  whether "Zamenjaj namig" should be clickable. */
export function renderHint(pattern: string | null, hintButtonLabel: string, hintButtonEnabled: boolean, replaceEnabled: boolean): void {
  const displayEl = document.getElementById('hintDisplay');
  const hintBtn = document.getElementById('hintBtn') as HTMLButtonElement | null;
  const replaceBtn = document.getElementById('replaceHintBtn') as HTMLButtonElement | null;

  if (displayEl) {
    if (pattern) {
      displayEl.textContent = pattern;
      displayEl.style.display = '';
    } else {
      displayEl.textContent = '';
      displayEl.style.display = 'none';
    }
  }
  if (hintBtn) hintBtn.textContent = hintButtonLabel;
  if (hintBtn) hintBtn.disabled = !hintButtonEnabled;
  if (replaceBtn) replaceBtn.disabled = !replaceEnabled;
}

/** Render end-of-game summary. */
export function renderEndScreen(
  score: number,
  foundWords: Map<string, FoundWordEntry>,
  maxWords: number,
  maxScore: number,
  levelReached?: string,
  allPangrams?: string[],
): void {
  const es = (window as any).__endScreenElements;
  if (!es) return;

  const pangrams = Array.from(foundWords.values()).filter(w => w.isPangram).length;
  (es.score        as HTMLElement).textContent = String(score);
  (es.foundCount   as HTMLElement).textContent = String(foundWords.size);
  (es.pangramCount as HTMLElement).textContent = String(pangrams);
  (es.maxWords     as HTMLElement).textContent = String(maxWords);
  (es.maxScore     as HTMLElement).textContent = String(maxScore);

  // Show level reached
  if (es.levelInfo && levelReached) {
    const pct = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    (es.levelInfo as HTMLElement).innerHTML = `
      <div class="end-level-reached">
        <span>Dosegel/a si raven:</span>
        <strong>${levelReached}</strong> (${pct}% doseženo)
      </div>
    `;
  }

  // Show pangrams section
  if (es.pangramSection && allPangrams) {
    const foundSet = new Set(foundWords.keys());
    let html = '<div class="end-pangram-list">';
    
    // Found pangrams
    html += '<div class="pangram-category"><span class="pangram-label-found">Najdeni pangrami:</span><div class="pangram-chips found-pangrams">';
    for (const w of allPangrams) {
      if (foundSet.has(w)) {
        html += `<span class="end-chip pangram">${w} ★</span>`;
      }
    }
    html += '</div></div>';
    
    // Undiscovered pangrams
    const undiscovered = allPangrams.filter(w => !foundSet.has(w));
    if (undiscovered.length > 0) {
      html += '<div class="pangram-category"><span class="pangram-label-possible">Mogoči pangrami:</span><div class="pangram-chips possible-pangrams">';
      for (const w of undiscovered) {
        html += `<span class="end-chip undiscovered">${w}</span>`;
      }
      html += '</div></div>';
    } else if (undiscovered.length === 0 && allPangrams.length > 0) {
      // All pangrams found!
      const allFound = allPangrams.filter(w => foundSet.has(w)).length;
      if (allFound === allPangrams.length) {
        html += '<div class="pangram-category"><span class="pangram-label-all-found">★ Vsi pangrami najdeni! 🎉</span></div>';
      }
    }
    html += '</div>';
    (es.pangramSection as HTMLElement).innerHTML = html;
  }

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
