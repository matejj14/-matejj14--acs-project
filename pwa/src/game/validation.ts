/** Word validation rules — ported from Python main.py _validate function. */

import { Puzzle, WordResult } from './types.js';

/** Minimum word length (matches Python min_word_length = 4). */
const MIN_WORD_LENGTH = 4;

/** Pangram bonus (must match puzzle.pangram_bonus = 7). */
const PANGRAM_BONUS = 7;

export class WordValidator {
  private dictionary: Set<string>;

  constructor(dictionary: Set<string>) {
    this.dictionary = dictionary;
  }

  /** Validate a word against the puzzle and dictionary. Returns a WordResult. */
  validate(word: string, puzzle: Puzzle): WordResult {
    const w = word.trim().toLowerCase();

    // Rule 1: Min length (>=4 chars)
    if (w.length < MIN_WORD_LENGTH) {
      return {
        word: w,
        valid: false,
        points: null,
        isPangram: false,
        errorMessage: 'Prekratka! Najmanj 4 črke.',
      };
    }

    // Rule 2: Center letter must be present
    const hasCenter = new Set(w).has(puzzle.centerChar);
    if (!hasCenter) {
      return {
        word: w,
        valid: false,
        points: null,
        isPangram: false,
        errorMessage: `Mora vsebovati črvo [${puzzle.centerChar}]!`,
      };
    }

    // Rule 3: Must be in dictionary
    if (!this.dictionary.has(w)) {
      return {
        word: w,
        valid: false,
        points: null,
        isPangram: false,
        errorMessage: '`' + word + '` ni v slovarju.',
      };
    }

    // Rule 4: All letters must come from puzzle letter set
    for (const ch of w) {
      if (!puzzle.letterSet.has(ch)) {
        return {
          word: w,
          valid: false,
          points: null,
          isPangram: false,
          errorMessage: 'Neveljavna črva v besedi.',
        };
      }
    }

    // === Valid word — calculate score ===
    const uniqueChars = new Set(w);
    const hasAllLetters = uniqueChars.size === puzzle.letterSet.size;
    const isPangram = hasAllLetters && w.length >= 7;

    let points: number;
    if (isPangram) {
      const basePts = w.length + PANGRAM_BONUS;
      points = basePts;
    } else {
      // 4-letter word = 1pt, >=5-letter word = length points
      points = w.length === 4 ? 1 : w.length;
    }

    return {
      word: w,
      valid: true,
      points,
      isPangram,
      errorMessage: null,
    };
  }
}
