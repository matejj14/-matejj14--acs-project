#!/usr/bin/env python3
"""Slovenian Spelling Bee - CLI game (point-per-letter + pangram bonus rules).

Scoring:
  - 4-letter word:          1 point
  - >=5-letter word:        length of word in points
  - Pangram:   base score (length) + 7-point bonus
"""

import os, sys
# Force UTF-8 encoding for stdout on Windows
if sys.platform == "win32":
    import codecs
    sys.stdout = codecs.getwriter("utf-8")(sys.stdout.buffer, errors="replace")


from puzzle_generator import PuzzleGenerator, VOWELS
from dictionary_loader import DictionaryLoader
from scoring import ScoreManager

# Resolve paths relative to this file's parent (project root)
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

SEP_LINE = "=" * 52


def display_letters_with_center(letters, center_char):
    """Format letters with the required center char highlighted in yellow."""
    parts = []
    for ch in sorted(letters):
        if ch == center_char:
            # Yellow highlight: <ESC>[33m = bright yellow, <ESC>[0m reset
            parts.append(f"\x1b[33m{ch}\x1b[0m")  # BRIGHT YELLOW
        else:
            parts.append(ch)
    return ", ".join(parts)


def print_puzzle_display(puzzle):
    """Display puzzle header with centered letter in yellow."""
    sep = SEP_LINE
    all_letters = sorted(puzzle.letter_set)

    print(f"\n{sep}")
    print("  SLOVENIAN SPELLING BEE")
    print(sep)
    print(f"\nPisane črke:   {display_letters_with_center(all_letters, puzzle.center_char)}")


# ============================================================

def _validate(word, puzzle, dictionary_set):
    """Validate a word and calculate points. 
    Returns (is_valid, points_or_None, message_or_None, is_pangram).
    
    Scoring rules:
      - 4-letter word:     1 point
      - >=5-letter word:   len(word) points
      - Pangram:           base score + 7-point bonus
    """
    w = word.strip().lower()

    # Rule 1: Min length
    if len(w) < puzzle.min_word_length:
        return False, None, "Prekratka! Najmanj 4 črke.", False

    # Rule 2: Center letter must be present
    if puzzle.center_char not in set(w):
        return False, None, f"Mora vsebovati črko [{puzzle.center_char}]!", False

    # Rule 3: Must be in dictionary
    if w not in dictionary_set:
        return False, None, f"`{word}` ni v slovarju.", False

    # Rule 4: All letters must be from puzzle letter set
    for ch in w:
        if ch not in puzzle.letter_set:
            return False, None, "Neveljavna črka v besedi.", False

    # === Valid word — calculate base points ===
    has_all = len(set(w)) == len(puzzle.letter_set)
    is_pangram = has_all and len(w) >= 7

    if is_pangram:
        base_pts = len(w) + puzzle.pangram_bonus
        return True, base_pts, None, True
    else:
        # 4-letter word = 1pt, >=5-letter word = length points
        pts = 1 if len(w) == 4 else len(w)
        return True, pts, None, False


# ============================================================

def run_game(words):
    """Execute the full game loop."""
    # Generate puzzle
    generator = PuzzleGenerator(words)
    try:
        puzzle = generator.generate(min_words=6)
        total_valid = len(puzzle.words)
        print(f"\nPripravljen: {generator.attempts} poskusov → OK")

    except RuntimeError as e:
        print(f"Napaka: {e}")
        return

    # Fast lookup set
    dictionary_set = set(w.lower() for w in words)

    # Display puzzle + instructions
    print_puzzle_display(puzzle)
    
    score = ScoreManager(puzzle)

    while True:
        word = input("\nBeseda: ").strip()
        w_lower = word.strip().lower()

        if w_lower in ("q", "quit", "exit", "konec", "končaj"):
            break
        if not word:
            continue

        valid, points, msg, is_pangram = _validate(word, puzzle, dictionary_set)

        if not valid:
            print(f"  ✗ {msg}")
            continue

        score.add_found_word(w_lower, points, is_pangram)

        # Print result with color coding using ANSI escape codes (terminal compatible)
        if is_pangram:
            base_pts = len(w_lower) + puzzle.pangram_bonus
            print(f"  \x1b[33m★ PANGRAM\x1b[0m! '{word}' -- {base_pts} točk (bonus +{puzzle.pangram_bonus})!")
        elif len(w_lower) == 4:
            print(f"  ✓ '{word}' — {points} točka")
        else:
            print(f"  ✓ '{w_lower}' — {points} točk")

    _print_summary(score, puzzle, total_valid)


def _print_summary(score, puzzle, total_possible):
    """End-of-game summary."""
    found = score.found_words
    pangrams_list = [w for w in found if found[w][2]]   # index 2 = is_pangram
    non_pangrams = [w for w in found if not found[w][2]]

    sep = SEP_LINE
    print(f"\n{sep}")
    print(f"  KONČNO POROČILO")
    print(f"{sep}\n")

    # Group by word length
    by_length = {}
    for word, (pts, length, pangr) in found.items():
        by_length.setdefault(length, []).append((word, pts))

    if by_length:
        total_found = len(found)
        print(f"Vaše besede ({total_found} od {total_possible} mogočih):\n")
        for length in sorted(by_length):
            wlist = sorted(by_length[length])
            n = len(wlist)
            header = f"[{length} črke]" + (f" ({n} besed)" if n > 1 else "")
            print(f"  {header}\n")
            for word, pts in wlist[:20]:
                marker = " [Pangram]" if found[word][2] else ""
                print(f"    {word} — {pts} točk{marker}")
            if len(wlist) > 20:
                remaining = len(wlist) - 20
                print(f"\n     ... in še {remaining} besed")

    if pangrams_list:
        print(f"\nPangrami ({len(pangrams_list)}):")
        for w in sorted(pangrams_list):
            pts, length, _ = found[w]
            base_pts = len(w)  # base score before bonus
            total_w = pts
            print(f"  ★ {w} ({length} črke) — {total_w}")

    print(f"\nKončno število točk: {score.total_points + sum(puzzle.pangram_bonus for _ in pangrams_list)}")


# ============================================================

def main():
    """Entry point."""
    loader = DictionaryLoader()

    dict_paths = [
        os.path.join(PROJECT_ROOT, "dictionary", "slovar.txt"),
        "dictionary/slovar.txt",
        os.path.abspath("dictionary/slovar.txt"),
    ]

    loaded_words = None
    for dp in dict_paths:
        try:
            loaded_words = loader.load(dp, min_length=4)
            print(f"Nalaganje slovarja ... OK ({len(loaded_words)} besed)")
            break
        except FileNotFoundError:
            continue

    if not loaded_words:
        print("Napaka: datoteka 'dictionary/slovar.txt' ni bila najdena!")
        sys.exit(1)

    run_game(loaded_words)


if __name__ == "__main__":
    main()
