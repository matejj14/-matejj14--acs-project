"""Puzzle generator for Slovenian Spelling Bee."""

import random
from collections import Counter


class Puzzle:
    """A single Spelling Bee puzzle."""

    def __init__(self, center_char: str, letter_set: set[str], valid_words: list[str] = None,
                 min_words: int = 6, pangram_bonus: int = 10):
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

    def _word_matches(self, word: str) -> bool:
        """Check if word satisfies puzzle constraints."""
        ws = set(word.lower())
        return (self.center_char in ws and
                all(ch in self.letter_set for ch in word.lower()))

    @property
    def layout_str(self):
        """Build a hex/triangle-style display of letters."""
        remaining = [c for c in sorted(self.letter_set) if c != self.center_char]
        lines = []
        mid_top = max(2, (len(remaining) + 1) // 2)
        # Top row: center + some remaining
        top_chars = [self.center_char] + remaining[:mid_top]
        lines.append("  " + ", ".join(f"[{c}]" for c in top_chars))
        # Middle row: all letters (use hex display with Unicode box chars)
        all_sorted = sorted(self.letter_set)
        lines.append("|".join(f"[{chr(ord(c)):>3}]" for c in all_sorted))
        # Bottom row: remaining after the split
        if remaining[mid_top:]:
            lines.append("  " + ", ".join(f"[{c}]" for c in remaining[mid_top:]))
        return "\n".join(lines)

    def __repr__(self):
        return (f"Puzzle(center='{self.center_char}', "
                f"letters={sorted(self.letter_set)!s}, found={len(self._valid_words)})")


class PuzzleGenerator:
    """Generate valid 7-letter puzzles from a dictionary using frequency-based selection."""

    def __init__(self, words: list[str]):
        self.all_words = [w.lower().strip() for w in words if w.strip()]
        self.attempts_count = 0

    def generate(self, min_words: int = 6, max_attempts: int = 150) -> Puzzle:
        """Find a valid set of 7 letters (one is the center)."""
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
            sample_size = min(3000, len(candidate_indices))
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

            random.shuffle(candidates_with_center)

            # Try building 7-letter sets by merging words
            for _attempt in range(max_attempts):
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

                # Find all dictionary words using only these 7 chars + containing center
                possible = []
                for w in self.all_words:
                    if (center_char in set(w.lower()) and
                        all(ch in union_chars for ch in set(w.lower()))):
                        possible.append(w)

                valid_found = [w for w in possible if len(w) >= 4]
                valid_chars_only = [w for w in possible
                                    if len(set(w)) <= 7 and center_char in set(w)]

                # Deduplicate while preserving count
                seen_words = set()
                actual_unique = []
                for w in valid_found:
                    wc = {center_char} | (set(w.lower()) - {center_char})
                    if len(wc) <= 7:
                        if w not in seen_words:
                            seen_words.add(w)
                            actual_unique.append(w)

                if len(actual_unique) >= min_words:
                    self.attempts_count += _attempt + 1
                    puzzle = Puzzle(center_char, union_chars, actual_unique, min_words)
                    return puzzle

        raise RuntimeError(
            f"Ni mogoče najti ugank z najmanj {min_words} besedami "
            f"po {max_attempts * len(center_pool)} poskusih.")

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
    print(f"\nPuzzle: center='{puzzle.center_char}'")
    print(f"Letters ({puzzle.num_letters}): {sorted(puzzle.letter_set)!s}")
    print(f"Valid words (>= 4 chars, must contain '{puzzle.center_char}'): "
          + str(puzzle.total_words_found))
