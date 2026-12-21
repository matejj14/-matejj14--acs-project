/** Main application — ties game logic, storage, and UI together. */

import { Dictionary } from './game/dictionary.js';
import {generatePuzzle, generatePuzzleFromLetters} from './game/puzzle.js';
import { WordValidator } from './game/validation.js';
import { ScoreManager } from './game/scoring.js';
import { HintManager } from './game/hints.js';
import { GameRecord, getReachedLevel, GameStatistics, getLongestWords, addLongestWord } from './storage/statistics.js';
import { getRankLabel } from './game/types.js';
import * as gameView from './ui/game-view.js';
import * as statsView from './ui/statistics-view.js';
import { showToast } from './ui/notifications.js';

// ==================== Application State ====================

let dictionary = new Dictionary();
let puzzle: ReturnType<typeof generatePuzzle> | null = null;
let scoreManager: ScoreManager | null = null;
let validator: WordValidator | null = null;
let currentWord = '';
let isGameActive = false;
let isViewingEndScreen = false;
let hintManager: HintManager | null = null;

// ==================== Dictionary Loading ====================

async function loadDictionary(): Promise<boolean> {
  gameView.showLoading();

  // Try loading from IndexedDB first (handles large data well)
  const indexedDbWords = await Dictionary.loadFromIndexedDb();
  if (indexedDbWords && indexedDbWords.length > 80000) {
    dictionary = new Dictionary();
    await dictionary.loadFromText(indexedDbWords.join('\n'));
    showToast({ message: 'Slovar nalagan iz predpomnilnika ✓', type: 'success' });
    return true;
  }

  // Try loading from localStorage (for smaller cached subsets)
  const storageWords = Dictionary.loadFromStorage();
  if (storageWords && storageWords.length > 0) {
    dictionary = new Dictionary();
    await dictionary.loadFromText(storageWords.join('\n'));
    showToast({ message: 'Slovar nalagan iz predpomnilnika ✓', type: 'success' });
    return true;
  }

  // Load from the bundled data file (sourced from ../dictionary/slovar.txt)
  try {
    const response = await fetch('./data/slovar.txt');
    if (!response.ok) throw new Error('Network error loading dictionary');

    const text = await response.text();
    await dictionary.loadFromText(text);

    // Cache for offline use — prefer IndexedDB as it handles large data better
    try {
      const words = dictionary.getAllWords();
      await Dictionary.saveToIndexedDb(words);
      showToast({ message: 'Slovar nalagan in predpomnilnik ✓', type: 'success' });
    } catch {
      // IndexedDB might be full — save to localStorage as fallback (may truncate)
      try {
        dictionary.saveToStorage();
        showToast({ message: 'Slovar shranjen v predpomnilnik (omejeno)', type: 'info' });
      } catch {
        // Silent fail
      }
    }

    return true;
  } catch (error) {
    console.error('Failed to load dictionary:', error);
    showToast({ message: 'Napaka pri nalaganju slovarja!', type: 'error' });
    gameView.showGame();
    return false;
  }
}

// ==================== Game Management ====================

function createNewPuzzle(): void {
  const words = dictionary.getAllWords();
  puzzle = generatePuzzle(words);
  validator = new WordValidator(new Set(words));
  scoreManager = new ScoreManager(puzzle);
  hintManager = new HintManager(puzzle.validWords, () => scoreManager!.foundWords.keys());
  currentWord = '';
  isGameActive = true;
  isViewingEndScreen = false;

  // Save initial partial state
  savePartialState();

  // Update UI
  gameView.setOfflineBanner(false);
  gameView.showGame();
  gameView.renderHoneycomb(puzzle);
  gameView.renderCurrentWord('');
  gameView.renderScore(0, 'Začetnik', 0);
  gameView.renderFoundWords(scoreManager!.foundWords, puzzle.validWords.length);
  gameView.clearFeedback();
  updateHintUI();

  // Ensure we're on the correct path (not on /statistika)
  if (window.location.pathname !== '/') {
    history.replaceState(null, '', '/');
  }
}

/** Load a saved puzzle from a partial game record and restore the state. */
function loadPartialGame(record: GameRecord): void {
  const words = dictionary.getAllWords();

  try {
    puzzle = generatePuzzleFromLetters(
      words,
      record.lettersList,
      record.puzzleCenter
    );
  } catch (error) {
    console.error('Failed to restore saved puzzle:', error);

    showToast({
      message: 'Shranjene igre ni mogoče obnoviti. Ustvarjena bo nova uganka.',
      type: 'error'
    });

    createNewPuzzle();
    return;
  }

  validator = new WordValidator(new Set(words));
  scoreManager = new ScoreManager(puzzle);
  hintManager = new HintManager(puzzle.validWords, () => scoreManager!.foundWords.keys());
  hintManager.restoreHintCount(record.hintsUsed ?? 0);
  currentWord = '';
  isGameActive = true;
  isViewingEndScreen = false;

  // Restore previously found words.
  if (record.foundWordsList && record.foundWordsList.length > 0) {
    for (const entry of record.foundWordsList) {
      scoreManager.addFoundWord(
        entry.word,
        entry.points,
        entry.isPangram
      );
    }
  }

  // Update the UI.
  gameView.setOfflineBanner(false);
  gameView.showGame();
  gameView.renderHoneycomb(puzzle);
  gameView.renderCurrentWord('');

  const progressPct = scoreManager.progressPercentage;
  const rankLabel = getRankLabel(progressPct);

  gameView.renderScore(
    scoreManager.totalPoints,
    rankLabel,
    progressPct
  );

  gameView.renderFoundWords(
    scoreManager.foundWords,
    puzzle.validWords.length
  );

  gameView.clearFeedback();
  updateHintUI();

  // Make sure the game is visible and the URL is correct.
  setVisibleView('game');

  if (window.location.pathname !== '/') {
    history.replaceState({ view: 'game' }, '', '/');
  }
}

/** Get all pangrams that could possibly be found in the current puzzle. */
function getAllPossiblePangrams(): string[] {
  if (!puzzle) return [];
  // All valid words using all 7 letters exactly once
  const pangrams: string[] = [];
  for (const w of puzzle.validWords) {
    const uniqueChars = new Set(w);
    if (uniqueChars.size === puzzle.letterSet.size && w.length >= 7) {
      pangrams.push(w);
    }
  }
  return pangrams.sort((a, b) => a.localeCompare(b));
}

function savePartialState(): void {
  if (!puzzle || !scoreManager) return;
  const foundWordsList = Array.from(scoreManager.foundWords.entries()).map(([_word, entry]) => ({
    word: entry.word,
    points: entry.points,
    isPangram: entry.isPangram,
  }));
  GameStatistics.savePartial({
    puzzleCenter: puzzle.centerChar,
    lettersList: puzzle.lettersList,
    foundWords: scoreManager.foundWords.size,
    totalWords: puzzle.validWords.length,
    score: scoreManager.totalPoints,
    maxPossibleScore: scoreManager.maxPossibleScore(),
    pangramsFound: scoreManager.pangramCount,
    hintsUsed: hintManager?.hintsUsed ?? 0,
    foundWordsList,
  });
}

function submitWord(): void {
  if (!isGameActive || !puzzle || !validator) return;

  const trimmedWord = currentWord.trim();
  if (trimmedWord.length === 0) return;

  // Check duplicate
  if (scoreManager!.foundWords.has(trimmedWord.toLowerCase())) {
    gameView.showFeedback('To besedo si že našel!', 'error');
    currentWord = '';
    gameView.renderCurrentWord(currentWord);
    return;
  }

  const result = validator.validate(trimmedWord, puzzle);

  if (!result.valid) {
    gameView.showFeedback(result.errorMessage!, 'error');
    currentWord = '';
    gameView.renderCurrentWord(currentWord);
    return;
  }

  // Valid word found
  scoreManager!.addFoundWord(result.word, result.points!, result.isPangram);

  // If the user just found the word that is currently hinted, clear the hint.
  if (hintManager && hintManager.clearIfTargetFound(result.word)) {
    updateHintUI();
  }

  if (result.isPangram) {
    gameView.showFeedback(
      `★ PANGRAM! "${trimmedWord}" — ${result.points} točk (+7 bonus)!`,
      'pangram',
    );
  } else {
    const is4Letter = result.word.length === 4;
    const suffix = is4Letter ? 'točka' : 'točk';
    gameView.showFeedback(
      `✓ "${trimmedWord}" — ${result.points} ${suffix}`,
      'success',
    );
  }

  // Update UI
  currentWord = '';
  const progressPct = scoreManager!.progressPercentage;
  const rankLabel = getRankLabel(progressPct);
  gameView.renderScore(
    scoreManager!.totalPoints,
    rankLabel,
    progressPct,
  );
  gameView.renderFoundWords(scoreManager!.foundWords, puzzle.validWords.length);

  // Save partial state after every word submission
  savePartialState();
}

function deleteLastChar(): void {
  if (currentWord.length > 0) {
    currentWord = currentWord.slice(0, -1);
    gameView.renderCurrentWord(currentWord);
  }
}

function handleLetterClick(letter: string): void {
  if (!isGameActive) return;
  currentWord += letter.toLowerCase();
  gameView.renderCurrentWord(currentWord);
}

function showEndScreen(): void {
  if (!puzzle || !scoreManager) return;
  isGameActive = false;
  isViewingEndScreen = true;

  // Mark the partial game as completed and save final state
  GameStatistics.completeGameWithStats({
    foundWords: scoreManager.foundWords.size,
    totalWords: puzzle.validWords.length,
    score: scoreManager.totalPoints,
    maxPossibleScore: scoreManager.maxPossibleScore(),
    pangramsFound: scoreManager.pangramCount,
    hintsUsed: hintManager?.hintsUsed ?? 0,
  });

  // Clear any active hint when the game ends.
  if (hintManager) hintManager.clear();
  updateHintUI();

  // Track longest words from this game
  for (const word of scoreManager.foundWords.keys()) {
    addLongestWord(word);
  }

  const level = getReachedLevel(scoreManager.progressPercentage);

  gameView.renderEndScreen(
    scoreManager.totalPoints,
    scoreManager.foundWords,
    puzzle.validWords.length,
    scoreManager.maxPossibleScore(),
    level,
    getAllPossiblePangrams(),
  );
  gameView.showEnd();
}

/** Prikaže izbrani zaslon in skrije drugega. */
function setVisibleView(view: 'game' | 'stats'): void {
  const gameContainer = document.getElementById('app');
  const statsContainer = document.getElementById('statsContainer');

  if (gameContainer) {
    gameContainer.style.display = view === 'game' ? 'block' : 'none';
  }

  if (statsContainer) {
    statsContainer.style.display = view === 'stats' ? 'block' : 'none';
  }
}

/** Calculate total pangrams found across all completed games. */
function getTotalPangramsFound(): number {
  return GameStatistics.loadAllHistory()
    .filter(r => r.completed)
    .reduce((sum, r) => sum + (r.pangramsFound || 0), 0);
}

/** Izriše statistiko brez spreminjanja URL-ja. */
function renderStatsView(): void {
  const totalGames = GameStatistics.getTotalGamesPlayed();
  const avgWordsPct = GameStatistics.getAverageWordsFoundPct();
  const avgProgressPct = GameStatistics.getAverageProgressPct();

  statsView.build();
  statsView.renderOverview(totalGames, avgWordsPct, avgProgressPct, getTotalPangramsFound());
  statsView.renderHistory(GameStatistics.loadAllHistory());
  // Also render the top 10 longest words
  const longestWords = getLongestWords();
  statsView.renderLongestWords(longestWords);
}

function showStats(): void {
  history.pushState({ view: 'stats' }, '', '/statistika');

  setVisibleView('stats');
  renderStatsView();
}

/** Switch from stats view back to the game view. */
export function goToGame(): void {
  isGameActive = true;
  isViewingEndScreen = false;

  // Hide stats, show game container
  setVisibleView('game');
  gameView.showLoading();
  gameView.showGame();

  // Navigate to /
  history.pushState({ view: 'game' }, '', '/');

  // Start or resume the game
  const partial = GameStatistics.findPartialGame();
  if (partial) {
    loadPartialGame(partial);
    showToast({ message: 'Nadaljuješ s shranjeno igro.', type: 'info' });
  } else {
    createNewPuzzle();
  }
}

/** Continue a previous game with its saved progress. */
export function continueGame(record: GameRecord): void {
  history.pushState({ view: 'game' }, '', '/');
  setVisibleView('game');

  gameView.showLoading();

  const words = dictionary.getAllWords();

  try {
    puzzle = generatePuzzleFromLetters(
      words,
      record.lettersList,
      record.puzzleCenter
    );
  } catch (error) {
    console.error('Failed to restore puzzle:', error);

    showToast({
      message: 'Te igre ni mogoče obnoviti.',
      type: 'error'
    });

    createNewPuzzle();
    return;
  }

  validator = new WordValidator(new Set(words));
  scoreManager = new ScoreManager(puzzle);
  hintManager = new HintManager(puzzle.validWords, () => scoreManager!.foundWords.keys());
  hintManager.restoreHintCount(record.hintsUsed ?? 0);

  currentWord = '';
  isGameActive = true;
  isViewingEndScreen = false;

  // Restore previously found words and points.
  if (record.foundWordsList) {
    for (const entry of record.foundWordsList) {
      scoreManager.addFoundWord(
        entry.word,
        entry.points,
        entry.isPangram
      );
    }
  }

  // Calculate restored progress.
  const progressPct = scoreManager.progressPercentage;
  const rankLabel = getRankLabel(progressPct);

  // Update the game screen.
  gameView.setOfflineBanner(false);
  gameView.showGame();

  gameView.renderHoneycomb(puzzle);
  gameView.renderCurrentWord('');

  gameView.renderScore(
    scoreManager.totalPoints,
    rankLabel,
    progressPct
  );

  gameView.renderFoundWords(
    scoreManager.foundWords,
    puzzle.validWords.length
  );

  gameView.clearFeedback();
  updateHintUI();

  // Save the restored game state.
  savePartialState();
}

function resumeGameByDate(dateStr: string): void {
  // Match by date part (YYYY-MM-DD) to be URL-safe and avoid issues with special chars in ISO timestamps
  const datePart = decodeURIComponent(dateStr);
  const partialGame = GameStatistics.loadAllHistory().find((r: GameRecord) => {
    const rDate = new Date(r.date).toISOString().split('T')[0];
    return rDate === datePart;
  });
  if (partialGame) {
    // Hide stats, show game container
    setVisibleView('game');
    gameView.showGame();
    loadPartialGame(partialGame);
    showToast({ message: 'Nadaljuješ s shranjeno igro.', type: 'info' });
  } else {
    showToast({ message: 'Ni mogoče najti shranjene igre.', type: 'error' });
    // Fallback: go to game
    setVisibleView('game');
    gameView.showGame();
    history.pushState({ view: 'game' }, '', '/');
    if (!isGameActive || !puzzle) {
      createNewPuzzle();
    }
  }
}

// ==================== Hint Handlers ====================

/** Keep the hint UI in sync with the current hint state. */
function updateHintUI(): void {
  if (!hintManager || !isGameActive || isViewingEndScreen) {
    gameView.renderHint(null, 'Namig', false, false);
    return;
  }
  const hasTarget = hintManager.activeTarget !== null;
  const label = hasTarget ? 'Dodatni namig' : 'Namig';
  const hintEnabled = !hasTarget || hintManager.canRevealAdditional;
  gameView.renderHint(hintManager.pattern, label, hintEnabled, hasTarget);
}

/** Primary hint button: requests a first hint or reveals one additional letter. */
function handleHintClick(): void {
  if (!isGameActive || isViewingEndScreen || !hintManager) return;

  const hasTarget = hintManager.activeTarget !== null;
  const result = hasTarget
    ? hintManager.revealAdditional()
    : hintManager.requestHint();

  if (!result) {
    gameView.showFeedback(
      hasTarget ? 'Več namigov za to besedo ni možnih.' : 'Vse možne besede so že najdene!',
      'error',
    );
    return;
  }

  updateHintUI();
  savePartialState();
}

/** "Zamenjaj namig" button: replace the current hint target with another one. */
function handleReplaceHintClick(): void {
  if (!isGameActive || isViewingEndScreen || !hintManager) return;

  const result = hintManager.replaceHint();
  if (!result) {
    gameView.showFeedback('Ni drugih besed za namig.', 'error');
    return;
  }

  updateHintUI();
  savePartialState();
}

// ==================== Keyboard Handler ====================

function handleKeyboardInput(event: KeyboardEvent): void {
  if (!isGameActive || isViewingEndScreen) return;

  const key = event.key;

  if (key === 'Enter') {
    event.preventDefault();
    submitWord();
    return;
  }

  if (key === 'Backspace') {
    event.preventDefault();
    deleteLastChar();
    return;
  }

  if (key === 'Escape') {
    currentWord = '';
    gameView.renderCurrentWord(currentWord);
    return;
  }

  // Accept single letters (including Slovenian č, š, ž)
  if (key.length === 1 && /^[a-zčšž]$/.test(key.toLowerCase())) {
    currentWord += key.toLowerCase();
    gameView.renderCurrentWord(currentWord);
  }
}

// ==================== Online/Offline Detection ====================

function setupOnlineDetection(): void {
  function updateStatus(): void {
    const online = navigator.onLine;
    if (!online && dictionary.isLoaded) {
      gameView.setOfflineBanner(true);
    } else if (online) {
      gameView.setOfflineBanner(false);
    }
  }

  window.addEventListener('online', updateStatus);
  window.addEventListener('offline', updateStatus);
}

// ==================== Path-based Routing ====================

/** Determine current view from the URL path. */
function getCurrentView(): 'game' | 'stats' {
  const path = window.location.pathname;
  if (path === '/statistika') return 'stats';
  return 'game';
}

/** Check if the path is a resume route like /resume:DATE */
function getResumeDate(): string | null {
  const path = window.location.pathname;
  if (path.startsWith('/resume:')) {
    return decodeURIComponent(path.slice(8));
  }
  return null;
}

/** Toggle between game and stats containers based on current path. */
function handlePathChange(): void {
  // Check for resume route first
  const resumeDate = getResumeDate();
  if (resumeDate) {
    resumeGameByDate(resumeDate);
    return;
  }

  const view = getCurrentView();

    if (view === 'stats') {
      setVisibleView('stats');
      renderStatsView();
    } else {
      setVisibleView('game');

    // Default to game view — check for partial games first
    if (isGameActive && !isViewingEndScreen) {
      // Already on a game — just make sure the game screen is visible
      gameView.showGame();
      return;
    }
    const partial = GameStatistics.findPartialGame();
    if (partial) {
      loadPartialGame(partial);
      showToast({ message: 'Nadaljuješ s shranjeno igro.', type: 'info' });
    } else {
      createNewPuzzle();
    }
    gameView.showGame();
  }
}

// ==================== Initialization ====================

async function initApp(): Promise<void> {
  const containerEl = document.getElementById('app');
  if (!containerEl) {
    console.error('#app element not found!');
    return;
  }

  const statsContainerEl = document.getElementById('statsContainer');
  if (statsContainerEl) {
    // Initialize UI modules with their respective containers
    gameView.init(containerEl);
    statsView.init(statsContainerEl);
  } else {
    // Fallback: use same container for both
    gameView.init(containerEl);
    statsView.init(containerEl);
  }

  // Setup callbacks for game view letter buttons
  gameView.setCallbacks({
    onLetterClick: handleLetterClick,
    onSubmit: submitWord,
    onDelete: deleteLastChar,
    onNewGame: createNewPuzzle,
    onEndGame: showEndScreen,
    onStats: showStats,
    onHint: handleHintClick,
    onReplaceHint: handleReplaceHintClick,
  });

  // Set up navigation callbacks for stats view
  statsView.setOnBackToGame(goToGame);

  // Setup callback for resuming a partial game from stats view
  const resumePartial = (date: string) => {
    // Use YYYY-MM-DD part only — URL-safe and matches our find logic
    const datePart = new Date(date).toISOString().split('T')[0];
    history.pushState({ resume: datePart }, '', `/resume:${encodeURIComponent(datePart)}`);
    handlePathChange();
  };
  statsView.setResumeCallback(resumePartial);

  // Setup callback for continuing a completed game from stats view
  statsView.setContinueCallback((record: GameRecord) => {
    if (record.completed) {
      // Completed game: start a fresh game with the same letters.
      continueGame(record);
    } else {
      // Partial game: restore the previous game and its found words.
      history.pushState({ view: 'game' }, '', '/');
      setVisibleView('game');
      loadPartialGame(record);

      showToast({
        message: 'Nadaljuješ s shranjeno igro.',
        type: 'info'
      });
    }
  });

  // Setup keyboard event handler
  document.addEventListener('keydown', handleKeyboardInput);

  // Online/offline detection
  setupOnlineDetection();

  // Listen for path changes (back/forward buttons)
  window.addEventListener('popstate', () => {
    handlePathChange();
  });

  // Load dictionary and start the game
  const loaded = await loadDictionary();
  if (loaded) {
    handlePathChange(); // Check initial path
  } else {
    // If dictionary fails to load, show an error message in the container
    containerEl.innerHTML = `
      <div style="text-align: center; padding: var(--spacing-xl);">
        <h2>Napaka</h2>
        <p>Ni mogoče naložiti slovarja. Preveri svojo internetno povezavo in osveži stran.</p>
        <button onclick="location.reload()" style="margin-top: var(--spacing-lg); padding: var(--spacing-sm) var(--spacing-lg); border-radius: var(--radius-md); border: 2px solid var(--color-border); background: var(--color-surface); font-size: 1rem; cursor: pointer;">
          Osveži stran
        </button>
      </div>
    `;
  }
}

// Start the app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
