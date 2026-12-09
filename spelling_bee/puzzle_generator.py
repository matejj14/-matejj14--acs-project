"""Puzzle generator for Slovenian Spelling Bee."""

import random
from collections import Counter


# Vowels used in Slovenian
VOWELS = set('aeiou')


class Puzzle:
    """A single Spelling Bee puzzle."""

    def __init__(self, center_char: str, letter_set: set[str], valid_words: list[str] = None,
                 min_words: int = 6, pangram_bonus: int = 7):
        self.center_char = center_char
        self.letters_list = sorted(letter_set)
        self.letter_set = set(letter_set)
        self.min_word_length = 4
        self.pangram_bonus = pangram_bonus

        # Filter to valid words for this puzzle:
        # - length >= min_word_length (NYT standard is 4)
        # - contains center_char
        # - all letters within the puzzle's 7-letter set
        candidates = valid_words or []
        self._valid_words = [w for w in candidates if len(w) >= 4 and self._word_matches(w)]

    @property
    def min_words(self):
        return getattr(self, '_min_words', 6)

    @min_words.setter
    def min_words(self, val):
        self._min_words = val

    @property
    def num_letters(self):
        return len(self.letter_set)

    @property
    def words(self):
        return self._valid_words

    @property
    def total_words_found(self):
        return len(self._valid_words)

    @property
    def vowel_count(self):
        """Count vowels among the 7 puzzle letters."""
        return sum(1 for ch in self.letter_set if ch in VOWELS)

    def _word_matches(self, word: str) -> bool:
        """Check if word satisfies puzzle constraints."""
        ws = set(word.lower())
        return (self.center_char in ws and
                all(ch in self.letter_set for ch in word.lower()))

    @property
    def has_pangram_possible(self) -> bool:
        """Check if any dictionary word can be a pangram (uses all 7 letters)."""
        return any(len(set(w.lower())) == 7 and len(w) >= 7
                   for w in self._valid_words)

    def __repr__(self):
        return (f"Puzzle(center='{self.center_char}', "
                f"letters={sorted(self.letter_set)!s}, found={len(self._valid_words)})")


def _has_valid_vowels(letter_set: set[str]) -> bool:
    """Check if 7-letter set contains exactly 2-3 vowels."""
    vowel_count = sum(1 for ch in letter_set if ch in VOWELS)
    return 2 <= vowel_count <= 3


def _find_pangrams_in_dict(words, letter_set, center_char):
    """Find words from dictionary that use all 7 puzzle letters."""
    return [w for w in words
            if len(set(w.lower())) == 7 and len(w) >= 7
            and center_char in set(w.lower())
            and all(ch in letter_set for ch in set(w.lower()))]


class PuzzleGenerator:
    """Generate valid 7-letter puzzles from a dictionary using frequency-based selection."""

    def __init__(self, words: list[str]):
        self.all_words = [w.lower().strip() for w in words if w.strip()]
        self.attempts_count = 0

    def generate(self, min_words: int = 6, max_attempts: int = 300) -> Puzzle:
        """Find a valid set of 7 letters with center char and at least one pangram.

        Constraints:
          - Exactly 2-3 vowels across the 7 puzzle letters
          - At least one pangram possible (word using all 7 letters)
        """
        # Phase 1: Per-character word indices (4+ char words)
        char_to_indices: dict[str, list[int]] = {}
        for idx, w in enumerate(self.all_words):
            if len(w) < 4:
                continue
            for ch in set(w.lower()):
                char_to_indices.setdefault(ch, []).append(idx)

        # Phase 2: Score center candidates — letters appearing in most unique words
        per_char_count = {ch: len(indices) for ch, indices in char_to_indices.items()}
        center_pool = sorted(per_char_count.keys(), key=lambda c: -per_char_count[c])[:30]
        random.shuffle(center_pool)

        # Phase 3: Try each candidate center
        for center_char in center_pool:
            candidate_indices = char_to_indices.get(center_char, [])
            if len(candidate_indices) < min_words * 2:
                continue

            # Sample words containing this center letter
            sample_size = min(5000, len(candidate_indices))
            sampled_indices = random.sample(candidate_indices, sample_size)

            # Build candidate list (words with center and 3-6 unique chars)
            candidates_with_center = []
            for idx in sampled_indices:
                wset = set(self.all_words[idx].lower())
                if len(wset) < 3 or len(wset) > 6:
                    continue
                candidates_with_center.append((idx, wset))

            if len(candidates_with_center) < min_words:
                continue

            # Try building 7-letter sets by merging words
            for _attempt in range(max_attempts):
                self.attempts_count += 1
                random.shuffle(candidates_with_center)

                seed_idx, seed_chars = candidates_with_center[0]
                union_chars = set(seed_chars)
                ext_candidates = list(candidates_with_center[1:])
                random.shuffle(ext_candidates)

                # Add words until exactly 7 unique chars
                for _, cand_chars in ext_candidates:
                    if len(union_chars) >= 7:
                        break
                    new_chars = cand_chars - union_chars
                    if new_chars and len(union_chars | new_chars) <= 9:
                        union_chars |= new_chars

                # Need exactly 7 letters
                if len(union_chars) != 7:
                    continue

                # Constraint: exactly 2-3 vowels across puzzle letters
                if not _has_valid_vowels(union_chars):
                    continue

                # Check for pangrams before building full word list (quick check)
                quick_pangram_check = []
                seen_indices = set()
                for ci in candidate_indices:
                    w = self.all_words[ci]
                    if len(w) < 7:
                        continue
                    if ci in seen_indices:
                        continue
                    seen_indices.add(ci)
                    if (center_char in set(w.lower()) and
                        all(ch in union_chars for ch in set(w.lower()))):
                        quick_pangram_check.append(w)

                # Quick filter: skip if no pangrams found quickly
                if not self._has_pangram_in_sample(quick_pangram_check, union_chars, center_char):
                    continue

                # Find all dictionary words using only these 7 chars + containing center
                possible = []
                for w in quick_pangram_check:
                    if len(set(w.lower())) <= 7:
                        possible.append(w)

                # Also scan remaining candidates for non-pangram words with 4-6 unique chars
                for idx in sampled_indices:
                    wl = self.all_words[idx].lower()
                    if center_char not in set(wl):
                        continue
                    wc = len(set(wl) & union_chars)
                    if wc < 3 or wc > 6:
                        continue

                for idx in candidate_indices:
                    w = self.all_words[idx]
                    wl = w.lower()
                    if center_char not in set(wl):
                        continue
                    valid_chars = set(wl) & union_chars
                    wc = len(valid_chars)
                    if 3 <= wc <= 6 and len(w) >= 4:
                        if w not in possible:
                            possible.append(w)

                # Deduplicate while preserving count
                seen_words = set()
                actual_unique = []
                for w in possible:
                    if len(set(w.lower())) <= 7 and center_char in set(w.lower()):
                        wl = w.lower()
                        if wl not in seen_words:
                            seen_words.add(wl)
                            actual_unique.append(w)

                if len(actual_unique) >= min_words:
                    # Final validation: ensure at least one pangram exists
                    real_pangrams = _find_pangrams_in_dict(self.all_words, union_chars, center_char)
                    if not real_pangrams:
                        continue

                    puzzle = Puzzle(center_char, union_chars, actual_unique, min_words)
                    return puzzle

        raise RuntimeError(
            f"Ni mogoče najti ugank z najmanj {min_words} besedami "
            f"po {max_attempts * len(center_pool)} poskusih.")

    @staticmethod
    def _has_pangram_in_sample(pangrams, letter_set, center_char):
        """Check if any word in sample uses all 7 letters."""
        return any(set(w.lower()) == set(letter_set) and len(w) >= 7
                   for w in pangrams[:500])

    @property
    def attempts(self):
        return self.attempts_count


if __name__ == "__main__":
    from dictionary_loader import DictionaryLoader
    loader = DictionaryLoader()
    words = loader.load('../dictionary/slovar.txt', min_length=4)
    print(f"Loaded {len(words)} candidate words (>= 4 chars)")

    generator = PuzzleGenerator(words)
    puzzle = generator.generate(min_words=6)
    vowels_in_set = sum(ch in VOWELS for ch in puzzle.letter_set)
    has_pangram = puzzle.has_pangram_possible
    pangrams_found = _find_pangrams_in_dict(words, puzzle.letter_set, puzzle.center_char)

    print(f"\nPuzzle: center='{puzzle.center_char}'")
    print(f"Letters ({puzzle.num_letters}): {sorted(puzzle.letter_set)}")
    print(f"Valid words (>= 4 chars, must contain '{puzzle.center_char}'): "
          + str(puzzle.total_words_found))
    print(f"Vowels in set: {vowels_in_set}")
    print(f"Has pangram: {has_pangram}")
    if pangrams_found[:5]:
        print(f"Pangrams found: {pangrams_found[:5]}")
