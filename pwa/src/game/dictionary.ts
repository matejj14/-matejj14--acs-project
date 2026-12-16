/** Dictionary loader for Slovenian words. */

export type DictionarySource = 'remote' | 'cache' | 'indexeddb';

export class Dictionary {
  private words: string[] = [];
  private wordSet: Set<string> | null = null;
  private loaded = false;
  source: DictionarySource = 'cache' as DictionarySource;

  get isLoaded(): boolean {
    return this.loaded;
  }

  get size(): number {
    return this.words.length;
  }

  /** Check if a word exists in the dictionary. Returns false if not loaded yet.
   * Input is normalized to lowercase for case-insensitive matching.
   */
  contains(word: string): boolean {
    if (!this.loaded) return false;
    const normalized = word.toLowerCase();
    // Ensure normalized set is built lazily
    if (this.wordSet === null) {
      this.wordSet = new Set(this.words);
    }
    return this.wordSet.has(normalized);
  }

  /** Get all words in the dictionary. */
  getAllWords(): string[] {
    return this.words;
  }

  /** Filter words matching a condition. Useful for puzzle generation hints. */
  filter(predicate: (word: string) => boolean): string[] {
    return this.words.filter(predicate);
  }

  /** Load dictionary from a text file (one word per line). */
  async loadFromText(text: string): Promise<void> {
    const lines = text.split('\n');
    this.words = lines
      .map((line) => line.trim().toLowerCase())
      .filter((w) => w.length >= 4);

    // Clear cached set when new data arrives
    this.wordSet = null;
    this.loaded = true;
    this.source = 'remote';
  }

  /** Save dictionary state to localStorage (for small subsets, not the full dict). */
  saveToStorage(): void {
    try {
      localStorage.setItem('sb_words', JSON.stringify(this.words));
    } catch {
      // Storage full or unavailable — silent fail
    }
  }

  /** Load a previously saved dictionary from localStorage. */
  static loadFromStorage(): string[] | null {
    try {
      const data = localStorage.getItem('sb_words');
      if (data) return JSON.parse(data);
    } catch {
      // Ignore parse errors
    }
    return null;
  }

  /** Check if dictionary is cached in IndexedDB. */
  static async checkIndexedDbCached(): Promise<boolean> {
    try {
      const db = await Dictionary.openDb();
      const store = db.transaction('dictionary', 'readonly').objectStore('dictionary');
      const req = store.count();
      return new Promise<boolean>((resolve) => {
        req.onsuccess = () => resolve(req.result > 0);
        req.onerror = () => resolve(false);
      });
    } catch {
      return false;
    }
  }

  /** Save dictionary to IndexedDB. */
  static async saveToIndexedDb(words: string[]): Promise<void> {
    const db = await Dictionary.openDb();
    const tx = db.transaction('dictionary', 'readwrite');
    const store = tx.objectStore('dictionary');
    return new Promise<void>((resolve, reject) => {
      const req = store.put(words, 'all-words');
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error as Error);
    });
  }

  /** Load dictionary from IndexedDB. */
  static async loadFromIndexedDb(): Promise<string[] | null> {
    try {
      const db = await Dictionary.openDb();
      const store = db.transaction('dictionary', 'readonly').objectStore('dictionary');
      return new Promise<string[] | null>((resolve) => {
        const req = store.get('all-words');
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  private static async openDb(): Promise<IDBDatabase> {
    return new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('slovenian-bocma-dict', 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('dictionary')) {
          db.createObjectStore('dictionary');
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error as Error);
    });
  }

  /** Get statistics about the dictionary. */
  getStats(): {
    totalWords: number;
    wordLengthDistribution: Map<number, number>;
    charFrequency: Map<string, number>;
  } {
    const dist = new Map<number, number>();
    const freq = new Map<string, number>();

    for (const w of this.words) {
      dist.set(w.length, (dist.get(w.length) || 0) + 1);
      for (const ch of new Set(w)) {
        freq.set(ch, (freq.get(ch) || 0) + 1);
      }
    }

    return {
      totalWords: this.words.length,
      wordLengthDistribution: dist,
      charFrequency: freq,
    };
  }
}
