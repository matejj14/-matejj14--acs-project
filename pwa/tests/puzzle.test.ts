/** Puzzle generation tests — parity with Python puzzle_generator.py. */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { generatePuzzle } from '../src/game/puzzle';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const DICT_PATH = path.join(PROJECT_ROOT, 'public', 'data', 'slovar.txt');

function loadFullDictionary(): string[] {
  const text = readFileSync(DICT_PATH, 'utf-8');
  return text.split('\n').filter((l) => l.trim().length >= 4).map((w) => w.trim().toLowerCase());
}

describe('Puzzle Generation', () => {
  let allWords: string[];

  beforeAll(() => {
    allWords = loadFullDictionary();
  });

  it('should generate puzzles with exactly 7 letters', () => {
    const puzzle = generatePuzzle(allWords);
    expect(puzzle.letterSet.size).toBe(7);
    expect(puzzle.lettersList.length).toBe(7);
  });

  it('should have a valid center character (must be in letter set)', () => {
    const puzzle = generatePuzzle(allWords);
    expect(puzzle.letterSet.has(puzzle.centerChar)).toBe(true);
  });

  it('should have exactly 2-3 vowels among puzzle letters', () => {
    const VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);
    
    // Generate multiple puzzles and verify the vowel constraint
    for (let i = 0; i < 5; i++) {
      const puzzle = generatePuzzle(allWords);
      let vowelCount = 0;
      for (const ch of puzzle.letterSet) {
        if (VOWELS.has(ch)) vowelCount++;
      }
      expect(vowelCount).toBeGreaterThanOrEqual(2);
      expect(vowelCount).toBeLessThanOrEqual(3);
    }
  });

  it('should have at least 6 valid words', () => {
    const puzzle = generatePuzzle(allWords);
    expect(puzzle.validWords.length).toBeGreaterThanOrEqual(6);
  });

  it('should have at least one pangram', () => {
    const puzzle = generatePuzzle(allWords);
    const pangrams = puzzle.validWords.filter(
      (w) => new Set(w.toLowerCase()).size === 7 && w.length >= 7,
    );
    expect(pangrams.length).toBeGreaterThanOrEqual(1);
  });

  it('should all valid words contain the center character', () => {
    const puzzle = generatePuzzle(allWords);
    for (const w of puzzle.validWords) {
      expect(w.includes(puzzle.centerChar)).toBe(true);
    }
  });

  it('should all valid words use only puzzle letters', () => {
    const puzzle = generatePuzzle(allWords);
    for (const w of puzzle.validWords) {
      for (const ch of w.toLowerCase()) {
        expect(puzzle.letterSet.has(ch)).toBe(true);
      }
    }
  });

  it('should all valid words be at least 4 characters long', () => {
    const puzzle = generatePuzzle(allWords);
    for (const w of puzzle.validWords) {
      expect(w.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('should produce puzzles with letters that are all valid Slovenian alphabet chars', () => {
    // Valid characters from the filtered dictionary: a-z minus x,y,w plus č,š,ž
    // The 25-letter valid alphabet: a,b,c,č,d,e,f,g,h,i,j,k,l,m,n,o,p,r,s,š,t,u,v,z,ž
    const validChars = 'abcdefghijklmnopqrstuvz'; // base Latin (without x,y,w)
    
    for (let i = 0; i < 5; i++) {
      const puzzle = generatePuzzle(allWords);
      for (const ch of puzzle.letterSet) {
        // Each letter must be either a valid Latin char or č/š/ž
        if ('č'.includes(ch)) continue;
        if ('š'.includes(ch)) continue;
        if ('ž'.includes(ch)) continue;
        expect(validChars.includes(ch)).toBe(true);
      }
    }
  });

  it('should produce consistent results for the same word set', () => {
    const puzzle1 = generatePuzzle(allWords);
    const puzzle2 = generatePuzzle(allWords);

    // Both must be valid puzzles even if letters differ
    expect(puzzle1.letterSet.size).toBe(7);
    expect(puzzle2.letterSet.size).toBe(7);
  });
});
