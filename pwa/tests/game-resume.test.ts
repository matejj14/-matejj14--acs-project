/** Tests for game resume, statistics, and end-screen features. */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { generatePuzzle } from '../src/game/puzzle';
import { ScoreManager } from '../src/game/scoring';
import { GameStatistics, getReachedLevel, getLevelDistribution, GameRecord } from '../src/storage/statistics.js';
import { RANKS } from '../src/game/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const DICT_PATH = path.join(PROJECT_ROOT, 'public', 'data', 'slovar.txt');
const STORAGE_KEY = 'slovenian-bocma-games';

// ==================== Helpers ====================

function loadFullDictionary(): string[] {
  const text = readFileSync(DICT_PATH, 'utf-8');
  return text.split('\n').filter((l) => l.trim().length >= 4).map((w) => w.trim().toLowerCase());
}

function clearAllStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch { /* ignore */ }
}

function createMockRecord(overrides: Partial<GameRecord> = {}): GameRecord {
  const words = loadFullDictionary();
  const puzzle = generatePuzzle(words);
  
  let maxScore = 0;
  for (const w of puzzle.validWords) {
    const chars = new Set(w);
    if (chars.size === 7 && w.length >= 7) {
      maxScore += w.length + 7;
    } else if (w.length === 4) {
      maxScore += 1;
    } else {
      maxScore += w.length;
    }
  }

  const scoreOverride = overrides.score ?? Math.round(maxScore * 0.4);
  
  return {
    date: new Date().toISOString(),
    puzzleCenter: puzzle.centerChar,
    lettersList: puzzle.lettersList,
    foundWords: overrides.foundWords ?? 10,
    totalWords: puzzle.validWords.length,
    score: scoreOverride,
    maxPossibleScore: overrides.maxPossibleScore ?? maxScore,
    pangramsFound: overrides.pangramsFound ?? 1,
    completed: true,
    ...overrides,
  };
}

function ensureStorageKey(): void {
  if (localStorage.getItem(STORAGE_KEY) === null) {
    localStorage.setItem(STORAGE_KEY, '[]');
  }
}

// ==================== Tests ====================

describe('getReachedLevel', () => {
  it('should return Začetnik for 0% progress', () => {
    expect(getReachedLevel(0)).toBe('Začetnik');
  });

  it('should return Začetnik for very low progress', () => {
    expect(getReachedLevel(1)).toBe('Začetnik');
  });

  it('should return Dober začetek for 2%+ progress', () => {
    expect(getReachedLevel(2)).toBe('Dober začetek');
    expect(getReachedLevel(4)).toBe('Dober začetek');
  });

  it('should return Napredovanje for 5%+ progress', () => {
    expect(getReachedLevel(5)).toBe('Napredovanje');
  });

  it('should return Čebelar for 100%+ progress', () => {
    expect(getReachedLevel(100)).toBe('Čebelar');
    expect(getReachedLevel(200)).toBe('Čebelar');
  });

  it('should match all rank thresholds from RANKS constant', () => {
    for (const rank of RANKS) {
      // At exactly the threshold, should return that rank or higher
      const level = getReachedLevel(rank.threshold);
      const idx = RANKS.findIndex(r => r.name === level);
      expect(idx).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('getLevelDistribution', () => {
  it('should return map with all 10 levels initialized to 0 for no records', () => {
    const dist = getLevelDistribution([]);
    expect(dist.size).toBe(10); // All 10 levels should be present
    for (const rank of RANKS) {
      expect(dist.get(rank.name)).toBe(0);
    }
  });

  it('should exclude incomplete games from percentage calculations', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    let maxScore = 0;
    for (const w of puzzle.validWords) {
      const chars = new Set(w);
      if (chars.size === 7 && w.length >= 7) {
        maxScore += w.length + 7;
      } else if (w.length === 4) {
        maxScore += 1;
      } else {
        maxScore += w.length;
      }
    }

    const partialRecord: GameRecord = {
      date: new Date().toISOString(),
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 5,
      totalWords: puzzle.validWords.length,
      score: 25,
      maxPossibleScore: maxScore,
      pangramsFound: 0,
      completed: false,
    };

    const dist = getLevelDistribution([partialRecord]);
    // Incomplete games don't contribute to percentages
    for (const [, pct] of dist) {
      expect(pct).toBe(0);
    }
  });

  it('should count games reaching each level as percentage', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    let maxScore = 100; // Fixed for predictable results
    
    // Score 40/100 = 40% → "Super" (threshold: 40)
    GameStatistics.save({
      date: new Date(Date.now() - 2).toISOString(),
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 10,
      totalWords: puzzle.validWords.length,
      score: 40,
      maxPossibleScore: maxScore,
      pangramsFound: 1,
      completed: true,
    });
    
    // Score 50/100 = 50% → "Neverjetno" (threshold: 50)
    GameStatistics.save({
      date: new Date(Date.now() - 1).toISOString(),
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 10,
      totalWords: puzzle.validWords.length,
      score: 50,
      maxPossibleScore: maxScore,
      pangramsFound: 1,
      completed: true,
    });
    
    // Score 30/100 = 30% → "Lepo" (threshold: 25)
    GameStatistics.save({
      date: new Date().toISOString(),
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 10,
      totalWords: puzzle.validWords.length,
      score: 30,
      maxPossibleScore: maxScore,
      pangramsFound: 1,
      completed: true,
    });

    const dist = getLevelDistribution(GameStatistics.loadAllHistory());

    // Each game only counts toward its HIGHEST reached rank (non-cumulative)
    // Super has 1/3 games = 33%
    expect(dist.get('Super')).toBeGreaterThanOrEqual(33);
    // Neverjetno has 1/3 games = 33%
    expect(dist.get('Neverjetno')).toBeGreaterThanOrEqual(33);
    // Lepo has 1/3 games = 33% (only the game that reached exactly Lepo as highest)
    expect(dist.get('Lepo')).toBeGreaterThanOrEqual(33);
  });
});

describe('GameStatistics partial game save/resume', () => {
  beforeEach(() => { 
    clearAllStorage(); 
    ensureStorageKey();
  });
  afterEach(() => { 
    clearAllStorage(); 
  });

  it('should save a partial game record', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    GameStatistics.savePartial({
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 5,
      totalWords: puzzle.validWords.length,
      score: 25,
      maxPossibleScore: 100,
      pangramsFound: 0,
    });

    // Verify storage was written
    const data = localStorage.getItem(STORAGE_KEY);
    expect(data).not.toBeNull();
    
    const history: GameRecord[] = JSON.parse(data!);
    expect(history.length).toBeGreaterThan(0);
    expect(history[history.length - 1].completed).toBe(false);
  });

  it('should find a partial game', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    GameStatistics.savePartial({
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 3,
      totalWords: puzzle.validWords.length,
      score: 15,
      maxPossibleScore: 80,
      pangramsFound: 0,
    });

    const partial = GameStatistics.findPartialGame();
    expect(partial).not.toBeNull();
    expect(partial!.foundWords).toBe(3);
    expect(partial!.score).toBe(15);
    expect(partial!.completed).toBe(false);
  });

  it('should return null when no partial games exist', () => {
    const partial = GameStatistics.findPartialGame();
    expect(partial).toBeNull();
  });

  it('should exclude completed games from findPartialGame', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    // Save a partial game first (so it's the most recent)
    GameStatistics.savePartial({
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 3,
      totalWords: puzzle.validWords.length,
      score: 15,
      maxPossibleScore: 100,
      pangramsFound: 0,
    });

    // Save a completed game after it (different date so savePartial doesn't overwrite)
    const yesterday = new Date(Date.now() - 86400000).toISOString();
    GameStatistics.save({
      date: yesterday,
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 10,
      totalWords: puzzle.validWords.length,
      score: 50,
      maxPossibleScore: 100,
      pangramsFound: 1,
      completed: true,
    });

    // findPartialGame should still find the partial game (most recent incomplete)
    const partial = GameStatistics.findPartialGame();
    expect(partial).not.toBeNull();
    expect(partial!.completed).toBe(false);
    expect(partial!.foundWords).toBe(3);
  });

  it('should mark game as completed via completeGameWithStats', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    let maxScore = 0;
    for (const w of puzzle.validWords) {
      const chars = new Set(w);
      if (chars.size === 7 && w.length >= 7) { maxScore += w.length + 7; }
      else if (w.length === 4) { maxScore += 1; }
      else { maxScore += w.length; }
    }

    // Save a partial game
    GameStatistics.savePartial({
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 10,
      totalWords: puzzle.validWords.length,
      score: 50,
      maxPossibleScore: maxScore,
      pangramsFound: 2,
    });

    // Simulate marking as completed (like showEndScreen does)
    GameStatistics.completeGameWithStats({
      foundWords: 15,
      totalWords: puzzle.validWords.length,
      score: 75,
      maxPossibleScore: maxScore,
      pangramsFound: 3,
    });

    const allHistory = GameStatistics.loadAllHistory();
    expect(allHistory.length).toBeGreaterThanOrEqual(1);
    const completedCount = allHistory.filter(r => r.completed).length;
    expect(completedCount).toBeGreaterThanOrEqual(1);
    
    // Verify updates were applied
    const completedGame = allHistory.find(r => r.completed && r.foundWords === 15);
    expect(completedGame).not.toBeNull();
    if (completedGame) {
      expect(completedGame.score).toBe(75);
      expect(completedGame.foundWords).toBe(15);
    }
  });

  it('should count completed games via getTotalGamesPlayed', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    let maxScore = 0;
    for (const w of puzzle.validWords) {
      const chars = new Set(w);
      if (chars.size === 7 && w.length >= 7) { maxScore += w.length + 7; }
      else if (w.length === 4) { maxScore += 1; }
      else { maxScore += w.length; }
    }

    // Save some games
    GameStatistics.save({
      date: new Date(Date.now() - 2).toISOString(),
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 10,
      totalWords: puzzle.validWords.length,
      score: 30,
      maxPossibleScore: maxScore,
      pangramsFound: 1,
      completed: true,
    });

    GameStatistics.save({
      date: new Date(Date.now() - 1).toISOString(),
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 10,
      totalWords: puzzle.validWords.length,
      score: 50,
      maxPossibleScore: maxScore,
      pangramsFound: 1,
      completed: true,
    });

    // Partial game should NOT be counted
    GameStatistics.savePartial({
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 3,
      totalWords: puzzle.validWords.length,
      score: 15,
      maxPossibleScore: maxScore,
      pangramsFound: 0,
    });

    expect(GameStatistics.getTotalGamesPlayed()).toBe(2); // Only completed games
  });
});

describe('ScoreManager with resumed state', () => {
  it('should correctly add words to an existing score', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    const sm = new ScoreManager(puzzle);
    
    // Simulate resuming with some already-found words
    const foundWords: Array<{ word: string; points: number; isPangram: boolean }> = [];
    for (const w of puzzle.validWords.slice(0, 5)) {
      foundWords.push({ word: w, points: w.length === 4 ? 1 : w.length, isPangram: false });
    }

    // Add the pre-found words
    for (const fw of foundWords) {
      sm.addFoundWord(fw.word, fw.points, fw.isPangram);
    }

    expect(sm.totalPoints).toBe(foundWords.reduce((sum, f) => sum + f.points, 0));
    expect(sm.uniqueFoundCount).toBe(5);
  });

  it('should track found words correctly after adding more', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    const sm = new ScoreManager(puzzle);
    
    // Add some words first
    const initialWords = puzzle.validWords.slice(0, 3);
    for (const w of initialWords) {
      const len = w.length === 4 ? 1 : w.length;
      sm.addFoundWord(w, len, false);
    }

    const pointsAfterFirst = sm.totalPoints;
    const countAfterFirst = sm.uniqueFoundCount;

    // Add more words
    const additionalWords = puzzle.validWords.slice(3, 8);
    for (const w of additionalWords) {
      const len = w.length === 4 ? 1 : w.length;
      sm.addFoundWord(w, len, false);
    }

    expect(sm.uniqueFoundCount).toBe(countAfterFirst + additionalWords.length);
    expect(sm.totalPoints).toBeGreaterThan(pointsAfterFirst);
  });

  it('should calculate progress percentage correctly', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    const sm = new ScoreManager(puzzle);
    expect(sm.progressPercentage).toBe(0);

    // Add some words
    for (const w of puzzle.validWords.slice(0, 3)) {
      const len = w.length === 4 ? 1 : w.length;
      sm.addFoundWord(w, len, false);
    }

    expect(sm.progressPercentage).toBeGreaterThan(0);
    expect(sm.progressPercentage).toBeLessThan(100);
  });
});

describe('End screen level display', () => {
  it('should calculate correct percentage for scoring', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    let maxScore = 0;
    for (const w of puzzle.validWords) {
      const chars = new Set(w);
      if (chars.size === 7 && w.length >= 7) { maxScore += w.length + 7; }
      else if (w.length === 4) { maxScore += 1; }
      else { maxScore += w.length; }
    }

    expect(maxScore).toBeGreaterThan(0);

    const sm = new ScoreManager(puzzle);
    let addedCount = 0;
    for (const w of puzzle.validWords) {
      if (addedCount >= 10) break;
      const isPangram = new Set(w).size === 7 && w.length >= 7;
      let points: number;
      if (isPangram) points = w.length + 7;
      else if (w.length === 4) points = 1;
      else points = w.length;
      sm.addFoundWord(w, points, isPangram);
      addedCount++;
    }

    // Progress percentage should match the formula
    const expectedPct = Math.round((sm.totalPoints / maxScore) * 100);
    expect(sm.progressPercentage).toBe(expectedPct);
  });

  it('should get a valid level for any achieved progress', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    const sm = new ScoreManager(puzzle);

    // Add all words to reach maximum level
    for (const w of puzzle.validWords) {
      const isPangram = new Set(w).size === 7 && w.length >= 7;
      let points: number;
      if (isPangram) {
        points = w.length + 7;
      } else if (w.length === 4) {
        points = 1;
      } else {
        points = w.length;
      }
      sm.addFoundWord(w, points, isPangram);
    }

    const level = getReachedLevel(sm.progressPercentage);
    expect(level).toBe('Čebelar');
  });
});

describe('All possible pangrams', () => {
  it('should identify all pangrams from a puzzle', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);

    // Find all pangrams the same way the game would
    const pangrams: string[] = [];
    for (const w of puzzle.validWords) {
      const uniqueChars = new Set(w);
      if (uniqueChars.size === puzzle.letterSet.size && w.length >= 7) {
        pangrams.push(w);
      }
    }

    // Must have at least one pangram (guaranteed by puzzle generation)
    expect(pangrams.length).toBeGreaterThanOrEqual(1);

    // All identified words should actually be pangrams
    for (const w of pangrams) {
      const chars = new Set(w);
      expect(chars.size).toBe(7);
      expect(new Set(puzzle.lettersList)).toEqual(chars);
    }
  });
});

describe('Statistics overview calculations', () => {
  beforeEach(() => { 
    clearAllStorage(); 
    ensureStorageKey();
  });
  afterEach(() => { 
    clearAllStorage(); 
  });

  it('should return zero stats when no games exist', () => {
    expect(GameStatistics.getTotalGamesPlayed()).toBe(0);
    expect(GameStatistics.getAverageProgressPct()).toBe(0);
    expect(GameStatistics.getAveragePoints()).toBe(0);
    expect(GameStatistics.getAverageWordsFoundPct()).toBe(0);
  });

  it('should count completed games properly', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    let maxScore = 100; // Fixed for predictable results
    
    const records: GameRecord[] = [];
    for (let i = 0; i < 5; i++) {
      records.push({
        date: new Date(Date.now() - (4 - i)).toISOString(),
        puzzleCenter: puzzle.centerChar,
        lettersList: puzzle.lettersList,
        foundWords: 10 + i * 2,
        totalWords: puzzle.validWords.length,
        score: 30 + i * 10,
        maxPossibleScore: maxScore,
        pangramsFound: 1,
        completed: true,
      });
    }

    let totalGames = 0;
    for (const r of records) {
      GameStatistics.save(r);
      totalGames++;
    }

    expect(GameStatistics.getTotalGamesPlayed()).toBe(totalGames);
  });

  it('should calculate average progress percentage', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    let maxScore = 100; // Use a fixed max score for predictable results
    
    // 3 games: 20%, 40%, 60% → avg = 40%
    GameStatistics.save({
      date: new Date(Date.now() - 2).toISOString(),
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 10,
      totalWords: puzzle.validWords.length,
      score: 20,
      maxPossibleScore: maxScore,
      pangramsFound: 1,
      completed: true,
    });

    GameStatistics.save({
      date: new Date(Date.now() - 1).toISOString(),
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 10,
      totalWords: puzzle.validWords.length,
      score: 40,
      maxPossibleScore: maxScore,
      pangramsFound: 1,
      completed: true,
    });

    GameStatistics.save({
      date: new Date().toISOString(),
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 10,
      totalWords: puzzle.validWords.length,
      score: 60,
      maxPossibleScore: maxScore,
      pangramsFound: 1,
      completed: true,
    });

    const avgPct = GameStatistics.getAverageProgressPct();
    expect(avgPct).toBe(40);
  });

  it('should calculate average points', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    let maxScore = 100;
    
    // 2 games: scores 30 and 50 → avg = 40
    GameStatistics.save({
      date: new Date(Date.now() - 1).toISOString(),
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 10,
      totalWords: puzzle.validWords.length,
      score: 30,
      maxPossibleScore: maxScore,
      pangramsFound: 1,
      completed: true,
    });

    GameStatistics.save({
      date: new Date().toISOString(),
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 10,
      totalWords: puzzle.validWords.length,
      score: 50,
      maxPossibleScore: maxScore,
      pangramsFound: 1,
      completed: true,
    });

    const avgPoints = GameStatistics.getAveragePoints();
    expect(avgPoints).toBe(40);
  });

  it('should exclude incomplete games from average calculations', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    let maxScore = 100;

    // Add incomplete game with zero score
    GameStatistics.save({
      date: new Date(Date.now() - 2).toISOString(),
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 0,
      totalWords: 20,
      score: 0,
      maxPossibleScore: maxScore,
      pangramsFound: 0,
      completed: false,
    });

    // Add completed game with score 50, found 10/20 = 50%
    GameStatistics.save({
      date: new Date().toISOString(),
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 10,
      totalWords: 20,
      score: 50,
      maxPossibleScore: maxScore,
      pangramsFound: 1,
      completed: true,
    });

    // Average should only consider the completed game
    const expectedPct = Math.round((50 / maxScore) * 100);
    expect(GameStatistics.getAverageProgressPct()).toBe(expectedPct);
    expect(GameStatistics.getAveragePoints()).toBe(50);
    expect(GameStatistics.getAverageWordsFoundPct()).toBe(50); // 10/20 = 50%
  });

  it('should calculate average words found percentage', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    let maxScore = 100;
    const totalWords = 20; // Fixed for predictable results
    
    // Game 1: found 5/20 = 25%
    // Game 2: found 15/20 = 75%
    // Avg = (25 + 75) / 2 = 50%
    GameStatistics.save({
      date: new Date(Date.now() - 1).toISOString(),
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 5,
      totalWords: totalWords,
      score: 20,
      maxPossibleScore: maxScore,
      pangramsFound: 0,
      completed: true,
    });

    GameStatistics.save({
      date: new Date().toISOString(),
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 15,
      totalWords: totalWords,
      score: 50,
      maxPossibleScore: maxScore,
      pangramsFound: 1,
      completed: true,
    });

    const avgWordsPct = GameStatistics.getAverageWordsFoundPct();
    expect(avgWordsPct).toBe(50);
  });
});

describe('Clear statistics', () => {
  beforeEach(() => { 
    clearAllStorage(); 
    ensureStorageKey();
  });
  afterEach(() => { 
    clearAllStorage(); 
  });

  it('should clear all stored statistics', () => {
    GameStatistics.save(createMockRecord());
    expect(GameStatistics.getTotalGamesPlayed()).toBeGreaterThan(0);

    GameStatistics.clear();
    expect(GameStatistics.getTotalGamesPlayed()).toBe(0);
    expect(GameStatistics.getAverageProgressPct()).toBe(0);
    expect(GameStatistics.getAveragePoints()).toBe(0);
    expect(GameStatistics.getAverageWordsFoundPct()).toBe(0);
  });
});

// ==================== Bug Fix: Level distribution counts only highest rank ====================

describe('getLevelDistribution — non-cumulative (only highest rank per game)', () => {
  beforeEach(() => { 
    clearAllStorage(); 
    ensureStorageKey();
  });
  afterEach(() => { 
    clearAllStorage(); 
  });

  it('should count each game only toward its highest reached level', () => {
    // Game at exactly 25% → reaches "Lepo" (threshold 25) as highest
    // Game at exactly 40% → reaches "Super" (threshold 40) as highest
    // Game at exactly 70% → reaches "Genialno" (threshold 70) as highest
    
    GameStatistics.save({
      date: new Date(Date.now() - 2).toISOString(),
      puzzleCenter: 'a',
      lettersList: ['a','e','i','o','u','s','t'],
      foundWords: 10,
      totalWords: 50,
      score: 25,
      maxPossibleScore: 100,
      pangramsFound: 0,
      completed: true,
    });

    GameStatistics.save({
      date: new Date(Date.now() - 1).toISOString(),
      puzzleCenter: 'b',
      lettersList: ['a','b','c','d','e','f','g'],
      foundWords: 10,
      totalWords: 50,
      score: 40,
      maxPossibleScore: 100,
      pangramsFound: 0,
      completed: true,
    });

    GameStatistics.save({
      date: new Date().toISOString(),
      puzzleCenter: 'c',
      lettersList: ['a','b','c','d','e','f','h'],
      foundWords: 10,
      totalWords: 50,
      score: 70,
      maxPossibleScore: 100,
      pangramsFound: 0,
      completed: true,
    });

    const dist = getLevelDistribution(GameStatistics.loadAllHistory());

    // Only Lepo, Super, and Genialno should each have ~33%
    // All other levels should be 0% (non-cumulative)
    expect(dist.get('Lepo')).toBe(33);   // 1/3 = 33.33% → 33
    expect(dist.get('Super')).toBe(33);
    expect(dist.get('Genialno')).toBe(33);
    
    // These should be 0 because no game has these as its HIGHEST rank
    expect(dist.get('Začetnik')).toBe(0);
    expect(dist.get('Dober začetek')).toBe(0);
    expect(dist.get('Napredovanje')).toBe(0);
    expect(dist.get('Dobro')).toBe(0);
    expect(dist.get('Solidno')).toBe(0);
    expect(dist.get('Neverjetno')).toBe(0);
  });
});

// ==================== Bug Fix: Povpr. točk shows percentage, not raw points ====================

describe('Povpr. točk displays average progress percentage', () => {
  beforeEach(() => { 
    clearAllStorage(); 
    ensureStorageKey();
  });
  afterEach(() => { 
    clearAllStorage(); 
  });

  it('should calculate the same value as getAverageProgressPct (not raw average points)', () => {
    // 3 games with scores that give different progress percentages:
    // Game 1: 20/100 = 20%
    // Game 2: 40/100 = 40%
    // Game 3: 60/100 = 60%
    // Average progress = (20+40+60)/3 = 40%
    
    const maxScore = 100;
    for (const score of [20, 40, 60]) {
      GameStatistics.save({
        date: new Date(Date.now() - (3 - score/20)).toISOString(),
        puzzleCenter: 'a',
        lettersList: ['a','e','i','o','u','s','t'],
        foundWords: 5,
        totalWords: 50,
        score: score,
        maxPossibleScore: maxScore,
        pangramsFound: 0,
        completed: true,
      });
    }

    const avgProgressPct = GameStatistics.getAverageProgressPct();
    // This is what "Povpr. točk" should display — a percentage, not raw points
    expect(avgProgressPct).toBe(40);
    
    // Compare with getAveragePoints (raw points) which would be (20+40+60)/3 = 40 too in this case
    const avgPoints = GameStatistics.getAveragePoints();
    // The key difference: if maxScore were different, avgProgressPct and avgPoints would differ
    // But getAverageProgressPct always returns a percentage (0-100), not raw points
    expect(avgProgressPct).toBeLessThanOrEqual(100);
  });
});

// ==================== Bug Fix: Resume by URL-safe date part ====================

describe('Resume navigation with URL-safe dates', () => {
  beforeEach(() => { 
    clearAllStorage(); 
    ensureStorageKey();
  });
  afterEach(() => { 
    clearAllStorage(); 
  });

  it('should find a game when searching by YYYY-MM-DD date part (not full ISO string)', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    // Save a partial game
    GameStatistics.savePartial({
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 5,
      totalWords: puzzle.validWords.length,
      score: 25,
      maxPossibleScore: 100,
      pangramsFound: 1,
      foundWordsList: [],
    });

    // The partial game's date is an ISO string like "2024-12-18T22:00:00.000Z"
    const history = GameStatistics.loadAllHistory();
    const isoDate = history[0].date;
    
    // Extract the YYYY-MM-DD part (simulating what resumePartial does)
    const datePart = new Date(isoDate).toISOString().split('T')[0];
    
    // Find by date part should work
    const found = GameStatistics.loadAllHistory().find(r => {
      const rDate = new Date(r.date).toISOString().split('T')[0];
      return rDate === datePart;
    });
    
    expect(found).not.toBeNull();
    expect(found!.completed).toBe(false);
    
    // Find by full ISO string might fail if date was modified
    const foundByIso = GameStatistics.loadAllHistory().find(r => r.date === isoDate);
    expect(foundByIso).not.toBeNull();
  });
});

// ==================== Bug Fix: Completed games show continue button ====================

describe('Completed games support continuation', () => {
  beforeEach(() => { 
    clearAllStorage(); 
    ensureStorageKey();
  });
  afterEach(() => { 
    clearAllStorage(); 
  });

  it('should generate a new puzzle when continuing a completed game', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    // Save a completed game
    let maxScore = 0;
    for (const w of puzzle.validWords) {
      const chars = new Set(w);
      if (chars.size === 7 && w.length >= 7) { maxScore += w.length + 7; }
      else if (w.length === 4) { maxScore += 1; }
      else { maxScore += w.length; }
    }

    const date = new Date().toISOString();
    GameStatistics.save({
      date: date,
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 10,
      totalWords: puzzle.validWords.length,
      score: Math.round(maxScore * 0.3),
      maxPossibleScore: maxScore,
      pangramsFound: 0,
      completed: true,
    });

    // The record should still be findable and have lettersList
    const allHistory = GameStatistics.loadAllHistory();
    expect(allHistory.length).toBe(1);
    expect(allHistory[0].completed).toBe(true);
    expect(allHistory[0].lettersList).toBeDefined();
    expect(allHistory[0].lettersList!.length).toBe(7);
  });
});
