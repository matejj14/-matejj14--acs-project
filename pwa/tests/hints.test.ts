/** Tests for the hint system: target selection, pattern revealing, replacement,
 * hint clearing, hint-counter increments, persistence and backward compatibility. */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { HintManager } from '../src/game/hints';
import { GameStatistics, GameRecord } from '../src/storage/statistics.js';
import { generatePuzzle } from '../src/game/puzzle';
import * as gameView from '../src/ui/game-view';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DICT_PATH = path.resolve(__dirname, '..', 'public', 'data', 'slovar.txt');
const STORAGE_KEY = 'slovenian-bocma-games';

function loadFullDictionary(): string[] {
  const text = readFileSync(DICT_PATH, 'utf-8');
  return text.split('\n').filter((l) => l.trim().length >= 4).map((w) => w.trim().toLowerCase());
}

/** Simple deterministic RNG helper: returns values from a preset sequence. */
function sequenceRng(values: number[]): () => number {
  let i = 0;
  return () => {
    const v = values[i % values.length];
    i++;
    return v;
  };
}

// ==================== HintManager unit tests ====================

describe('HintManager — target selection', () => {
  const validWords = ['abcd', 'abce', 'abcdef', 'abcde', 'zzzzz'];
  let found: Set<string>;
  let hm: HintManager;

  beforeEach(() => {
    found = new Set<string>();
    hm = new HintManager(validWords, () => found, sequenceRng([0]));
  });

  it('selects only undiscovered words', () => {
    found.add('abcd');
    found.add('abce');
    const eligible = hm.shortestEligibleWords;
    // 'abcd' and 'abce' are found — only 'abcde', 'abcdef', 'zzzz' remain.
    expect(eligible).toContain('abcde');
    expect(eligible).not.toContain('abcd');
    expect(eligible).not.toContain('abce');
  });

  it('never selects an already found word as hint target', () => {
    found.add('abcd');
    const result = hm.requestHint();
    expect(result).not.toBeNull();
    expect(result!.word).toBe('abce'); // shortest undiscovered
    expect(found.has(result!.word)).toBe(false);
  });

  it('selects randomly among the shortest eligible words only', () => {
    // Undiscovered: 'abcd', 'abce' (4 letters) and longer ones.
    // rng=0 picks index 0, rng=0.99 picks the last of the shortest group.
    const hmA = new HintManager(validWords, () => found, sequenceRng([0]));
    const hmB = new HintManager(validWords, () => found, sequenceRng([0.99]));

    const rA = hmA.requestHint()!;
    const rB = hmB.requestHint()!;

    // Both selections must be 4-letter undiscovered words, never longer ones.
    expect(['abcd', 'abce']).toContain(rA.word);
    expect(['abcd', 'abce']).toContain(rB.word);
    expect(rA.word.length).toBe(4);
    expect(rB.word.length).toBe(4);
    // With a 2-element shortest group, both rng extremes hit different words.
    expect(rA.word).not.toBe(rB.word);
  });

  it('never selects a longer word while shorter undiscovered words remain', () => {
    // Over many requests, the target must always be of minimal length.
    for (let i = 0; i < 50; i++) {
      const hmR = new HintManager(validWords, () => found, Math.random);
      const result = hmR.requestHint()!;
      expect(result.word.length).toBe(4); // min length among undiscovered
    }
  });

  it('returns null when all words are found', () => {
    for (const w of validWords) found.add(w);
    expect(hm.requestHint()).toBeNull();
    expect(hm.shortestEligibleWords).toHaveLength(0);
  });
});

describe('HintManager — pattern revealing', () => {
  it('reveals the first letter of the target word', () => {
    const hm = new HintManager(['konj'], () => new Set<string>(), sequenceRng([0]));
    const result = hm.requestHint()!;
    expect(result.word).toBe('konj');
    expect(result.pattern).toBe('K___'.toLowerCase()); // lowercase dictionary words
    expect(result.pattern[0]).toBe('k');
    expect(result.pattern.slice(1)).toBe('___');
  });

  it('reveals exactly one additional hidden letter per additional-hint click', () => {
    const hm = new HintManager(['konj'], () => new Set<string>(), sequenceRng([0.5]));
    hm.requestHint();
    expect(hm.pattern!.slice(1)).toBe('___');

    hm.revealAdditional();
    // exactly one extra letter revealed after one click
    const revealed = hm.pattern!.split('').filter((c) => c !== '_').length;
    expect(revealed).toBe(2);

    hm.revealAdditional();
    const revealed2 = hm.pattern!.split('').filter((c) => c !== '_').length;
    expect(revealed2).toBe(3);
  });

  it('keeps revealed letters in their correct positions', () => {
    const word = 'konj';
    // rng high → reveals toward the end of the word first
    const hm = new HintManager([word], () => new Set<string>(), sequenceRng([0.99]));
    hm.requestHint();
    expect(hm.pattern).toBe('k___');

    // Reveal as much as allowed (the final hidden letter must stay hidden)
    while (hm.canRevealAdditional) hm.revealAdditional();
    const p = hm.pattern!;
    // First letter always correct
    expect(p[0]).toBe('k');
    // Every revealed letter must match the target at that position
    for (let i = 0; i < p.length; i++) {
      if (p[i] !== '_') expect(p[i]).toBe(word[i]);
    }
    // Exactly one underscore always remains hidden
    expect(p.split('').filter((c) => c === '_')).toHaveLength(1);
  });
  it('never reveals the final hidden letter', () => {
    const hm = new HintManager(['konj'], () => new Set<string>(), Math.random);
    hm.requestHint();

    let guard = 0;
    while (hm.canRevealAdditional) {
      hm.revealAdditional();
      expect(++guard).toBeLessThan(100);
    }

    const p = hm.pattern!;
    // Exactly one underscore remains — the final hidden letter.
    expect(p.split('').filter((c) => c === '_')).toHaveLength(1);
    // revealAdditional is now a no-op
    expect(hm.revealAdditional()).toBeNull();
  });

  it('revealAdditional returns null when no hint is active', () => {
    const hm = new HintManager(['konj'], () => new Set<string>());
    expect(hm.revealAdditional()).toBeNull();
  });
});

describe('HintManager — replacing a hint', () => {
  it('replaces the current target with a different eligible word', () => {
    const words = ['abcd', 'abce', 'abcf', 'abcdefgh'];
    const found = new Set<string>();
    const hm = new HintManager(words, () => found, sequenceRng([0.99]));

    const first = hm.requestHint()!;
    const replaced = hm.replaceHint()!;

    expect(replaced.word).not.toBe(first.word);
    // Replacement is a fresh first-level hint: only first letter revealed
    expect(replaced.pattern[0]).toBe(replaced.word[0]);
    expect(replaced.pattern.slice(1)).toBe('_'.repeat(replaced.word.length - 1));
    // Replacement follows the shortest-word rule
    expect(replaced.word.length).toBe(4);
  });

  it('avoids selecting the same target when other eligible words exist', () => {
    const words = ['abcd', 'abce', 'abcf'];
    const found = new Set<string>();
    // rng always picks the first eligible word — replacement must still differ
    // from the CURRENT target every time.
    const hm = new HintManager(words, () => found, sequenceRng([0]));

    hm.requestHint();
    for (let i = 0; i < 20; i++) {
      const previousTarget = hm.activeTarget;
      const replaced = hm.replaceHint()!;
      expect(replaced.word).not.toBe(previousTarget);
      expect(words).toContain(replaced.word);
      expect(found.has(replaced.word)).toBe(false);
    }
  });

  it('handles gracefully when no other undiscovered word is available', () => {
    const hm = new HintManager(['abcd'], () => new Set<string>(), sequenceRng([0]));
    expect(hm.requestHint()).not.toBeNull();
    // Only one eligible word exists — replacement must not throw and returns null.
    expect(hm.replaceHint()).toBeNull();
  });

  it('handles replacement gracefully when all words are found', () => {
    const found = new Set<string>(['abcd']);
    const hm = new HintManager(['abcd'], () => found, sequenceRng([0]));
    expect(hm.requestHint()).toBeNull();
    expect(hm.replaceHint()).toBeNull();
  });
});

describe('HintManager — found-word interaction', () => {
  it('clears the hint when its target word is found', () => {
    const hm = new HintManager(['abcd', 'abce'], () => new Set<string>(), sequenceRng([0]));
    hm.requestHint();
    expect(hm.activeTarget).not.toBeNull();

    const cleared = hm.clearIfTargetFound('ABCD'); // case-insensitive
    expect(cleared).toBe(true);
    expect(hm.activeTarget).toBeNull();
    expect(hm.pattern).toBeNull();
    expect(hm.canRevealAdditional).toBe(false);
  });

  it('keeps the hint active when a different word is found', () => {
    const hm = new HintManager(['abcd', 'abce', 'abcdef'], () => new Set<string>(), sequenceRng([0]));
    hm.requestHint();
    const target = hm.activeTarget;

    const cleared = hm.clearIfTargetFound('zzzz-discovered');
    expect(cleared).toBe(false);
    expect(hm.activeTarget).toBe(target);
    expect(hm.pattern).not.toBeNull();
  });

  it('after clearing, a new hint can be requested for another word', () => {
    const found = new Set<string>();
    const hm = new HintManager(['abcd', 'abce', 'abcf'], () => found, sequenceRng([0]));

    const first = hm.requestHint()!;
    found.add(first.word); // user finds the hinted word
    hm.clearIfTargetFound(first.word);

    // Next hint must not target the found word
    const next = hm.requestHint()!;
    expect(found.has(next.word)).toBe(false);
  });
});

describe('HintManager — hint counter increments', () => {
  it('increments by exactly 1 for each successful hint action', () => {
    const hm = new HintManager(['abcd', 'abce', 'abcdef'], () => new Set<string>(), sequenceRng([0.5]));
    expect(hm.hintsUsed).toBe(0);

    hm.requestHint();
    expect(hm.hintsUsed).toBe(1);

    hm.revealAdditional();
    expect(hm.hintsUsed).toBe(2);

    hm.revealAdditional();
    expect(hm.hintsUsed).toBe(3);

    // Additional reveal impossible now (only final letter hidden) — no increment
    expect(hm.revealAdditional()).toBeNull();
    expect(hm.hintsUsed).toBe(3);

    hm.replaceHint();
    expect(hm.hintsUsed).toBe(4);
  });

  it('does not increment when actions fail (all words found / nothing to replace)', () => {
    const found = new Set<string>(['abcd']);
    const hm = new HintManager(['abcd'], () => found, sequenceRng([0]));
    expect(hm.requestHint()).toBeNull();
    expect(hm.hintsUsed).toBe(0);
    expect(hm.replaceHint()).toBeNull();
    expect(hm.hintsUsed).toBe(0);
  });

  it('restoreHintCount sets the counter (e.g. when resuming a saved game)', () => {
    const hm = new HintManager(['abcd'], () => new Set<string>());
    hm.restoreHintCount(5);
    expect(hm.hintsUsed).toBe(5);
    hm.restoreHintCount(-3);
    expect(hm.hintsUsed).toBe(0);
  });
});

describe('HintManager with a real generated puzzle', () => {
  it('selects valid undiscovered shortest words from a real puzzle', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    const found = new Set<string>();
    const hm = new HintManager(puzzle.validWords, () => found, Math.random);

    const result = hm.requestHint()!;
    expect(puzzle.validWords).toContain(result.word);
    expect(found.has(result.word)).toBe(false);
    // Pattern length matches the word length, first letter revealed
    expect(result.pattern.length).toBe(result.word.length);
    expect(result.pattern[0]).toBe(result.word[0]);

    // Once found, the hint must be cleared and re-hinting skips found words
    found.add(result.word);
    expect(hm.clearIfTargetFound(result.word)).toBe(true);
    const next = hm.requestHint()!;
    expect(found.has(next.word)).toBe(false);
  });
});

// ==================== Hint UI wiring (jsdom smoke tests) ====================

describe('game-view hint buttons', () => {
  let hintClicks = 0;
  let replaceClicks = 0;

  // game-view.init() registers a document-level click listener, so it is
  // called only once (as in the real app); callbacks are reset per test.
  beforeAll(() => {
    document.body.innerHTML = '<div id="app"></div>';
    gameView.init(document.getElementById('app')!);
  });

  beforeEach(() => {
    hintClicks = 0;
    replaceClicks = 0;
    gameView.setCallbacks({
      onLetterClick: () => {},
      onSubmit: () => {},
      onDelete: () => {},
      onNewGame: () => {},
      onEndGame: () => {},
      onStats: () => {},
      onHint: () => { hintClicks++; },
      onReplaceHint: () => { replaceClicks++; },
    });
  });

  function byId(id: string): HTMLElement {
    return document.getElementById(id)!;
  }

  it('renders the two hint buttons with the initial state', () => {
    expect(byId('hintBtn').textContent).toBe('Namig');
    expect((byId('hintBtn') as HTMLButtonElement).disabled).toBe(false);
    expect((byId('replaceHintBtn') as HTMLButtonElement).disabled).toBe(true);
    expect(byId('hintDisplay').style.display).toBe('none');
  });

  it('clicking the hint button triggers the onHint callback', () => {
    byId('hintBtn').click();
    expect(hintClicks).toBe(1);
  });

  it('renderHint shows the pattern, relabels and toggles disabled states', () => {
    gameView.renderHint('K___', 'Dodatni namig', true, true);
    expect(byId('hintDisplay').textContent).toBe('K___');
    expect(byId('hintDisplay').style.display).toBe('');
    expect(byId('hintBtn').textContent).toBe('Dodatni namig');
    expect((byId('replaceHintBtn') as HTMLButtonElement).disabled).toBe(false);

    // Final hidden letter state: "Dodatni namig" disabled, pattern still visible
    gameView.renderHint('K_N_', 'Dodatni namig', false, true);
    expect((byId('hintBtn') as HTMLButtonElement).disabled).toBe(true);

    // Hint cleared: back to "Namig", display hidden, replace disabled
    gameView.renderHint(null, 'Namig', true, false);
    expect(byId('hintBtn').textContent).toBe('Namig');
    expect(byId('hintDisplay').style.display).toBe('none');
    expect((byId('replaceHintBtn') as HTMLButtonElement).disabled).toBe(true);
  });

  it('clicking the enabled replace button triggers the onReplaceHint callback', () => {
    gameView.renderHint('K___', 'Dodatni namig', true, true);
    byId('replaceHintBtn').click();
    expect(replaceClicks).toBe(1);
    // A disabled button must not fire the callback
    gameView.renderHint(null, 'Namig', true, false);
    byId('replaceHintBtn').click();
    expect(replaceClicks).toBe(1);
  });
});

// ==================== Persistence tests ====================

describe('hintsUsed persistence', () => {
  beforeEach(() => {
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  });
  afterEach(() => {
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  });

  it('saves and restores the hint counter for an unfinished game', () => {
    GameStatistics.savePartial({
      puzzleCenter: 'a',
      lettersList: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
      foundWords: 3,
      totalWords: 20,
      score: 10,
      maxPossibleScore: 100,
      pangramsFound: 0,
      hintsUsed: 4,
    });

    const partial = GameStatistics.findPartialGame();
    expect(partial).not.toBeNull();
    expect(partial!.hintsUsed).toBe(4);
  });

  it('updates the hint counter across successive savePartial calls', () => {
    for (const hints of [1, 2, 3]) {
      GameStatistics.savePartial({
        puzzleCenter: 'a',
        lettersList: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
        foundWords: 0,
        totalWords: 20,
        score: 0,
        maxPossibleScore: 100,
        pangramsFound: 0,
        hintsUsed: hints,
      });
    }

    const partial = GameStatistics.findPartialGame();
    expect(partial!.hintsUsed).toBe(3);
  });

  it('saves the hint counter when a game is completed', () => {
    GameStatistics.savePartial({
      puzzleCenter: 'a',
      lettersList: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
      foundWords: 5,
      totalWords: 20,
      score: 25,
      maxPossibleScore: 100,
      pangramsFound: 0,
      hintsUsed: 2,
    });

    GameStatistics.completeGameWithStats({
      foundWords: 10,
      totalWords: 20,
      score: 50,
      maxPossibleScore: 100,
      pangramsFound: 1,
      hintsUsed: 7,
    });

    const history = GameStatistics.loadAllHistory();
    const completed = history.find((r) => r.completed);
    expect(completed).not.toBeUndefined();
    expect(completed!.hintsUsed).toBe(7);
  });

  it('treats records without hintsUsed as zero hints (backward compatibility)', () => {
    // Simulate an old saved record that lacks the hintsUsed field.
    const legacyRecord = {
      date: new Date().toISOString(),
      puzzleCenter: 'a',
      lettersList: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
      foundWords: 5,
      totalWords: 20,
      score: 25,
      maxPossibleScore: 100,
      pangramsFound: 0,
      completed: true,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify([legacyRecord]));

    const history = GameStatistics.loadAllHistory();
    expect(history).toHaveLength(1);
    expect(history[0].hintsUsed).toBeUndefined();
    // Consumers must default to 0 without deleting or altering the record.
    expect(history[0].hintsUsed ?? 0).toBe(0);
    // The legacy record is preserved untouched.
    expect(history[0].completed).toBe(true);
    expect(GameStatistics.getTotalGamesPlayed()).toBe(1);
  });

  it('does not carry the hint counter over to a new game (new HintManager starts at 0)', () => {
    const hm1 = new HintManager(['abcd'], () => new Set<string>());
    hm1.restoreHintCount(9);
    expect(hm1.hintsUsed).toBe(9);

    // A new puzzle creates a brand-new manager.
    const hm2 = new HintManager(['abcd'], () => new Set<string>());
    expect(hm2.hintsUsed).toBe(0);
  });
});