/** Puzzle generation for Slovenian Spelling Bee — ported from Python implementation. */

import { Puzzle } from './types.js';

const VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);

/** Generate a valid puzzle from the dictionary words. */
export function generatePuzzle(words: string[]): Puzzle {
  // Phase 1: Build per-character indices for words >= 4 chars
  const charToIndices: Map<string, number[]> = new Map();

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w.length < 4) continue;
    const uniqueChars = new Set(w.toLowerCase());
    for (const ch of uniqueChars) {
      const arr = charToIndices.get(ch);
      if (arr) {
        arr.push(i);
      } else {
        charToIndices.set(ch, [i]);
      }
    }
  }

  // Phase 2: Score center candidates — letters appearing in most unique words
  const perCharCount = new Map<string, number>();
  for (const [ch, indices] of charToIndices) {
    perCharCount.set(ch, indices.length);
  }

  const sortedCandidates = Array.from(perCharCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30)
    .map(([ch]) => ch);

  // Shuffle for randomness
  shuffleArray(sortedCandidates);

  const minWords = 6;
  const maxAttemptsPerCenter = 300;

  // Phase 3: Try each candidate center letter
  for (const centerChar of sortedCandidates) {
    const candidateIndices = charToIndices.get(centerChar);
    if (!candidateIndices || candidateIndices.length < minWords * 2) continue;

    // Sample words containing this center letter
    const sampleSize = Math.min(5000, candidateIndices.length);
    const sampledIndices = shuffleSample(candidateIndices, sampleSize);

    // Build candidate list (words with center and 3-6 unique chars)
    const candidates: Array<{ wordIndex: number; charSet: Set<string> }> = [];
    for (const idx of sampledIndices) {
      const wset = new Set(words[idx].toLowerCase());
      if (wset.size >= 3 && wset.size <= 6) {
        candidates.push({ wordIndex: idx, charSet: wset });
      }
    }

    if (candidates.length < minWords) continue;

    // Try building 7-letter sets by merging words
    for (let attempt = 0; attempt < maxAttemptsPerCenter; attempt++) {
      const shuffledCandidates = shuffleArray([...candidates]);
      let seedChars = new Set(shuffledCandidates[0].charSet);
      let unionChars = new Set(seedChars);

      // Add words until we have ~7 unique chars
      for (let j = 1; j < shuffledCandidates.length && unionChars.size < 7; j++) {
        const cand = shuffledCandidates[j];
        for (const ch of cand.charSet) {
          if (!unionChars.has(ch)) {
            unionChars.add(ch);
          }
        }
      }

      // Need exactly 7 letters
      if (unionChars.size !== 7) continue;

      // Constraint: exactly 2-3 vowels across puzzle letters
      let vowelCount = 0;
      for (const ch of unionChars) {
        if (VOWELS.has(ch)) vowelCount++;
      }
      if (vowelCount < 2 || vowelCount > 3) continue;

      // Quick pangram check
      const pangramCandidates: string[] = [];
      const seenWords = new Set<string>();

      for (const ci of candidateIndices) {
        const w = words[ci];
        if (w.length < 7) continue;
        if (seenWords.has(w)) continue;
        seenWords.add(w);

        const wSet = new Set(w.toLowerCase());
        if (wSet.size !== 7) continue;

        if (wSet.has(centerChar) && isSubsetOf(unionChars, wSet)) {
          pangramCandidates.push(w);
          if (pangramCandidates.length >= 500) break;
        }
      }

      // Check: at least one pangram in quick sample
      let hasPangram = false;
      const checkLimit = Math.min(pangramCandidates.length, 500);
      for (let j = 0; j < checkLimit; j++) {
        const wSet = new Set(pangramCandidates[j].toLowerCase());
        if (wSet.size === 7 && isSubsetOf(unionChars, wSet)) {
          hasPangram = true;
          break;
        }
      }

      if (!hasPangram) continue;

      // Find all valid words for this puzzle
      const validWords: string[] = [];
      const wordSeen = new Set<string>();

      // First add pangrams (length >= 7, uses all 7 letters)
      for (const w of pangramCandidates) {
        const wl = w.toLowerCase();
        if (!wordSeen.has(wl)) {
          wordSeen.add(wl);
          validWords.push(wl);
        }
      }

      // Also find shorter words (4-6 unique chars) that use only the 7 puzzle letters + contain center
      for (const ci of candidateIndices) {
        const w = words[ci].toLowerCase();
        if (!wordSeen.has(w)) {
          const wSet = new Set(w);
          if (wSet.size >= 3 && wSet.size <= 6 &&
              w.length >= 4 &&
              wSet.has(centerChar) &&
              isSubsetOf(wSet, unionChars)) {
            wordSeen.add(w);
            validWords.push(w);
          }
        }
      }

      // Filter: all letters must be in puzzle letter set + must contain center
      const filtered = validWords.filter((w) => {
        const wSet = new Set(w.toLowerCase());
        return isSubsetOf(wSet, unionChars) && wSet.has(centerChar);
      });

      if (filtered.length >= minWords) {
        // Final pangram validation
        const realPangrams = filtered.filter((w) => {
          const wSet = new Set(w.toLowerCase());
          return wSet.size === 7;
        });

        if (realPangrams.length >= 1) {
          const puzzle: Puzzle = {
            centerChar,
            letterSet: new Set(unionChars),
            lettersList: Array.from(unionChars).sort(),
            validWords: filtered,
            minWordLength: 4,
            pangramBonus: 7,
          };
          return puzzle;
        }
      }
    }
  }

  throw new Error(
    'Ni mogoče najti uganke z vsaj ' + minWords + ' besedami.',
  );
}

/** Rebuild a puzzle using the exact letters from a saved game. */
export function generatePuzzleFromLetters(
  words: string[],
  lettersList: string[],
  centerChar: string,
): Puzzle {
  const normalizedLetters = lettersList.map(letter => letter.toLowerCase());
  const normalizedCenter = centerChar.toLowerCase();
  const letterSet = new Set(normalizedLetters);

  // Validate the saved letters.
  if (
    normalizedLetters.length !== 7 ||
    letterSet.size !== 7 ||
    normalizedCenter.length !== 1 ||
    !letterSet.has(normalizedCenter)
  ) {
    throw new Error('Neveljavne shranjene črke uganke.');
  }

  const pangrams: string[] = [];
  const regularWords: string[] = [];
  const seenWords = new Set<string>();

  // Find all dictionary words that fit the saved puzzle.
  for (const rawWord of words) {
    const word = rawWord.trim().toLowerCase();

    if (word.length < 4 || seenWords.has(word)) continue;

    const wordLetters = new Set(word);

    if (
      wordLetters.size < 3 ||
      wordLetters.size > 7 ||
      !wordLetters.has(normalizedCenter) ||
      !isSubsetOf(wordLetters, letterSet)
    ) {
      continue;
    }

    seenWords.add(word);

    if (wordLetters.size === 7) {
      pangrams.push(word);
    } else {
      regularWords.push(word);
    }
  }

  return {
    centerChar: normalizedCenter,
    letterSet,
    lettersList: Array.from(letterSet).sort(),
    validWords: [...pangrams, ...regularWords],
    minWordLength: 4,
    pangramBonus: 7,
  };
}

/** Check if set A is a subset of set B. */
function isSubsetOf(a: Set<string>, b: Set<string>): boolean {
  for (const ch of a) {
    if (!b.has(ch)) return false;
  }
  return true;
}

/** Fisher-Yates shuffle in-place on a copy. */
function shuffleArray<T>(arr: T[]): T[] {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Sample n elements randomly from an array. */
function shuffleSample<T>(arr: T[], n: number): T[] {
  const shuffled = shuffleArray([...arr]);
  return shuffled.slice(0, Math.min(n, shuffled.length));
}
