/** Word validation tests — parity with Python main.py _validate function. */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { generatePuzzle } from '../src/game/puzzle';
import { WordValidator } from '../src/game/validation';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const DICT_PATH = path.join(PROJECT_ROOT, 'public', 'data', 'slovar.txt');

function loadFullDictionary(): string[] {
  const text = readFileSync(DICT_PATH, 'utf-8');
  return text.split('\n').filter((l) => l.trim().length >= 4).map((w) => w.trim().toLowerCase());
}

describe('Validation — parity with Python _validate()', () => {
  let puzzle: ReturnType<typeof generatePuzzle>;
  let validator: WordValidator;
  let validSet: Set<string>;

  beforeAll(() => {
    const words = loadFullDictionary();
    validSet = new Set(words);
    puzzle = generatePuzzle(words);
    validator = new WordValidator(validSet);
  });

  it('should accept valid words', () => {
    for (const word of puzzle.validWords.slice(0, 10)) {
      const result = validator.validate(word, puzzle);
      expect(result.valid).toBe(true);
      expect(result.isPangram).toBeDefined();
      expect(result.errorMessage).toBeNull();
    }
  });

  it('should reject words shorter than 4 characters', () => {
    const shortWords = ['abc', 'abcd', 'ab', 'a'];
    for (const w of shortWords) {
      const result = validator.validate(w, puzzle);
      if (w.length < 4) {
        expect(result.valid).toBe(false);
        expect(result.errorMessage).toContain('Prekratka');
      }
    }
  });

  it('should reject words without the center letter', () => {
    // Find words that don't contain the center character
    const testWords = ['zxcvbnm', 'qwertyu', 'asdfghj'];
    for (const w of testWords) {
      if (!w.includes(puzzle.centerChar)) {
        const result = validator.validate(w, puzzle);
        expect(result.valid).toBe(false);
        expect(result.errorMessage).toContain('Mora vsebovati');
      }
    }
  });

  it('should reject words not in dictionary', () => {
    // Build a word from puzzle letters that is NOT in the dictionary
    const letters = Array.from(puzzle.letterSet);
    const fakeWords = [
      letters.slice(0, 4).join(''),
      'zzzzz' + puzzle.centerChar,
      'xyzt' + letters[0] + letters[1],
    ];

    let rejected = 0;
    for (const w of fakeWords) {
      const result = validator.validate(w, puzzle);
      if (!result.valid) {
        rejected++;
        expect(result.errorMessage).toBeDefined();
      }
    }
    expect(rejected).toBeGreaterThanOrEqual(1);
  });

  it('should reject words with invalid letters', () => {
    const fakeWord = 'x' + puzzle.lettersList.slice(0, 3).join('') + puzzle.centerChar;
    if (!validSet.has(fakeWord)) {
      const result = validator.validate(fakeWord, puzzle);
      expect(result.valid).toBe(false);
    }
  });

  it('should calculate scoring correctly: 4-letter word = 1 point', () => {
    const w4 = puzzle.validWords.filter((w) => w.length === 4);
    if (w4.length > 0) {
      const result = validator.validate(w4[0], puzzle);
      expect(result.valid).toBe(true);
      expect(result.points).toBe(1);
    }
  });

  it('should calculate scoring correctly: 5-letter word = 5 points', () => {
    const w5 = puzzle.validWords.filter((w) => w.length === 5);
    if (w5.length > 0) {
      const result = validator.validate(w5[0], puzzle);
      expect(result.valid).toBe(true);
      expect(result.points).toBe(5);
    }
  });

  it('should calculate scoring correctly: N-letter word (N>=5) = N points', () => {
    for (const len of [6, 7]) {
      const wordsAtLen = puzzle.validWords.filter((w) => w.length === len);
      if (wordsAtLen.length > 0) {
        const result = validator.validate(wordsAtLen[0], puzzle);
        expect(result.valid).toBe(true);
        // Only check non-pangrams since pangrams have bonus
        if (!result.isPangram) {
          expect(result.points).toBe(len);
        }
      }
    }
  });

  it('should detect pangrams correctly', () => {
    const pangrams = puzzle.validWords.filter(
      (w) => new Set(w.toLowerCase()).size === 7 && w.length >= 7,
    );
    for (const w of pangrams) {
      const result = validator.validate(w, puzzle);
      expect(result.valid).toBe(true);
      expect(result.isPangram).toBe(true);
      // Pangram scoring: length + 7 bonus (matches Python)
      expect(result.points).toBe(w.length + 7);
    }
  });

  it('should handle Slovenian characters č, š, ž correctly', () => {
    const slovenianWords = puzzle.validWords.filter(
      (w) => /[čšž]/.test(w),
    );

    if (slovenianWords.length > 0) {
      const result = validator.validate(slovenianWords[0], puzzle);
      expect(result.valid).toBe(true);
    }

    // Test that č, š, ž are preserved in validation
    for (const ch of ['č', 'š', 'ž']) {
      if (puzzle.letterSet.has(ch)) {
        const wordWithCh = slovenianWords.find((w) => w.includes(ch));
        if (wordWithCh) {
          const result = validator.validate(wordWithCh, puzzle);
          expect(result.valid).toBe(true);
        }
      }
    }
  });
});
