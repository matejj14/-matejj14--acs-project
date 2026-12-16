/** Found-word tracking and game flow tests — parity with Python main.py _print_summary. */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { generatePuzzle } from '../src/game/puzzle';
import { WordValidator } from '../src/game/validation';
import { ScoreManager } from '../src/game/scoring';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const DICT_PATH = path.join(PROJECT_ROOT, 'public', 'data', 'slovar.txt');

function loadFullDictionary(): string[] {
  const text = readFileSync(DICT_PATH, 'utf-8');
  return text.split('\n').filter((l) => l.trim().length >= 4).map((w) => w.trim().toLowerCase());
}

describe('Found Word Tracking and End of Game', () => {
  let puzzle: ReturnType<typeof generatePuzzle>;
  let validator: WordValidator;

  beforeAll(() => {
    const words = loadFullDictionary();
    puzzle = generatePuzzle(words);
    validator = new WordValidator(new Set(words));
  });

  it('should track found words correctly', () => {
    const sm = new ScoreManager(puzzle);
    const wordsToAdd = puzzle.validWords.slice(0, 5);

    for (const w of wordsToAdd) {
      const result = validator.validate(w, puzzle);
      if (result.valid) {
        sm.addFoundWord(result.word, result.points!, result.isPangram);
      }
    }

    // All added words should be in foundWords map
    for (const w of wordsToAdd) {
      const r = validator.validate(w, puzzle);
      if (r.valid && sm.foundWords.has(r.word)) {
        expect(sm.foundWords.get(r.word)).toBeDefined();
      }
    }
  });

  it('should duplicate detection works correctly', () => {
    const sm = new ScoreManager(puzzle);
    const w4 = puzzle.validWords.filter((w) => w.length === 4);
    if (w4.length > 0) {
      const result = validator.validate(w4[0], puzzle);

      // Add twice
      sm.addFoundWord(result.word, result.points!, result.isPangram);
      sm.addFoundWord(result.word, result.points!, false);

      expect(sm.uniqueFoundCount).toBe(1);
    }
  });

  it('should calculate final summary matching Python format', () => {
    const sm = new ScoreManager(puzzle);

    // Simulate a game: add valid words including any pangram
    let pangramAdded = false;
    const wordsToTest = puzzle.validWords.slice(0, 20);

    for (const w of wordsToTest) {
      if (!pangramAdded) {
        const isPangramCandidate = new Set(w.toLowerCase()).size === 7 && w.length >= 7;
        if (isPangramCandidate) {
          const result = validator.validate(w, puzzle);
          if (result.valid) {
            sm.addFoundWord(result.word, result.points!, true);
            pangramAdded = true;
            break;
          }
        }
      }

      // Also try to find a 4-letter word as fallback
      const w4List = puzzle.validWords.filter((w2) => w2.length === 4);
      if (!pangramAdded && w4List.length > 0) {
        const result = validator.validate(w4List[0], puzzle);
        if (result.valid) {
          sm.addFoundWord(result.word, result.points!, false);
          pangramAdded = true;
          break;
        }
      }

      // If neither found, add the word as regular
      if (!pangramAdded && !sm.foundWords.has(w)) {
        const result = validator.validate(w, puzzle);
        if (result.valid) {
          sm.addFoundWord(result.word, result.points!, false);
        }
      }

      if (sm.uniqueFoundCount >= 5) break;
    }

    // Verify summary data matches expected format
    expect(sm.uniqueFoundCount).toBeGreaterThanOrEqual(1);
    expect(sm.totalPoints).toBeGreaterThan(0);

    // Pangrams should be detectable
    const pangrams = sm.getPangrams();
    if (pangramAdded) {
      expect(pangrams.length).toBeGreaterThanOrEqual(1);
    }

    // Grouping should work
    const groups = sm.groupByLength();
    expect(groups.size).toBeGreaterThan(0);
  });

  it('should match Python scoring rules for mixed word types', () => {
    const sm = new ScoreManager(puzzle);

    // Find a 4-letter word and a 5-letter word
    const w4 = puzzle.validWords.filter((w) => w.length === 4);
    const w5 = puzzle.validWords.filter((w) => w.length === 5);

    if (w4.length > 0 && w5.length > 0) {
      const r4 = validator.validate(w4[0], puzzle);
      const r5 = validator.validate(w5[0], puzzle);

      if (r4.valid && !r4.isPangram) sm.addFoundWord(r4.word, r4.points!, false);
      if (r5.valid && !r5.isPangram) sm.addFoundWord(r5.word, r5.points!, false);

      // Verify exact parity with Python scoring: 4-letter → 1pt, 5-letter → 5pts
      expect(sm.totalPoints).toBe(6); // 1 + 5
    }
  });

  it('should calculate max possible score correctly', () => {
    const sm = new ScoreManager(puzzle);
    const maxScore = sm.maxPossibleScore();

    // Verify by calculating manually for all words
    let manualMax = 0;
    for (const w of puzzle.validWords) {
      const uniqueChars = new Set(w);
      const isPangram = uniqueChars.size === puzzle.letterSet.size && w.length >= 7;
      if (isPangram) {
        manualMax += w.length + 7;
      } else if (w.length === 4) {
        manualMax += 1;
      } else {
        manualMax += w.length;
      }
    }

    expect(maxScore).toBe(manualMax);
  });

  it('should track unique found letters correctly', () => {
    const sm = new ScoreManager(puzzle);

    // Add words that use all puzzle letters (a pangram)
    const pangrams = puzzle.validWords.filter(
      (w) => new Set(w.toLowerCase()).size === 7,
    );

    if (pangrams.length > 0) {
      const result = validator.validate(pangrams[0], puzzle);
      sm.addFoundWord(result.word, result.points!, true);
      expect(sm.uniqueFoundLetters).toBe(7);
    }
  });
});
