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
  /** For partial games: the list of already-found words saved during gameplay. */
  foundWordsList?: Array<{ word: string; points: number; isPangram: boolean }>;
  /** Whether the user ended this game with "Končaj" or just left it open. */
  completed: boolean;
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

/** Compute level distribution from completed game records. */
export function getLevelDistribution(records: GameRecord[]): Map<string, number> {
  const dist = new Map<string, number>();
  for (const r of records) {
    if (!r.completed || r.maxPossibleScore === 0) continue;
    const pct = Math.round((r.score / r.maxPossibleScore) * 100);
    const level = getReachedLevel(pct);
    dist.set(level, (dist.get(level) ?? 0) + 1);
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
      // Try to find an existing partial game saved within the last minute
      const recentIdx = history.findIndex(
        r => !r.completed && (new Date(r.date).getTime() >= new Date(Date.now() - 60_000).getTime()),
      );
      if (recentIdx !== -1) {
        const partial: Partial<GameRecord> = {};
        for (const key of Object.keys(record) as Array<keyof GameRecord>) {
          const value = record[key];
          if (value === undefined || value === '') continue;
          if (Array.isArray(value)) {
            if ((value as unknown[]).length > 0) partial[key] = value as any;
          } else {
            partial[key] = value as any;
          }
        }
        history[recentIdx] = { ...history[recentIdx], ...partial };
      } else {
        // New ongoing game
        const fullRecord: GameRecord = {
          date: new Date().toISOString(),
          puzzleCenter: record.puzzleCenter ?? '',
          lettersList: Array.isArray(record.lettersList) ? record.lettersList : [],
          foundWords: record.foundWords ?? 0,
          totalWords: record.totalWords ?? 0,
          score: record.score ?? 0,
          maxPossibleScore: record.maxPossibleScore ?? 0,
          pangramsFound: record.pangramsFound ?? 0,
          completed: false,
        };
        history.push(fullRecord);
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

  /** Update a specific game record in the history. */
  static updateRecord(date: string, updates: Partial<GameRecord>): void {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return;
      const history: GameRecord[] = JSON.parse(data);
      const idx = history.findIndex(r => r.date === date);
      if (idx !== -1) {
        history[idx] = { ...history[idx], ...updates };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
      }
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
      return history.length;
    } catch {
      return 0;
    }
  }

  /** Calculate average score from history. */
  static getAverageScore(): number {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return 0;
      const history: GameRecord[] = JSON.parse(data);
      if (history.length === 0) return 0;
      const total = history.reduce((sum, r) => sum + r.score, 0);
      return Math.round(total / history.length);
    } catch {
      return 0;
    }
  }

  /** Calculate average progress percentage from completed games. */
  static getAverageProgressPct(): number {
    const completed = GameStatistics.loadAllHistory().filter(r => r.completed && r.maxPossibleScore > 0);
    if (completed.length === 0) return 0;
    const total = completed.reduce((sum, r) => sum + Math.round((r.score / r.maxPossibleScore) * 100), 0);
    return Math.round(total / completed.length);
  }

  /** Calculate average points from completed games. */
  static getAveragePoints(): number {
    const completed = GameStatistics.loadAllHistory().filter(r => r.completed && r.maxPossibleScore > 0);
    if (completed.length === 0) return 0;
    const total = completed.reduce((sum, r) => sum + r.score, 0);
    return Math.round(total / completed.length);
  }

  /** Clear all stored statistics. */
  static clear(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore errors
    }
  }
}
