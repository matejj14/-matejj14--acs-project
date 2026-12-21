/** Game statistics persistence using localStorage. */

import { RANKS } from '../game/types.js';

// Re-export the RANKS constant so other modules can use it
export { RANKS };

export interface GameRecord {
  date: string; // ISO date string
  puzzleCenter: string;
  lettersList: string[]; // all 7 available letters
  foundWords: number;
  totalWords: number;
  score: number;
  maxPossibleScore: number;
  pangramsFound: number;
  /** Number of hint-button clicks used during this game. Older records may
   * lack this field — treat missing values as 0 hints used. */
  hintsUsed?: number;
  /** For partial games: the list of already-found words saved during gameplay. */
  foundWordsList?: Array<{ word: string; points: number; isPangram: boolean }>;
  /** Whether the user ended this game with "Končaj" or just left it open. */
  completed: boolean;
}

/** Key for storing longest words in localStorage */
const LONGEST_WORDS_KEY = 'slovenian-bocma-longest-words';
/** Minimum word length to qualify for tracking */
const MIN_WORD_LENGTH_FOR_TRACKING = 7;

/** Get the top 10 longest words ever found across all games. */
export function getLongestWords(): Array<{ word: string; length: number }> {
  try {
    const data = localStorage.getItem(LONGEST_WORDS_KEY);
    if (!data) return [];
    const words: Array<{ word: string; length: number }> = JSON.parse(data);
    // Sort by length descending, then alphabetically
    words.sort((a, b) => {
      const lenDiff = b.length - a.length;
      if (lenDiff !== 0) return lenDiff;
      return a.word.localeCompare(b.word);
    });
    return words.slice(0, 10);
  } catch {
    return [];
  }
}

/** Add a word to the top 10 longest words list. Only inserts if the word qualifies.
 * Duplicates are ignored (a word can appear only once). */
export function addLongestWord(word: string): void {
  try {
    const words = getLongestWords();
    // Ignore duplicates
    if (words.some(w => w.word === word)) return;
    // Only track words with MIN_WORD_LENGTH_FOR_TRACKING+ characters
    if (word.length < MIN_WORD_LENGTH_FOR_TRACKING) return;
    words.push({ word, length: word.length });
    // Sort descending by length, then alphabetically
    words.sort((a, b) => {
      const lenDiff = b.length - a.length;
      if (lenDiff !== 0) return lenDiff;
      return a.word.localeCompare(b.word);
    });
    // Keep only top 10
    const trimmed = words.slice(0, 10);
    localStorage.setItem(LONGEST_WORDS_KEY, JSON.stringify(trimmed));
  } catch {
    // Silent fail
  }
}

const STORAGE_KEY = 'slovenian-bocma-games';

/** Get the rank (level) a player reached based on their progress percentage. */
export function getReachedLevel(percentage: number): string {
  let result: string = RANKS[0].name;
  for (const rank of RANKS) {
    if (percentage >= rank.threshold) {
      result = rank.name;
    }
  }
  return result;
}

/** Compute level distribution from completed game records as percentages.
 * Each game counts toward its HIGHEST reached rank only (not cumulative). */
export function getLevelDistribution(records: GameRecord[]): Map<string, number> {
  const dist = new Map<string, number>();
  let completedCount = 0;

  // Initialize all ranks to 0
  for (const rank of RANKS) {
    dist.set(rank.name, 0);
  }

  // Count completed games
  for (const r of records) {
    if (!r.completed || r.maxPossibleScore === 0) continue;
    completedCount++;
  }

  // Count how many games reached each level (only the highest)
  const reachedAtLevel = new Map<string, number>();
  for (const rank of RANKS) {
    reachedAtLevel.set(rank.name, 0);
  }

  for (const r of records) {
    if (!r.completed || r.maxPossibleScore === 0) continue;
    const pct = Math.round((r.score / r.maxPossibleScore) * 100);

    // Find the highest rank reached and count only that one
    let highestRank: string | null = null;
    for (const rank of RANKS) {
      if (pct >= rank.threshold) {
        highestRank = rank.name;
      }
    }
    if (highestRank) {
      reachedAtLevel.set(highestRank, (reachedAtLevel.get(highestRank) ?? 0) + 1);
    }
  }

  // Convert to percentages based on completed count
  for (const [level, count] of reachedAtLevel) {
    if (completedCount > 0) {
      dist.set(level, Math.round((count / completedCount) * 100));
    } else {
      dist.set(level, 0);
    }
  }

  return dist;
}

export class GameStatistics {
  /** Save a game record. */
  static save(record: GameRecord): void {
    try {
      const history = this.loadHistory();
      history.push(record);
      // Keep last 100 games to avoid storage limits
      if (history.length > 100) history.splice(0, history.length - 100);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Storage full or unavailable — silent fail
    }
  }

  /** Save a *partial* ongoing game state (during gameplay). */
  static savePartial(record: Partial<GameRecord>): void {
    try {
      const history = this.loadHistory();
      // Try to find an existing partial game saved within the last 5 minutes
      const recentIdx = history.findIndex(
        r => !r.completed && (new Date(r.date).getTime() >= new Date(Date.now() - 5 * 60_000).getTime()),
      );
      if (recentIdx !== -1) {
        const partial: Partial<GameRecord> = {};
        const keys: Array<keyof GameRecord> = [
          'puzzleCenter', 'lettersList', 'foundWords', 'totalWords',
          'score', 'maxPossibleScore', 'pangramsFound', 'hintsUsed', 'foundWordsList',
        ];
        for (const key of keys) {
          if (key === 'date') continue; // never overwrite the date
          const value = record[key];
          if (value === undefined || value === null) continue;
          if (Array.isArray(value)) {
            if ((value as unknown[]).length > 0) (partial as any)[key] = value;
          } else {
            (partial as any)[key] = value;
          }
        }
        history[recentIdx] = { ...history[recentIdx], ...partial };
      } else {
        // New ongoing game — use a stable date key for later matching
        const today = new Date();
        const dateKey = today.toISOString().split('T')[0]; // "2024-12-16"

        // Check if there's already a record from today (from earlier in this session)
        const existingTodayIdx = history.findIndex(r => {
          const rDate = new Date(r.date).toISOString().split('T')[0];
          return !r.completed && rDate === dateKey;
        });

        if (existingTodayIdx !== -1) {
          const partial: Partial<GameRecord> = {};
          const keys: Array<keyof GameRecord> = [
            'puzzleCenter', 'lettersList', 'foundWords', 'totalWords',
            'score', 'maxPossibleScore', 'pangramsFound', 'hintsUsed', 'foundWordsList',
          ];
          for (const key of keys) {
            if (key === 'date') continue;
            const value = record[key];
            if (value === undefined || value === null) continue;
            if (Array.isArray(value)) {
              if ((value as unknown[]).length > 0) (partial as any)[key] = value;
            } else {
              (partial as any)[key] = value;
            }
          }
          history[existingTodayIdx] = { ...history[existingTodayIdx], ...partial };
        } else {
          const fullRecord: GameRecord = {
            date: today.toISOString(),
            puzzleCenter: record.puzzleCenter ?? '',
            lettersList: Array.isArray(record.lettersList) ? record.lettersList : [],
            foundWords: record.foundWords ?? 0,
            totalWords: record.totalWords ?? 0,
            score: record.score ?? 0,
            maxPossibleScore: record.maxPossibleScore ?? 0,
            pangramsFound: record.pangramsFound ?? 0,
            hintsUsed: record.hintsUsed ?? 0,
            completed: false,
          };
          history.push(fullRecord);
        }
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Silent fail
    }
  }

  /** Load the last N game records. */
  static loadHistory(count = 20): GameRecord[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return [];
      const history: GameRecord[] = JSON.parse(data);
      return history.slice(-count);
    } catch {
      return [];
    }
  }

  /** Load all game records (for statistics). */
  static loadAllHistory(): GameRecord[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return [];
      const history: GameRecord[] = JSON.parse(data);
      return history;
    } catch {
      return [];
    }
  }

  /** Find a partial (incomplete) game that can be resumed. */
  static findPartialGame(): GameRecord | null {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return null;
      const history: GameRecord[] = JSON.parse(data);
      // Find the most recent incomplete game
      for (let i = history.length - 1; i >= 0; i--) {
        if (!history[i].completed && history[i].lettersList && history[i].lettersList.length > 0) {
          return history[i];
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  /** Update the most recent incomplete game (used when marking a game as completed). */
  static completeGame(): void {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return;
      const history: GameRecord[] = JSON.parse(data);
      // Find and mark the most recent incomplete game
      for (let i = history.length - 1; i >= 0; i--) {
        if (!history[i].completed && history[i].lettersList && history[i].lettersList.length > 0) {
          history[i] = { ...history[i], completed: true };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
          return;
        }
      }
    } catch {
      // Silent fail
    }
  }

  /** Mark the most recent incomplete game with final stats and ALL other incomplete games as completed.
   *
   * This method solves two bugs:
   * 1. **Duplicate records bug**: When resuming an old game, older partial records from earlier
   *    sessions remain in storage. They get re-saved as new records during gameplay instead of
   *    being merged into the resumed game's record. Now ALL incomplete games are marked completed
   *    so they don't create duplicates.
   * 2. **Double-counting bug**: Multiple incomplete games from the same session cause the same
   *    finish to be counted multiple times in level distribution statistics. By marking ALL
   *    incomplete games as completed and applying final stats only to the most recent one,
   *    we ensure each game counts exactly once.
   */
  static completeGameWithStats(completedRecord: Partial<GameRecord>): void {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return;
      const history: GameRecord[] = JSON.parse(data);

      // Step 1: Find the most recent incomplete game and apply final stats to it
      let targetIdx = -1;
      for (let i = history.length - 1; i >= 0; i--) {
        if (!history[i].completed && history[i].lettersList && history[i].lettersList.length > 0) {
          targetIdx = i;
          break;
        }
      }

      // Apply final stats to the target record
      if (targetIdx !== -1) {
        const partial: Partial<GameRecord> = {};
        const keys: Array<keyof GameRecord> = [
          'puzzleCenter', 'lettersList', 'foundWords', 'totalWords',
          'score', 'maxPossibleScore', 'pangramsFound', 'hintsUsed', 'foundWordsList',
        ];
        for (const key of keys) {
          const value = completedRecord[key];
          if (value === undefined || value === null) continue;
          if (Array.isArray(value)) {
            if ((value as unknown[]).length > 0) (partial as any)[key] = value;
          } else {
            (partial as any)[key] = value;
          }
        }
        history[targetIdx] = { ...history[targetIdx], ...partial, completed: true };
      }

      // Step 2: Mark ALL remaining incomplete games as completed (fixes duplicate records)
      for (let i = 0; i < history.length; i++) {
        if (!history[i].completed && history[i].lettersList && history[i].lettersList.length > 0) {
          history[i] = { ...history[i], completed: true };
        }
      }

      localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Silent fail
    }
  }

  /** Load total number of games played. */
  static getTotalGamesPlayed(): number {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return 0;
      const history: GameRecord[] = JSON.parse(data);
      // Count only completed games
      return history.filter(r => r.completed).length;
    } catch {
      return 0;
    }
  }

  /** Calculate average progress percentage from completed games. */
  static getAverageProgressPct(): number {
    const completed = this.loadAllHistory().filter(r => r.completed && r.maxPossibleScore > 0);
    if (completed.length === 0) return 0;
    const total = completed.reduce((sum, r) => sum + Math.round((r.score / r.maxPossibleScore) * 100), 0);
    return Math.round(total / completed.length);
  }

  /** Calculate average points from completed games. */
  static getAveragePoints(): number {
    const completed = this.loadAllHistory().filter(r => r.completed && r.maxPossibleScore > 0);
    if (completed.length === 0) return 0;
    const total = completed.reduce((sum, r) => sum + r.score, 0);
    return Math.round(total / completed.length);
  }

  /** Calculate average word found percentage from completed games. */
  static getAverageWordsFoundPct(): number {
    const completed = this.loadAllHistory().filter(r => r.completed && r.totalWords > 0);
    if (completed.length === 0) return 0;
    const total = completed.reduce((sum, r) => sum + Math.round((r.foundWords / r.totalWords) * 100), 0);
    return Math.round(total / completed.length);
  }

  /** Clear all stored statistics (including longest words). */
  static clear(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore errors
    }
    try {
      localStorage.removeItem('slovenian-bocma-longest-words');
    } catch {
      // Ignore errors
    }
  }
}
