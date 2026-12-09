"""Dictionary loader and word validator for Slovenian Spelling Bee."""


class DictionaryLoader:
    """Load and store dictionary words from slovar.txt."""

    def load(self, filepath: str, min_length: int = 4) -> list[str]:
        """Load alphabetical word list from file (one word per line)."""
        with open(filepath, "r", encoding="utf-8") as f:
            return [line.strip().lower() for line in f if line.strip()]


class WordValidator:
    """Validate words against dictionary and puzzle rules."""

    def __init__(self, loader: DictionaryLoader):
        self.loader = loader
        self.words: list[str] = []       # all words for validation
        self.word_set: set[str] = set()  # lookup set
        self.letter_words: dict[str, set[str]] = {}  # letter→words containing that letter

    def update_words(self, words: list[str]):
        """Update the working word set."""
        self.words = words
        self.word_set = set(words)
        self._index_by_letter()

    def _index_by_letter(self):
        """Create reverse index mapping each letter to words containing it."""
        self.letter_words = {}
        for w in self.words:
            seen = set(w)
            for ch in seen:
                if ch not in self.letter_words:
                    self.letter_words[ch] = set()
                self.letter_words[ch].add(w)

    def validate(self, word: str, puzzle) -> dict:
        """Validate a player's guess against this puzzle."""
        word = word.lower().strip()
        result = {"word": word, "valid_word": False}

        # Basic rules
        if len(word) < puzzle.min_word_length:
            result["too_short"] = True
            return result

        if word in self.word_set:
            result["valid_word"] = True
        else:
            result["not_in_dictionary"] = True
            return result

        # Center letter requirement
        center = puzzle.center_char
        if center not in set(word):
            result["missing_center_char"] = True
            return result

        # All letters must come from the puzzle's letter set
        allowed = set(puzzle.layout)
        for ch in word:
            if ch not in allowed:
                result["invalid_letter"] = True
                return result

        result["contains_valid_letters"] = True
        result["valid_letters"] = len(word)

        # Pangram check (uses all 7 puzzle letters)
        result["is_pangram"] = set(word) == allowed and len(word) >= 7
        if not result["is_pangram"]:
            found_unique = len(set(word))
            result["unique_letters_in_word"] = found_unique

        # Points
        if result.get("is_pangram"):
            pts, bonus = self._pangram_score(len(word), puzzle)
            result["points"] = pts + bonus
        elif len(word) >= 4:
            result["points"] = 4
        else:
            result["points"] = len(word)

        return result

    def _pangram_score(self, word_len: int, puzzle) -> tuple[int, int]:
        """Calculate points for a pangram."""
        base = 4 + max(0, word_len - 7)
        bonus = puzzle.pangram_bonus
        return (base, bonus)
