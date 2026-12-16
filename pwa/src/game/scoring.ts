/** Scoring and summary management — ported from Python ScoreManager. */

import { Puzzle, FoundWordEntry } from './types.js';

export class ScoreManager {
  readonly puzzle: Puzzle;
  readonly foundWords: Map<string, FoundWordEntry>;
  totalPoints = 0;

  constructor(puzzle: Puzzle) {
    this.puzzle = puzzle;
    this.foundWords = new Map();
  }

  /** Add a found word to the score (rejects duplicates). */
  addFoundWord(word: string, points: number, isPangram: boolean): boolean {
    if (this.foundWords.has(word)) return false; // Duplicate — rejected
    this.foundWords.set(word, {
      word,
      points,
      length: word.length,
      isPangram,
    });
    this.totalPoints += points;
    return true;
  }

  /** Get the total number of found words. */
  get uniqueFoundCount(): number {
    return this.foundWords.size;
  }

  /** Count distinct puzzle letters used in found words. */
  get uniqueFoundLetters(): number {
    const allUsed = new Set<string>();
    for (const w of this.foundWords.keys()) {
      for (const ch of new Set(w)) {
        if (this.puzzle.letterSet.has(ch)) {
          allUsed.add(ch);
        }
      }
    }
    return allUsed.size;
  }

  /** Count pangrams found during the game. */
  get pangramCount(): number {
    let count = 0;
    for (const entry of this.foundWords.values()) {
      if (entry.isPangram) count++;
    }
    return count;
  }

  /** Group found words by their length. */
  groupByLength(): Map<number, Array<{ word: string; points: number }>> {
    const groups = new Map<
      number,
      Array<{ word: string; points: number }>
    >();

    for (const [word, entry] of this.foundWords) {
      const group = groups.get(entry.length) || [];
      group.push({ word, points: entry.points });
      groups.set(entry.length, group);
    }

    // Sort words within each group
    for (const group of groups.values()) {
      group.sort((a, b) => a.word.localeCompare(b.word));
    }

    return groups;
  }

  /** Get the list of pangrams found. */
  getPangrams(): Array<{ word: string; length: number }> {
    const result: Array<{ word: string; length: number }> = [];
    for (const [word, entry] of this.foundWords) {
      if (entry.isPangram) {
        result.push({ word, length: entry.length });
      }
    }
    return result.sort((a, b) => a.word.localeCompare(b.word));
  }

  /** Calculate the theoretical maximum score if all valid words were found. */
  maxPossibleScore(): number {
    let total = 0;
    for (const w of this.puzzle.validWords) {
      const uniqueChars = new Set(w);
      const isPangram = uniqueChars.size === this.puzzle.letterSet.size && w.length >= 7;
      if (isPangram) {
        total += w.length + this.puzzle.pangramBonus;
      } else if (w.length === 4) {
        total += 1;
      } else {
        total += w.length;
      }
    }
    return total;
  }

  /** Get the percentage of max score achieved. */
  get progressPercentage(): number {
    const max = this.maxPossibleScore();
    if (max === 0) return 0;
    return Math.round((this.totalPoints / max) * 100);
  }

  /** Get the count of unique valid words found vs total. */
  get progressRatio(): { found: number; total: number } {
    return {
      found: this.foundWords.size,
      total: this.puzzle.validWords.length,
    };
  }
}
