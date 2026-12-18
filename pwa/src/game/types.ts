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

/** Ranking levels — progress from Začetnik to Čebelar. */
export interface Rank {
  name: string;       // Slovene display name
  threshold: number;  // percentage of max score (0-100)
  totalDots: number;  // how many dots in the progress indicator
}

/** All rank definitions — exported for use in statistics module. */
export const RANKS = [
  { name: 'Začetnik',          threshold: 0   },
  { name: 'Dober začetek',     threshold: 2   },
  { name: 'Napredovanje',      threshold: 5   },
  { name: 'Dobro',            threshold: 8   },
  { name: 'Solidno',          threshold: 15  },
  { name: 'Lepo',             threshold: 25  },
  { name: 'Super',            threshold: 40  },
  { name: 'Neverjetno',       threshold: 50  },
  { name: 'Genialno',         threshold: 70  },
  { name: 'Čebelar',          threshold: 100 },
] as const;

/** Get the rank label for a given progress percentage. */
export function getRankLabel(percentage: number): string {
  let result: string = RANKS[0].name;
  for (const rank of RANKS) {
    if (percentage >= rank.threshold) {
      result = rank.name;
    }
  }
  return result;
}
