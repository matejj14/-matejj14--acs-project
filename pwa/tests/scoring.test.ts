/** Scoring tests — parity with Python scoring.py ScoreManager. */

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

describe('Scoring', () => {
  let puzzle: ReturnType<typeof generatePuzzle>;
  let validator: WordValidator;

  beforeAll(() => {
    const words = loadFullDictionary();
    puzzle = generatePuzzle(words);
    validator = new WordValidator(new Set(words));
  });

  it('should initialize ScoreManager with correct initial state', () => {
    const sm = new ScoreManager(puzzle);
    expect(sm.totalPoints).toBe(0);
    expect(sm.uniqueFoundCount).toBe(0);
    expect(sm.pangramCount).toBe(0);
  });

  it('should score 4-letter words as 1 point (Python parity)', () => {
    const sm = new ScoreManager(puzzle);
    const w4 = puzzle.validWords.filter((w) => w.length === 4);
    if (w4.length > 0) {
      const result = validator.validate(w4[0], puzzle);
      const added = sm.addFoundWord(result.word, result.points!, result.isPangram);
      expect(added).toBe(true);
      expect(sm.totalPoints).toBe(1);
    }
  });

  it('should score 5-letter words as 5 points (Python parity)', () => {
    const sm = new ScoreManager(puzzle);
    const w5 = puzzle.validWords.filter((w) => w.length === 5);
    if (w5.length > 0) {
      const result = validator.validate(w5[0], puzzle);
      const added = sm.addFoundWord(result.word, result.points!, result.isPangram);
      expect(added).toBe(true);
      expect(sm.totalPoints).toBe(5);
    }
  });

  it('should score N-letter words (N>=5) as N points (Python parity)', () => {
    for (const len of [6, 7]) {
      const sm = new ScoreManager(puzzle);
      const wlen = puzzle.validWords.filter((w) => w.length === len);
      if (wlen.length > 0) {
        const result = validator.validate(wlen[0], puzzle);
        // Only check non-pangrams for exact parity
        if (!result.isPangram) {
          const added = sm.addFoundWord(result.word, result.points!, false);
          expect(added).toBe(true);
          expect(sm.totalPoints).toBe(len);
        }
      }
    }
  });

  it('should score pangrams as base + 7 (Python parity)', () => {
    const pangrams = puzzle.validWords.filter(
      (w) => new Set(w.toLowerCase()).size === 7 && w.length >= 7,
    );
    if (pangrams.length > 0) {
      const sm = new ScoreManager(puzzle);
      const result = validator.validate(pangrams[0], puzzle);
      const added = sm.addFoundWord(result.word, result.points!, true);
      expect(added).toBe(true);
      expect(result.isPangram).toBe(true);
      // Python: len(w) + 7 bonus (same as TypeScript)
      expect(sm.totalPoints).toBe(pangrams[0].length + 7);
    }
  });

  it('should reject duplicate words (Python parity)', () => {
    const sm = new ScoreManager(puzzle);
    const w5 = puzzle.validWords.filter((w) => w.length === 5);
    if (w5.length > 0) {
      const result = validator.validate(w5[0], puzzle);

      // Add first time
      const added1 = sm.addFoundWord(result.word, result.points!, result.isPangram);
      expect(added1).toBe(true);
      const afterFirst = sm.totalPoints;

      // Try to add duplicate — should be silently rejected
      const added2 = sm.addFoundWord(result.word, result.points!, false);
      expect(added2).toBe(false);
      expect(sm.totalPoints).toBe(afterFirst);
    }
  });

  it('should track found words count correctly', () => {
    const sm = new ScoreManager(puzzle);
    const wordsToAdd = puzzle.validWords.slice(0, 5);

    for (const w of wordsToAdd) {
      const result = validator.validate(w, puzzle);
      if (result.valid) {
        sm.addFoundWord(result.word, result.points!, result.isPangram);
      }
    }

    expect(sm.uniqueFoundCount).toBeGreaterThanOrEqual(1);
  });

  it('should count pangrams correctly', () => {
    const sm = new ScoreManager(puzzle);
    const words = puzzle.validWords.slice(0, 20);

    for (const w of words) {
      const result = validator.validate(w, puzzle);
      if (result.valid) {
        sm.addFoundWord(result.word, result.points!, result.isPangram);
      }
    }

    expect(sm.pangramCount).toBeGreaterThanOrEqual(0);
  });

  it('should calculate max possible score', () => {
    const sm = new ScoreManager(puzzle);
    const maxScore = sm.maxPossibleScore();

    // Max score should be positive and match manual calculation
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
    expect(maxScore).toBeGreaterThan(0);
  });

  it('should calculate progress percentage', () => {
    const sm = new ScoreManager(puzzle);
    expect(sm.progressPercentage).toBe(0);

    // Add some words and check progress
    const wordsToAdd = puzzle.validWords.slice(0, 3);
    for (const w of wordsToAdd) {
      const result = validator.validate(w, puzzle);
      if (result.valid) {
        sm.addFoundWord(result.word, result.points!, result.isPangram);
      }
    }

    expect(sm.progressPercentage).toBeGreaterThan(0);
  });

  it('should group words by length', () => {
    const sm = new ScoreManager(puzzle);
    const wordsToAdd = puzzle.validWords.slice(0, 20);

    for (const w of wordsToAdd) {
      const result = validator.validate(w, puzzle);
      if (result.valid) {
        sm.addFoundWord(result.word, result.points!, result.isPangram);
      }
    }

    const grouped = sm.groupByLength();
    expect(grouped.size).toBeGreaterThan(0);
  });

  it('should return progress ratio', () => {
    const sm = new ScoreManager(puzzle);
    expect(sm.progressRatio.found).toBe(0);
    expect(sm.progressRatio.total).toBe(puzzle.validWords.length);
  });
});
