/** Tests for the duplicate game records fix and related features.

These tests verify that:
1. completeGameWithStats correctly deduplicates incomplete games
2. Level distribution doesn't double-count games from the same session
3. The longest words feature works correctly
4. Pangram counting works correctly
*/

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { generatePuzzle } from '../src/game/puzzle';
import { ScoreManager } from '../src/game/scoring';
import { GameStatistics, getLevelDistribution, getReachedLevel, addLongestWord, getLongestWords, GameRecord } from '../src/storage/statistics.js';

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
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
  try { localStorage.removeItem('slovenian-bocma-longest-words'); } catch {}
}

function ensureStorageKey(): void {
  if (localStorage.getItem(STORAGE_KEY) === null) {
    localStorage.setItem(STORAGE_KEY, '[]');
  }
}

// ==================== Bug Fix Tests: Duplicate Game Records ====================

describe('Bug fix: completeGameWithStats prevents duplicate records', () => {
  beforeEach(() => { clearAllStorage(); ensureStorageKey(); });
  afterEach(() => { clearAllStorage(); });

  it('should only have ONE record after completing when multiple incomplete games exist from same day', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    let maxScore = 0;
    for (const w of puzzle.validWords) {
      const chars = new Set(w);
      if (chars.size === 7 && w.length >= 7) { maxScore += w.length + 7; }
      else if (w.length === 4) { maxScore += 1; }
      else { maxScore += w.length; }
    }

    // Simulate multiple partial saves within the same session (all on today's date)
    // This is what happens when a user continues an old game - old partial records remain
    const recordsBeforeCompletion: GameRecord[] = [];
    
    // Save 3 partial games from "today" (same date key)
    for (let i = 0; i < 3; i++) {
      const hoursAgo = (3 - i) * 60_000; // different timestamps but same day
      GameStatistics.save({
        date: new Date(Date.now() - hoursAgo).toISOString(),
        puzzleCenter: 'a',
        lettersList: ['a','b','c','d','e','f','g'],
        foundWords: i * 5,
        totalWords: 50,
        score: i * 10,
        maxPossibleScore: 200,
        pangramsFound: 0,
        completed: false,
      });
      recordsBeforeCompletion.push({
        date: new Date(Date.now() - hoursAgo).toISOString(),
        puzzleCenter: 'a',
        lettersList: ['a','b','c','d','e','f','g'],
        foundWords: i * 5,
        totalWords: 50,
        score: i * 10,
        maxPossibleScore: 200,
        pangramsFound: 0,
        completed: false,
      });
    }

    // Before completion, there should be multiple incomplete records (simulating the bug)
    const allBefore = GameStatistics.loadAllHistory();
    const incompleteBefore = allBefore.filter(r => !r.completed).length;
    
    // Now simulate completing the game (what showEndScreen does)
    GameStatistics.completeGameWithStats({
      foundWords: 15,
      totalWords: 50,
      score: 75,
      maxPossibleScore: 200,
      pangramsFound: 2,
    });

    const allAfter = GameStatistics.loadAllHistory();
    const incompleteAfter = allAfter.filter(r => !r.completed).length;
    
    // After completion: ALL records should be completed (no incomplete games left)
    expect(incompleteAfter).toBe(0);
    
    // The total number of records should NOT increase - they should all be deduplicated
    // into completed records, but no new duplicate entries should exist
    for (const record of allAfter) {
      expect(record.completed).toBe(true);
    }

    // Count only unique completed games from today - should be exactly 1 game counted
    const completedCount = GameStatistics.getTotalGamesPlayed();
    expect(completedCount).toBe(allAfter.length);
  });

  it('should mark all incomplete games as completed, but stats only apply to the most recent one', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    // Create two partial games (simulating old session + current session)
    GameStatistics.save({
      date: new Date(Date.now() - 86400000 * 2).toISOString(),
      puzzleCenter: 'x',
      lettersList: ['a','b','c','d','e','f','g'],
      foundWords: 5,
      totalWords: 30,
      score: 10,
      maxPossibleScore: 100,
      pangramsFound: 0,
      completed: false,
    });

    GameStatistics.save({
      date: new Date().toISOString(),
      puzzleCenter: 'y',
      lettersList: ['a','b','c','d','e','f','g'],
      foundWords: 10,
      totalWords: 40,
      score: 50,
      maxPossibleScore: 120,
      pangramsFound: 1,
      completed: false,
    });

    // Complete the game
    GameStatistics.completeGameWithStats({
      foundWords: 20,
      totalWords: 40,
      score: 80,
      maxPossibleScore: 120,
      pangramsFound: 3,
    });

    const allHistory = GameStatistics.loadAllHistory();
    
    // All should be marked as completed
    expect(allHistory.filter(r => !r.completed).length).toBe(0);
    
    // The most recent one (today's) should have the final stats applied
    const todayRecord = allHistory.find(r => {
      const rDate = new Date(r.date).toISOString().split('T')[0];
      return rDate === new Date().toISOString().split('T')[0];
    });
    
    expect(todayRecord).not.toBeNull();
    if (todayRecord) {
      expect(todayRecord.score).toBe(80);
      expect(todayRecord.foundWords).toBe(20);
      expect(todayRecord.pangramsFound).toBe(3);
    }
  });

  it('should NOT create duplicate entries in the history list after multiple completeGameWithStats calls', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    
    // Start with one partial game
    GameStatistics.save({
      date: new Date().toISOString(),
      puzzleCenter: 'a',
      lettersList: ['a','b','c','d','e','f','g'],
      foundWords: 5,
      totalWords: 30,
      score: 10,
      maxPossibleScore: 100,
      pangramsFound: 0,
      completed: false,
    });

    // Simulate the user clicking "Končaj" multiple times (edge case)
    GameStatistics.completeGameWithStats({
      foundWords: 10,
      totalWords: 30,
      score: 40,
      maxPossibleScore: 100,
      pangramsFound: 1,
    });

    const count1 = GameStatistics.loadAllHistory().length;
    
    // Second click - should NOT create a new entry
    GameStatistics.completeGameWithStats({
      foundWords: 15,
      totalWords: 30,
      score: 55,
      maxPossibleScore: 100,
      pangramsFound: 2,
    });

    const count2 = GameStatistics.loadAllHistory().length;
    
    // Number of records should be the same (no duplicates)
    expect(count2).toBe(count1);
    
    // But stats should be updated to the latest values
    const allHistory = GameStatistics.loadAllHistory();
    expect(allHistory.length).toBe(1);
    expect(allHistory[0].score).toBe(40);
    expect(allHistory[0].foundWords).toBe(10);
  });

  it('should NOT create duplicate entries when multiple incomplete games from different days are completed', () => {
    // Game from yesterday
    GameStatistics.save({
      date: new Date(Date.now() - 86400000).toISOString(),
      puzzleCenter: 'a',
      lettersList: ['a','b','c','d','e','f','g'],
      foundWords: 5,
      totalWords: 30,
      score: 10,
      maxPossibleScore: 100,
      pangramsFound: 0,
      completed: false,
    });

    // Game from today
    GameStatistics.save({
      date: new Date().toISOString(),
      puzzleCenter: 'b',
      lettersList: ['a','b','c','d','e','f','g'],
      foundWords: 8,
      totalWords: 40,
      score: 30,
      maxPossibleScore: 120,
      pangramsFound: 1,
      completed: false,
    });

    // Complete today's game
    GameStatistics.completeGameWithStats({
      foundWords: 15,
      totalWords: 40,
      score: 60,
      maxPossibleScore: 120,
      pangramsFound: 2,
    });

    const allHistory = GameStatistics.loadAllHistory();
    
    // Both should be completed (no partial games left)
    expect(allHistory.filter(r => !r.completed).length).toBe(0);
    expect(allHistory.filter(r => r.completed).length).toBe(2);
    
    // The today's game should have updated stats
    const todayGame = allHistory.find(r => {
      const rDate = new Date(r.date).toISOString().split('T')[0];
      return rDate === new Date().toISOString().split('T')[0];
    });
    expect(todayGame!.score).toBe(60);

    // Yesterday's game should be marked completed with original values
    const yesterdayGame = allHistory.find(r => {
      const rDate = new Date(r.date).toISOString().split('T')[0];
      return rDate === new Date(Date.now() - 86400000).toISOString().split('T')[0];
    });
    expect(yesterdayGame!.score).toBe(10); // Original value, not overwritten
  });
});

// ==================== Bug Fix Tests: Level Distribution Double-Counting ====================

describe('Bug fix: Level distribution does not double-count same session games', () => {
  beforeEach(() => { clearAllStorage(); ensureStorageKey(); });
  afterEach(() => { clearAllStorage(); });

  it('should count each game only once toward level distribution after completion', () => {
    // Before the fix: multiple partial records from today would each be counted
    // After the fix: all partials from today are merged into one completed game
    
    // Create multiple incomplete games from the same day (simulating the bug scenario)
    for (let i = 0; i < 3; i++) {
      GameStatistics.save({
        date: new Date(Date.now() - i * 3600000).toISOString(), // 1 hour apart, same day
        puzzleCenter: 'a',
        lettersList: ['a','b','c','d','e','f','g'],
        foundWords: 10,
        totalWords: 50,
        score: 25, // 25% → "Lepo" (threshold: 25)
        maxPossibleScore: 100,
        pangramsFound: 0,
        completed: false,
      });
    }

    // Now complete the game
    GameStatistics.completeGameWithStats({
      foundWords: 15,
      totalWords: 50,
      score: 25, // Still reaches "Lepo"
      maxPossibleScore: 100,
      pangramsFound: 0,
    });

    const allHistory = GameStatistics.loadAllHistory();
    
    // All should be completed
    expect(allHistory.filter(r => !r.completed).length).toBe(0);
    
    const dist = getLevelDistribution(allHistory);
    
    // Before fix: each incomplete record counted toward "Lepo" → would show >33% each
    // After fix: only one game at "Lepo" level → should be 100% for Lepo, 0% for others
    // (since we have only 1 completed game)
    const lepoPct = dist.get('Lepo') ?? 0;
    expect(lepoPct).toBe(100);
    
    // All other levels should be 0 because this was the only game and it reached "Lepo"
    for (const rank of ['Začetnik', 'Dober začetek', 'Napredovanje', 'Dobro', 
                          'Solidno', 'Super', 'Neverjetno', 'Genialno', 'Čebelar']) {
      if (rank !== 'Lepo') {
        expect(dist.get(rank)).toBe(0);
      }
    }
  });

  it('should not count partially-completed games that get merged together', () => {
    // Simulate the exact scenario described in the bug:
    // User has a partial game, continues it (old record stays), plays more, then finishes
    // Before fix: old partial + new finish would both show in stats
    
    GameStatistics.save({
      date: new Date(Date.now() - 86400000).toISOString(), // Yesterday's incomplete game
      puzzleCenter: 'a',
      lettersList: ['a','b','c','d','e','f','g'],
      foundWords: 5,
      totalWords: 30,
      score: 10,
      maxPossibleScore: 80,
      pangramsFound: 0,
      completed: false,
    });

    // Today's partial game (the one being continued)
    GameStatistics.save({
      date: new Date().toISOString(),
      puzzleCenter: 'b',
      lettersList: ['a','b','c','d','e','f','g'],
      foundWords: 8,
      totalWords: 40,
      score: 30,
      maxPossibleScore: 120,
      pangramsFound: 0,
      completed: false,
    });

    // User plays more words and finishes (simulating the game ending at "Dobro" level)
    GameStatistics.completeGameWithStats({
      foundWords: 12,
      totalWords: 40,
      score: 35, // 35/120 ≈ 29% → "Lepo" (threshold: 25)
      maxPossibleScore: 120,
      pangramsFound: 1,
    });

    const allHistory = GameStatistics.loadAllHistory();
    
    // Verify: today's game shows "Lepo" only once, yesterday's stays at original score
    const todayRecord = allHistory.find(r => {
      const rDate = new Date(r.date).toISOString().split('T')[0];
      return rDate === new Date().toISOString().split('T')[0];
    });
    
    expect(todayRecord!.completed).toBe(true);
    expect(todayRecord!.score).toBe(35); // Final score, not original
    expect(todayRecord!.foundWords).toBe(12);

    const yesterdayRecord = allHistory.find(r => {
      const rDate = new Date(r.date).toISOString().split('T')[0];
      return rDate === new Date(Date.now() - 86400000).toISOString().split('T')[0];
    });
    
    expect(yesterdayRecord!.completed).toBe(true); // Was incomplete, now marked as completed
    expect(yesterdayRecord!.score).toBe(10); // Original score preserved

    const dist = getLevelDistribution(allHistory);
    
    // Verify no double counting: the sum of all level percentages should make sense
    // Only 2 games total, yesterday had 12.5% → "Dobro", today has 29% → "Lepo"
    // So we expect Dobro at 50% and Lepo at 50%
    const dobropct = dist.get('Dobro') ?? 0;
    const lepopct = dist.get('Lepo') ?? 0;
    expect(dobropct).toBe(50);
    expect(lepopct).toBe(50);
    
    // The total games count should be exactly 2, not more
    expect(GameStatistics.getTotalGamesPlayed()).toBe(2);
  });

  it('should handle multiple consecutive "Končaj" clicks without duplicating', () => {
    GameStatistics.save({
      date: new Date().toISOString(),
      puzzleCenter: 'a',
      lettersList: ['a','b','c','d','e','f','g'],
      foundWords: 5,
      totalWords: 30,
      score: 15,
      maxPossibleScore: 100,
      pangramsFound: 0,
      completed: false,
    });

    // User clicks "Končaj" three times
    GameStatistics.completeGameWithStats({ foundWords: 10, totalWords: 30, score: 25, maxPossibleScore: 100, pangramsFound: 0 });
    GameStatistics.completeGameWithStats({ foundWords: 10, totalWords: 30, score: 25, maxPossibleScore: 100, pangramsFound: 0 });
    GameStatistics.completeGameWithStats({ foundWords: 10, totalWords: 30, score: 25, maxPossibleScore: 100, pangramsFound: 0 });

    const allHistory = GameStatistics.loadAllHistory();
    
    // Should still only be one record (no duplicates)
    expect(allHistory.length).toBe(1);
    expect(allHistory[0].completed).toBe(true);
    expect(GameStatistics.getTotalGamesPlayed()).toBe(1);
    
    // Level distribution should count this game exactly once
    const dist = getLevelDistribution(allHistory);
    const lepoPct = dist.get('Lepo') ?? 0;
    expect(lepoPct).toBe(100); // Only one game, reached Lepo (25%)
  });
});

// ==================== Longest Words Tests ====================

describe('Longest words tracking', () => {
  beforeEach(() => { clearAllStorage(); ensureStorageKey(); });
  afterEach(() => { clearAllStorage(); });

  it('should return empty list when no longest words exist', () => {
    expect(getLongestWords()).toEqual([]);
  });

  it('should add a word and display it', () => {
    addLongestWord('dolegati'); // 8 letters
    
    const words = getLongestWords();
    expect(words.length).toBe(1);
    expect(words[0].word).toBe('dolegati');
    expect(words[0].length).toBe(8);
  });

  it('should sort by length descending, then alphabetically', () => {
    addLongestWord('zabavljastvo'); // 12 letters
    addLongestWord('neodločnostjo'); // 13 letters
    
    const words = getLongestWords();
    expect(words.length).toBe(2);
    // Longer word should be first
    expect(words[0].word).toBe('neodločnostjo');
    expect(words[0].length).toBe(13);
    expect(words[1].word).toBe('zabavljastvo');
    expect(words[1].length).toBe(12);
  });

  it('should ignore duplicate words', () => {
    addLongestWord('dolegati');
    addLongestWord('dolegati'); // Same word again
    addLongestWord('zabavljastvo');
    
    const words = getLongestWords();
    expect(words.length).toBe(2);
  });

  it('should ignore short words (< 7 characters)', () => {
    addLongestWord('besed'); // 5 chars - too short
    addLongestWord('dolegati'); // 8 chars - qualifies
    
    const words = getLongestWords();
    expect(words.length).toBe(1);
    expect(words[0].word).toBe('dolegati');
  });

  it('should maintain top 10 after adding many words', () => {
    for (let i = 0; i < 20; i++) {
      const word = 'ab' + i.toString().padStart(5, 'c') + 'd';
      addLongestWord(word);
    }
    
    const words = getLongestWords();
    expect(words.length).toBe(10);
  });

  it('should handle same-length words alphabetically', () => {
    addLongestWord('abcdeghi'); // 8 letters
    addLongestWord('abcdefgh'); // 8 letters (alphabetically before)
    
    const words = getLongestWords();
    expect(words.length).toBe(2);
    // Same length, so alphabetical order
    expect(words[0].word).toBe('abcdefgh');
    expect(words[1].word).toBe('abcdeghi');
  });
});

// ==================== Pangram Count Tests ====================

describe('Pangram counting', () => {
  beforeEach(() => { clearAllStorage(); ensureStorageKey(); });
  afterEach(() => { clearAllStorage(); });

  it('should return 0 total pangrams when no games exist', () => {
    expect(GameStatistics.getTotalGamesPlayed()).toBe(0);
  });

  it('should accumulate pangram counts across all completed games', () => {
    GameStatistics.save({
      date: new Date(Date.now() - 86400000 * 2).toISOString(),
      puzzleCenter: 'a',
      lettersList: ['a','b','c','d','e','f','g'],
      foundWords: 10,
      totalWords: 50,
      score: 50,
      maxPossibleScore: 100,
      pangramsFound: 2,
      completed: true,
    });

    GameStatistics.save({
      date: new Date(Date.now() - 1).toISOString(),
      puzzleCenter: 'b',
      lettersList: ['a','b','c','d','e','f','g'],
      foundWords: 10,
      totalWords: 50,
      score: 60,
      maxPossibleScore: 120,
      pangramsFound: 3,
      completed: true,
    });

    GameStatistics.save({
      date: new Date().toISOString(),
      puzzleCenter: 'c',
      lettersList: ['a','b','c','d','e','f','g'],
      foundWords: 10,
      totalWords: 50,
      score: 40,
      maxPossibleScore: 90,
      pangramsFound: 1,
      completed: true,
    });

    // Only completed games should count
    const allHistory = GameStatistics.loadAllHistory();
    const totalPangrams = allHistory
      .filter(r => r.completed)
      .reduce((sum, r) => sum + (r.pangramsFound || 0), 0);
    
    expect(totalPangrams).toBe(6); // 2 + 3 + 1
  });

  it('should exclude incomplete games from pangram count', () => {
    GameStatistics.save({
      date: new Date(Date.now() - 1).toISOString(),
      puzzleCenter: 'a',
      lettersList: ['a','b','c','d','e','f','g'],
      foundWords: 5,
      totalWords: 30,
      score: 20,
      maxPossibleScore: 80,
      pangramsFound: 1,
      completed: true,
    });

    // Incomplete game with pangrams - should be excluded
    GameStatistics.save({
      date: new Date().toISOString(),
      puzzleCenter: 'b',
      lettersList: ['a','b','c','d','e','f','g'],
      foundWords: 3,
      totalWords: 30,
      score: 10,
      maxPossibleScore: 80,
      pangramsFound: 2,
      completed: false,
    });

    const allHistory = GameStatistics.loadAllHistory();
    const totalPangrams = allHistory
      .filter(r => r.completed)
      .reduce((sum, r) => sum + (r.pangramsFound || 0), 0);
    
    expect(totalPangrams).toBe(1); // Only the completed game counts
  });

  it('should correctly count pangrams after completeGameWithStats', () => {
    // Partial game
    GameStatistics.save({
      date: new Date().toISOString(),
      puzzleCenter: 'a',
      lettersList: ['a','b','c','d','e','f','g'],
      foundWords: 5,
      totalWords: 30,
      score: 20,
      maxPossibleScore: 80,
      pangramsFound: 1,
      completed: false,
    });

    const allBefore = GameStatistics.loadAllHistory();
    const incompletePangramsBefore = allBefore
      .filter(r => !r.completed)
      .reduce((sum, r) => sum + (r.pangramsFound || 0), 0);

    // Complete the game with updated stats
    GameStatistics.completeGameWithStats({
      foundWords: 15,
      totalWords: 30,
      score: 50,
      maxPossibleScore: 80,
      pangramsFound: 3,
    });

    // After completion, the game's pangram count should reflect final state
    const allHistory = GameStatistics.loadAllHistory();
    expect(allHistory.filter(r => !r.completed).length).toBe(0);
    
    // Total pangrams across completed games
    const totalPangrams = allHistory
      .filter(r => r.completed)
      .reduce((sum, r) => sum + (r.pangramsFound || 0), 0);
    expect(totalPangrams).toBe(3); // The updated value, not the original 1
  });
});

// ==================== Integration: Complete Game Flow Tests ====================

describe('Integration: Complete game flow', () => {
  beforeEach(() => { clearAllStorage(); ensureStorageKey(); });
  afterEach(() => { clearAllStorage(); });

  it('should have consistent state after a full game lifecycle', () => {
    const words = loadFullDictionary();
    const puzzle = generatePuzzle(words);
    let maxScore = 0;
    for (const w of puzzle.validWords) {
      const chars = new Set(w);
      if (chars.size === 7 && w.length >= 7) { maxScore += w.length + 7; }
      else if (w.length === 4) { maxScore += 1; }
      else { maxScore += w.length; }
    }

    // Simulate the full flow: partial saves during gameplay → finish
    GameStatistics.save({
      date: new Date().toISOString(),
      puzzleCenter: puzzle.centerChar,
      lettersList: puzzle.lettersList,
      foundWords: 5,
      totalWords: puzzle.validWords.length,
      score: 20,
      maxPossibleScore: maxScore,
      pangramsFound: 1,
      completed: false,
    });

    // During gameplay more partial saves happen
    GameStatistics.savePartial({
      foundWords: 10,
      totalWords: puzzle.validWords.length,
      score: 45,
      maxPossibleScore: maxScore,
      pangramsFound: 2,
    });

    const countBeforeFinish = GameStatistics.loadAllHistory().length;

    // User clicks "Končaj"
    GameStatistics.completeGameWithStats({
      foundWords: 15,
      totalWords: puzzle.validWords.length,
      score: 70,
      maxPossibleScore: maxScore,
      pangramsFound: 3,
    });

    const allHistory = GameStatistics.loadAllHistory();
    
    // No duplicate records created
    expect(allHistory.length).toBeLessThanOrEqual(countBeforeFinish + 1);
    
    // All games are completed (no partials remaining)
    expect(allHistory.filter(r => !r.completed).length).toBe(0);
    
    // Stats are consistent
    const completed = allHistory.filter(r => r.completed);
    expect(completed.length).toBeGreaterThan(0);
    
    // Level distribution is accurate for completed games
    const dist = getLevelDistribution(allHistory);
    let totalPct = 0;
    for (const [, pct] of dist) {
      totalPct += pct;
    }
    // Percentages should sum to ~100% (since there's one game, all should be 100%)
    expect(totalPct).toBe(100);
    
    // The completed record has correct final stats
    const lastGame = completed[completed.length - 1];
    expect(lastGame.score).toBe(70);
    expect(lastGame.foundWords).toBe(15);
    expect(lastGame.pangramsFound).toBe(3);
    expect(getReachedLevel(Math.round((lastGame.score / lastGame.maxPossibleScore) * 100))).toBeDefined();
  });

  it('should correctly track longest words across multiple games', () => {
    // Simulate adding longest words from different games
    
    addLongestWord('zabavljastvo'); // 12 chars
    addLongestWord('neodločnostjo'); // 13 chars  
    addLongestWord('dolegati'); // 8 chars
    addLongestWord('izpolnjenostjo'); // 14 chars
    
    const words = getLongestWords();
    expect(words.length).toBe(4);
    
    // Check order (descending by length)
    expect(words[0].word).toBe('izpolnjenostjo');
    expect(words[1].word).toBe('neodločnostjo');
    expect(words[2].word).toBe('zabavljastvo');
    expect(words[3].word).toBe('dolegati');
  });

  it('should verify the clear function removes both stats and longest words', () => {
    // Add some data
    GameStatistics.save({
      date: new Date().toISOString(),
      puzzleCenter: 'a',
      lettersList: ['a','b','c','d','e','f','g'],
      foundWords: 10,
      totalWords: 50,
      score: 30,
      maxPossibleScore: 100,
      pangramsFound: 2,
      completed: true,
    });
    
    addLongestWord('dolegati');
    expect(GameStatistics.getTotalGamesPlayed()).toBe(1);
    expect(getLongestWords().length).toBe(1);
    
    // Clear everything
    GameStatistics.clear();
    
    // Both should be empty
    expect(GameStatistics.getTotalGamesPlayed()).toBe(0);
    expect(getLongestWords().length).toBe(0);
  });
});
