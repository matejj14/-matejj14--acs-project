#!/usr/bin/env python3
"""Slovenian Spelling Bee - CLI game (NYT-style rules, Slovenian dictionary)."""

import os, sys
# Force UTF-8 encoding for stdout on Windows
if sys.platform == "win32":
    import codecs
    sys.stdout = codecs.getwriter("utf-8")(sys.stdout.buffer, errors="replace")


from puzzle_generator import PuzzleGenerator
from dictionary_loader import DictionaryLoader
from scoring import ScoreManager

# Resolve paths relative to this file's parent (project root)
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

SEP_LINE = "=" * 52


def print_hex_display(puzzle):
    """Print the hex/triangle letter layout."""
    center = puzzle.center_char
    remaining = sorted(set(puzzle.letter_set) - {center})
    mid_top = max(2, (len(remaining) + 1) // 2)

    lines = []
    top_chars = [center] + remaining[:mid_top]
    lines.append("  " + ", ".join(f"[{c}]" for c in top_chars))

    all_sorted = sorted(puzzle.letter_set)
    lines.append("|".join(f"[{c:>3}]" for c in all_sorted))

    if remaining[mid_top:]:
        lines.append("  " + ", ".join(f"[{c}]" for c in remaining[mid_top:]))

    return "\n".join(lines)


def print_puzzle_header(puzzle):
    """Print the game info header."""
    letters = ", ".join(sorted(puzzle.letter_set))
    print(f"\n{SEP_LINE}")
    print(f"  SLOVENIAN SPELLING BEE")
    print(f"{SEP_LINE}")
    print(f"\nPisane črke:   [{letters}]")
    print(f"Zahtevana dolžina besed: >= 4 črke")
    print(f"Najmanjše število besed za uganko: {puzzle.min_words}")


# ============================================================

def _validate(word, puzzle, dictionary_set):
    """Validate a word. Returns (is_valid, points_or_None, message_or_None, is_pangram)."""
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

    # === Valid word — calculate points ===
    has_all = len(set(w)) == len(puzzle.letter_set)
    is_pangram = has_all and len(w) >= 7

    if is_pangram:
        pts = 4 + max(0, len(w) - 7)
        return True, pts, None, True
    elif len(w) >= 5:
        pts = 6
    else:
        pts = 4

    return True, pts, None, False


# ============================================================

def run_game(words):
    """Execute the full game loop."""
    # Generate puzzle
    generator = PuzzleGenerator(words)
    try:
        puzzle = generator.generate(min_words=6)
        print(f"\nUstvarjanje ugank ... OK ({generator.attempts} poskusov)")
        total_valid = len(puzzle.words)
        print(f"Našteta besed (>=4 črke, vse z '{puzzle.center_char}'): {total_valid}")
    except RuntimeError as e:
        print(f"Napaka: {e}")
        return

    # Fast lookup set
    dictionary_set = set(w.lower() for w in words)

    # Display puzzle
    print_puzzle_header(puzzle)
    print("\n")
    print(print_hex_display(puzzle))
    center_char = puzzle.center_char
    print(f"\nV vsako besedo mora biti vključena črka [{center_char}].")
    print("Vsaka beseda mora imeti vsaj 4 črke.")
    print()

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
            print(f"  [X] {msg}")
            continue

        score.add_found_word(w_lower, points, is_pangram)

        if is_pangram:
            bonus_total = points + puzzle.pangram_bonus
            base_pts = points - puzzle.pangram_bonus
            print(f"  [*] PANGRAM! '--- {word} ---' -- {bonus_total} točk (osnovno {base_pts} + bonus +{puzzle.pangram_bonus})!")
        else:
            print(f"  [OK] `{word}` -- {points} točk")

    _print_summary(score, puzzle, total_valid)


def _print_summary(score, puzzle, total_possible):
    """End-of-game summary."""
    found = score.found_words
    pangrams = [w for w in found if found[w][2]]   # index 2 = is_pangram
    non_pangrams = [w for w in found if not found[w][2]]

    print(f"\n{SEP_LINE}")
    print(f"  KONČNO POROČILO")
    print(f"{SEP_LINE}\n")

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
                extra = puzzle.pangram_bonus if found[word][2] else 0
                total_w = pts + extra
                print(f"    {word} -- {total_w} točk{marker}")
            if len(wlist) > 20:
                remaining = len(wlist) - 20
                print(f"\n     ... in še {remaining} besed")

    if pangrams:
        print(f"\nPangrami ({len(pangrams)}):")
        for w in sorted(pangrams):
            _, length, _ = found[w]
            base_pts = 4 + max(0, length - 7)
            total_w = base_pts + puzzle.pangram_bonus
            print(f"  [* {w} ({length} črke) -- {total_w} točk (osnovno {base_pts} + bonus {puzzle.pangram_bonus})")

    # Unused letters (prevented pangram)
    all_used = set()
    for w in found:
        all_used.update(set(w.lower()) & puzzle.letter_set)
    unused_letters = sorted(puzzle.letter_set - all_used)
    if unused_letters:
        print(f"\nČrke, ki niso bile uporabljene za pangram: {', '.join(unused_letters)}")

    # Final score
    base_non_pangrams = 4 * len(non_pangrams)
    base_pangrams_pts = sum(4 + max(0, len(w) - 7) for w in pangrams)
    actual_base = base_non_pangrams + base_pangrams_pts
    total_bonus = len(pangrams) * puzzle.pangram_bonus

    print(f"\n{'─' * 36}")
    print(f"Točke za besede:          {actual_base}")
    print(f"Pangram bonusi            +{total_bonus}")
    print(f"{'=' * 36}")
    print(f"SKUPAJ ZBREŠENIH!        {actual_base + total_bonus}")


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
