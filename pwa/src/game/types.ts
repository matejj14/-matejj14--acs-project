/** Shared type definitions for the Slovenian Spelling Bee game. */

export interface Puzzle {
  centerChar: string;
  letterSet: Set<string>;
  lettersList: string[]; // sorted alphabetically
  validWords: readonly string[]; // all dictionary words matching this puzzle
  minWordLength: number;
  pangramBonus: number;
}

export interface WordResult {
  word: string;
  valid: boolean;
  points: number | null;
  isPangram: boolean;
  errorMessage: string | null;
}

export interface FoundWordEntry {
  word: string;
  points: number;
  length: number;
  isPangram: boolean;
}
