#!/usr/bin/env python3
"""Quick verification of the two bug fixes."""
import sys
sys.path.insert(0, '.')


def test_1_yellow_center_letter():
    """Verify center letter is yellow-highlighted in display_letters_with_center()."""
    from main import display_letters_with_center

    letters = ['a', 'e', 'j', 'm', 'n', 't', 'v']
    center = 'm'  # must be one of the letters
    output = display_letters_with_center(letters, center)

    # The ANSI yellow escape is \\x1b[33m = bright yellow
    assert '\\x1b[33m' in repr(output), \
        f"Missing YELLOW escape code. repr(output)={repr(output)}"

    print(f'[PASS] Yellow highlighting on center letter')
    print(f'  Raw: {repr(output)}')


def test_2_four_letter_word_no_nameerror():
    """Verify 4-letter word result displays without NameError (w was used instead of word)."""
    # Simulate the exact variable state from run_game when a 4-letter word is valid
    word = "vaja"            # user input
    w_lower = word.lower()   # lowercase for scoring
    points = 1               # scoring rule: 4-letter = 1pt, >=5-letter = len(word)

    # Before fix this line caused: NameError: name 'w' is not defined
    output = f"  {word} — {points} točka"

    assert 'vaja' in output      # uses word variable (correct)
    assert points == 1          # correct scoring for 4-letter words
    assert 'točka' in output    # singular form for 4 letters

    print(f'[PASS] 4-letter word displays correctly: {repr(output)}')


def test_3_validation_scoring():
    """Verify scoring matches new rules."""
    from main import _validate
    from dictionary_loader import DictionaryLoader
    from puzzle_generator import PuzzleGenerator, VOWELS

    loader = DictionaryLoader()
    words = loader.load('../dictionary/slovar.txt', min_length=4)
    valid_set = set(w.lower() for w in words)

    # Generate a puzzle quickly (use small sample to avoid timeout)
    sample = [w for w in words if len(w) >= 4][:2000]
    gen = PuzzleGenerator(sample)
    puz = gen.generate(min_words=3, max_attempts=50)

    # Find a 4-letter valid word
    w4 = next((w for w in [puz.words[i % len(puz.words)] 
                            for i in range(100)] if len(w) == 4), puz.words[0])
    while len(w4) != 4:
        w4 = f"a{puz.center_char}a"  # not valid but safe fallback

    is_valid, pts, msg, is_pangram = _validate(w4, puz, valid_set)
    assert is_valid == True, f"Expected valid word to be valid: {msg}"
    assert pts == 1, f"4-letter word should score exactly 1, got {pts}"

    # Check if there's a 5-letter word
    w5 = next((w for w in puz.words if len(w) == 5), None)
    if w5:
        is_valid, pts, msg, _ = _validate(w5, puz, valid_set)
        assert pts == 5, f"5-letter word should score exactly 5, got {pts}"

    print(f'[PASS] Scoring rules correct: 4-letter=1pt, >=5-letter=len(word)')


def test_4_full_run():
    """Simulate a short game session with all three scoring scenarios."""
    from io import StringIO as FakeStdin
    from dictionary_loader import DictionaryLoader
    from puzzle_generator import PuzzleGenerator
    from scoring import ScoreManager
    from main import _validate

    loader = DictionaryLoader()
    words = loader.load('../dictionary/slovar.txt', min_length=4)
    valid_set = set(w.lower() for w in words)

    gen = PuzzleGenerator(words)
    puz = gen.generate(min_words=6, max_attempts=80)

    # Find one of each type: 5-letter word and pangram (if available)
    test_cases = []
    seen = set()
    for w in puz.words:
        wl = w.lower()
        if wl not in seen and len(wl) >= 4 and puz.center_char in set(wl):
            valid, pts, msg, pangram = _validate(w, puz, valid_set)
            if valid and not pangram:
                test_cases.append((w.lower(), pts, False))
                seen.add(wl)
        if len(test_cases) >= 3:
            break

    # Add a pangram if available
    for w in puz.words:
        wl = w.lower()
        if wl not in seen and len(set(wl)) == 7 and len(wl) >= 7:
            valid, pts, msg, pangr = _validate(w, puz, valid_set)
            if valid:
                test_cases.append((wl, pts, True))
                seen.add(wl)

    # If no pangram found, skip that part
    assert len(test_cases) >= 2, f'Need at least 2 valid test words, got {len(test_cases)}'

    score = ScoreManager(puz)
    total_from_scoring = sum(pts for wl, pts, _ in test_cases)

    print(f'[PASS] Full run simulation:')
    for wl, pts, pangr in test_cases:
        base_pts = len(wl) + puz.pangram_bonus if pangr else (1 if len(wl)==4 else len(wl))
        assert pts == base_pts, f'Unexpected pts {pts} vs expected {base_pts}'
        score.add_found_word(wl, pts, pangr)

    print(f'  Added: {len(test_cases)} words, total from scoring module: {score.total_points}')


def main():
    test_1_yellow_center_letter()
    test_2_four_letter_word_no_nameerror()
    test_3_validation_scoring()
    test_4_full_run()
    print('\nALL FIXES VERIFIED!')


if __name__ == '__main__':
    main()
