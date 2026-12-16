/** Game statistics persistence using localStorage. */

export interface GameRecord {
  date: string; // ISO date string
  puzzleCenter: string;
  lettersCount: number;
  foundWords: number;
  totalWords: number;
  score: number;
  maxPossibleScore: number;
  pangramsFound: number;
}

const STORAGE_KEY = 'slovenian-bocma-games';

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

  /** Clear all stored statistics. */
  static clear(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore errors
    }
  }
}
