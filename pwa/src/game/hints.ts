/** Hint system — selects target words and reveals letter patterns.
 *
 * The logic lives here (game layer) and is deliberately independent of the UI:
 *  - Target selection always picks from the SHORTEST undiscovered valid words.
 *  - The first letter of a hinted word is always revealed.
 *  - Additional hints reveal exactly one more random hidden letter per call,
 *    never the final hidden letter.
 *  - Every successful hint action increments `hintsUsed` by exactly 1.
 */

export interface HintSelectionResult {
  /** The revealed pattern, e.g. "K___". */
  pattern: string;
  /** The target word being hinted (for internal matching only — never shown). */
  word: string;
}

export class HintManager {
  private targetWord: string | null = null;
  /** Positions (indices) of the target word that are currently revealed. */
  private revealedPositions: Set<number> = new Set();
  /** Running count of hint-button clicks that produced a hint action. */
  private _hintsUsed = 0;

  private validWords: readonly string[];
  private getFoundWords: () => Iterable<string>;
  private rng: () => number;

  constructor(
    validWords: readonly string[],
    getFoundWords: () => Iterable<string>,
    rng: () => number = Math.random,
  ) {
    this.validWords = validWords;
    this.getFoundWords = getFoundWords;
    this.rng = rng;
  }

  // ==================== Public state ====================

  /** Number of hint-button clicks recorded so far. */
  get hintsUsed(): number {
    return this._hintsUsed;
  }

  /** Restore a previously saved hint-click counter (e.g. when resuming a game).
   * Older records without the field are treated as zero hints. */
  restoreHintCount(count: number): void {
    this._hintsUsed = Math.max(0, Math.floor(count) || 0);
  }

  /** The word currently being hinted, or null if no hint is active. */
  get activeTarget(): string | null {
    return this.targetWord;
  }

  /** True if a hint is active and at least one more letter could be revealed
   * (i.e. more than one underscore remains). */
  get canRevealAdditional(): boolean {
    if (!this.targetWord) return false;
    return this.hiddenCount() > 1;
  }

  /** The current hint pattern (e.g. "K___"), or null if no hint is active. */
  get pattern(): string | null {
    if (!this.targetWord) return null;
    return this.buildPattern();
  }

  /** All valid puzzle words that have not been found yet. */
  get undiscoveredWords(): string[] {
    const found = new Set(this.getFoundWords());
    const seen = new Set<string>();
    const result: string[] = [];
    for (const w of this.validWords) {
      const lower = w.toLowerCase();
      if (found.has(lower) || seen.has(lower)) continue;
      seen.add(lower);
      result.push(lower);
    }
    return result;
  }

  /** The undiscovered words with the smallest length (the only words eligible
   * for hint selection). Empty if there are no undiscovered words. */
  get shortestEligibleWords(): string[] {
    const undiscovered = this.undiscoveredWords;
    if (undiscovered.length === 0) return [];
    let minLen = Infinity;
    for (const w of undiscovered) minLen = Math.min(minLen, w.length);
    return undiscovered.filter((w) => w.length === minLen);
  }

  // ==================== Hint actions ====================

  /** Select a random target from the shortest undiscovered words and reveal
   * only its first letter. Returns null if no undiscovered word exists. */
  requestHint(): HintSelectionResult | null {
    const eligible = this.shortestEligibleWords;
    if (eligible.length === 0) return null;
    this.pickFrom(eligible);
    return { pattern: this.buildPattern(), word: this.targetWord! };
  }

  /** Reveal exactly one additional random hidden letter of the current target.
   * Returns null when no hint is active or only one hidden letter remains
   * (the final letter is never revealed). */
  revealAdditional(): HintSelectionResult | null {
    if (!this.targetWord) return null;
    if (!this.canRevealAdditional) return null;

    const hidden = this.hiddenPositions();
    const pos = hidden[Math.floor(this.rng() * hidden.length)];
    this.revealedPositions.add(pos);
    this._hintsUsed += 1;
    return { pattern: this.buildPattern(), word: this.targetWord };
  }

  /** Discard the current target and select a different undiscovered word using
   * the same shortest-word rule. Returns null when no other eligible word
   * exists. */
  replaceHint(): HintSelectionResult | null {
    const eligible = this.shortestEligibleWords;
    if (eligible.length === 0) return null;

    // Avoid re-selecting the current target when other eligible words exist.
    // If the current target is the ONLY eligible word, there is nothing to
    // replace with — report that gracefully instead of erroring.
    if (this.targetWord !== null) {
      const others = eligible.filter((w) => w !== this.targetWord);
      if (others.length === 0) return null;
      this.pickFrom(others);
      return { pattern: this.buildPattern(), word: this.targetWord! };
    }

    this.pickFrom(eligible);
    return { pattern: this.buildPattern(), word: this.targetWord! };
  }

  /** Set the target to a random word from the given list, revealing only its
   * first letter, and count the action. */
  private pickFrom(words: string[]): void {
    const word = words[Math.floor(this.rng() * words.length)];
    this.targetWord = word;
    this.revealedPositions = new Set([0]);
    this._hintsUsed += 1;
  }

  /** If the given word is the current hint target, clear the hint entirely.
   * Returns true when the hint was cleared. */
  clearIfTargetFound(word: string): boolean {
    if (this.targetWord !== null && word.toLowerCase() === this.targetWord) {
      this.targetWord = null;
      this.revealedPositions = new Set();
      return true;
    }
    return false;
  }

  /** Clear the current hint without counting it (e.g. on a new game). */
  clear(): void {
    this.targetWord = null;
    this.revealedPositions = new Set();
  }

  // ==================== Internal helpers ====================

  private hiddenPositions(): number[] {
    if (!this.targetWord) return [];
    const positions: number[] = [];
    for (let i = 1; i < this.targetWord.length; i++) {
      if (!this.revealedPositions.has(i)) positions.push(i);
    }
    return positions;
  }

  private hiddenCount(): number {
    return this.hiddenPositions().length;
  }

  /** Build the display pattern: revealed letters in their correct positions,
   * hidden letters as underscores. The first letter is always revealed. */
  private buildPattern(): string {
    if (!this.targetWord) return '';
    let out = '';
    for (let i = 0; i < this.targetWord.length; i++) {
      out += i === 0 || this.revealedPositions.has(i) ? this.targetWord[i] : '_';
    }
    return out;
  }
}