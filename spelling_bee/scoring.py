"""Scoring and summary for Slovenian Spelling Bee - NYT rules."""


class ScoreManager:
    """Track game scores, pangrams, and letter statistics."""

    def __init__(self, puzzle):
        self.puzzle = puzzle
        # word -> (points_earned, word_length, is_pangram)
        self.found_words: dict[str, tuple[int, int, bool]] = {}
        self.total_points = 0
        self.letter_stats: dict[str, int] = {ch: 0 for ch in sorted(puzzle.letter_set)}

    def _calc_base_points(self, word_len: int) -> int:
        """Base points per length rule: 1pt for 4-letter words, len(word) for 5+."""
        return 1 if word_len == 4 else word_len

    def add_found_word(self, word: str, points: int, is_pangram: bool):
        """Record a found word and update counters."""
        if word in self.found_words:
            return  # Don't count duplicates
        self.found_words[word] = (points, len(word), is_pangram)
        self.total_points += points

        # Update letter usage stats
        for ch in set(word.lower()):
            if ch in self.letter_stats:
                self.letter_stats[ch] += 1

    @property
    def unique_found_letters(self):
        """Count of distinct puzzle letters used in found words."""
        all_used = set()
        for w in self.found_words:
            all_used.update(set(w.lower())) & self.puzzle.letter_set
        return len(all_used)

    @property
    def pangram_count(self):
        """Number of pangrams found during the game."""
        return sum(1 for _, _, is_pangr in self.found_words.values() if is_pangr)
