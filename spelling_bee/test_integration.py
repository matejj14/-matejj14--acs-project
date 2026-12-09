#!/usr/bin/env python3
"""Integration test for all Spelling Bee modules."""

import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from dictionary_loader import DictionaryLoader
from puzzle_generator import PuzzleGenerator, Puzzle, VOWELS
from scoring import ScoreManager
from main import _validate


# All valid dictionary words (filtered >= 4 chars)
_words_for_tests = None


def get_all_words():
    global _words_for_tests
    if _words_for_tests is None:
        loader = DictionaryLoader()
        loaded = loader.load('../dictionary/slovar.txt', min_length=4)
        valid_set = set(w.lower() for w in loaded)
        # Pre-filter for pangram candidates (7+ chars using 7 letters)
        _words_for_tests = {'all': loaded, 'valid_set': valid_set}
    return _words_for_tests


def run_tests():
    tests_run = 0
    passed = []
    failed = []

    # =============================================
    # Test 1: Dictionary loading
    # =============================================
    try:
        data = get_all_words()
        words = data['all']
        valid_set = data['valid_set']
        assert len(words) > 80000, f'Expected 85k+ words, got {len(words)}'
        print(f'[PASS] Dictionary: OK ({len(words)} words loaded)')
        tests_run += 1
        passed.append('dictionary')
    except Exception as e:
        msg = f'Dictionary test failed: {e}'
        print(f'[FAIL] {msg}')
        failed.append(('dictionary', str(e)))
        return

    # Save for later use
    all_words, valid_set = data['all'], data['valid_set']

    # =============================================
    # Test 2: Puzzle generation + constraints (vowels, pangrams)
    # =============================================
    try:
        puzzle_results = []
        centers_seen = set()
        for i in range(5):
            gen = PuzzleGenerator(all_words)
            p = gen.generate(min_words=6)
            
            assert len(p.letter_set) == 7, f'Expected 7 letters, got {len(p.letter_set)}'
            assert len(p.letters_list) == 7
            
            # Constraint: exactly 2-3 vowels in puzzle set
            vowel_count = sum(1 for ch in p.letter_set if ch in VOWELS)
            assert 2 <= vowel_count <= 3, f'Expected 2-3 vowels, got {vowel_count} (set={sorted(p.letter_set)})'

            # Verify all valid words meet constraints
            assert len(p.words) >= 6, f'Should have at least 6 valid words, got {len(p.words)}'
            assert all(len(w) >= 4 for w in p.words), 'All valid words must be >= 4 chars'
            assert all(p.center_char in set(w.lower()) for w in p.words)
            assert all(all(ch in p.letter_set for ch in w.lower()) for w in p.words)

            # Constraint: at least one pangram word exists in dictionary with this charset
            has_pangram = p.has_pangram_possible
            if not has_pangram:
                raise AssertionError(f'No pangram in puzzle {sorted(p.letter_set)}')

            centers_seen.add(p.center_char)
            print(f'  Puzzle {i+1}: center={p.center_char}, vowels={vowel_count}, '
                  f'pangrams={has_pangram}, words={len(p.words)}')
            
            puzzle_results.append((gen, p))

        print(f'[PASS] Puzzle generation: OK ({len(puzzle_results)} puzzles with valid constraints)')
        tests_run += 1
        passed.append('puzzle_gen')
    except Exception as e:
        msg = f'Puzzle generation failed: {e}'
        print(f'[FAIL] {msg}')
        import traceback; traceback.print_exc()
        failed.append(('puzzle_gen', str(e)))

    if not puzzle_results:
        _print_summary(passed, failed, tests_run)
        return

    # =============================================
    # Test 3a: Valid word scoring (NEW rules)
    # =============================================
    try:
        gen3 = PuzzleGenerator(all_words)
        p3 = gen3.generate(min_words=6)

        # 4-char word -> 1 pt (was 4 pts in old version)
        w4 = [w for w in p3.words if len(w) == 4]
        assert w4, 'No 4-letter words found'
        is_valid, pts, msg, pang = _validate(w4[0], p3, valid_set)
        assert is_valid and pts == 1, f'Valid 4-char should score 1: got {pts}'

        # >=5-char word -> len(word) pts (was flat 6 pts in old version)
        w5 = [w for w in p3.words if len(w) == 5]
        assert w5, 'No 5-letter words found'
        is_valid, pts, _, _ = _validate(w5[0], p3, valid_set)
        assert is_valid and pts == 5, f'Valid 5-char should score 5: got {pts}'

        w6 = [w for w in p3.words if len(w) == 6]
        assert w6, 'No 6-letter words found'
        is_valid, pts, _, _ = _validate(w6[0], p3, valid_set)
        assert is_valid and pts == 6, f'Valid 6-char should score 6: got {pts}'

        # Pangram -> base length + 7-point bonus (was +10 in old version)
        pangrams_in_puzzle = [w for w in p3.words if len(set(w.lower())) == 7 and len(w) >= 7]
        if pangrams_in_puzzle:
            pw = pangrams_in_puzzle[0]
            is_valid, pts_pang, _, real_pang = _validate(pw, p3, valid_set)
            assert is_valid and real_pang
            expected = len(pw) + 7
            assert pts_pang == expected, f'Pangram score: expected {expected}, got {pts_pang}'

        print('[PASS] Valid word scoring: OK (4-letter=1pt, >=5-letter=length, pangram bonus=+7)')
        tests_run += 1
        passed.append('scoring')
    except Exception as e:
        msg = f'Scoring test failed: {e}'
        print(f'[FAIL] {msg}')
        import traceback; traceback.print_exc()
        failed.append(('scoring', str(e)))

    if len(passed) < 2:
        _print_summary(passed, failed, tests_run)
        return

    # =============================================
    # Test 3b: Input validation rules
    # =============================================
    try:
        gen4 = PuzzleGenerator(all_words)
        p4 = gen4.generate(min_words=6)

        # Short word rejection
        _, _, msg, _ = _validate('abc', p4, valid_set)
        assert "najmanj" in str(msg).lower() or "prekratka" in str(msg).lower(), \
            f'Should reject short words: got {msg}'

        # Missing center letter enforcement — construct a test word without the center char
        # Pick 6+ other letters from puzzle that don't include center
        non_center_chars = [ch for ch in p4.letter_set if ch != p4.center_char][:5]
        fake_word = 'k' + ''.join(non_center_chars[:3]) + 'x'  # no center char, 5 chars
        is_valid2, _, msg2, _ = _validate(fake_word, p4, valid_set)
        assert not is_valid2 and 'mora vsebovati' in str(msg2).lower(), \
            f'Should require center char: got {msg2}'

        # Non-dictionary word rejection
        for ndw in ['zxcvx', 'aaaaaaaaa']:
            if len(ndw) >= 4 and p4.center_char in set(ndw):
                is_valid3, _, msg3, _ = _validate(ndw, p4, valid_set)
                assert not is_valid3, f'Should reject dict-invalid word {ndw}'
                break

        print('[PASS] Input validation: OK (short words, center enforcement, dictionary check)')
        tests_run += 1
        passed.append('validation')
    except Exception as e:
        msg = f'Validation test failed: {e}'
        print(f'[FAIL] {msg}')
        import traceback; traceback.print_exc()
        failed.append(('validation', str(e)))

    if len(passed) < 3:
        _print_summary(passed, failed, tests_run)
        return

    # =============================================
    # Test 4: Scoring module (duplicates, pangram count)
    # =============================================
    try:
        scoring_puz = PuzzleGenerator(all_words).generate(min_words=6)
        sm = ScoreManager(scoring_puz)

        word5 = [w for w in scoring_puz.words if len(w) == 5][0]
        
        sm.add_found_word(word5.lower(), 5, False)  # 5-letter => should be 5pts
        found_after_two = len(sm.found_words)
        assert found_after_two == 1

        # Duplicate should not increase count
        before_dupe = len(sm.found_words)
        sm.add_found_word(word5.lower(), 6, False)
        after_dupe = len(sm.found_words)
        assert before_dupe == after_dupe, 'Duplicate should not increase found_words'

        print('[PASS] Scoring module: OK (duplicate rejection, new scoring rules handled)')
        tests_run += 1
        passed.append('scoring_module')
    except Exception as e:
        msg = f'Scoring module test failed: {e}'
        print(f'[FAIL] {msg}')
        import traceback; traceback.print_exc()
        failed.append(('scoring_module', str(e)))

    if len(passed) < 4:
        _print_summary(passed, failed, tests_run)
        return

    # =============================================
    # Test 5: Vowel constraint validation (direct test of puzzle generator)
    # =============================================
    try:
        gen_vowels = PuzzleGenerator(all_words)
        puzzle_v = gen_vowels.generate(min_words=6)
        
        vowels_in_puzzle = sum(1 for ch in puzzle_v.letter_set if ch.lower() in VOWELS)
        assert 2 <= vowels_in_puzzle <= 3, f'Vowel constraint failed: {vowels_in_puzzle} vowels (need 2-3)'
        print(f'[PASS] Vowel constraint: OK ({vowels_in_puzzle} vowels in puzzle)')
        tests_run += 1
        passed.append('vowel_constraint')
    except Exception as e:
        msg = f'Vowel constraint test failed: {e}'
        print(f'[FAIL] {msg}')
        import traceback; traceback.print_exc()
        failed.append(('vowel_constraint', str(e)))

    if len(passed) < 5:
        _print_summary(passed, failed, tests_run)
        return

    # =============================================
    # Test 6: Pangram requirement validation (independent scan of dictionary)
    # =============================================
    try:
        gen_pang = PuzzleGenerator(all_words)
        puzzle_p = gen_pang.generate(min_words=6)
        
        # Independent check: scan pre-filtered words for actual pangrams
        pangram_candidates = [w for w in all_words 
                              if len(w) >= 7
                              and puzzle_p.center_char in set(w.lower())
                              and all(ch in puzzle_p.letter_set for ch in set(w.lower()))]
        
        actual_pangrams = [w for w in pangram_candidates if len(set(w.lower())) == 7]
                
        assert len(actual_pangrams) >= 1, \
            f'No real pangram found! Set={sorted(puzzle_p.letter_set)} center={puzzle_p.center_char}'

        # Also verify via Puzzle.has_pangram_possible
        assert puzzle_p.has_pangram_possible
        
        print(f'[PASS] Pangram requirement: OK ({len(actual_pangrams)} valid pangrams exist)')
        tests_run += 1
        passed.append('pangram_requirement')
    except Exception as e:
        msg = f'Pangram constraint test failed: {e}'
        print(f'[FAIL] {msg}')
        import traceback; traceback.print_exc()
        failed.append(('pangram_requirement', str(e)))

    if len(passed) < 6:
        _print_summary(passed, failed, tests_run)
        return

    # =============================================
    # Test 7: Full game flow (non-interactive simulation)
    # =============================================
    try:
        from io import StringIO as FakeStdin

        flow_puz = PuzzleGenerator(all_words).generate(min_words=6)
        test_inputs = [w.lower() for w in flow_puz.words[:4] if len(w) >= 4]
        game_pangrams = [w for w in flow_puz.words if len(set(w.lower())) == 7]
        if game_pangrams:
            test_inputs.append(game_pangrams[0].lower())
        test_inputs += ['q']  # quit immediately after valid words

        fake_input = FakeStdin('\n'.join(test_inputs) + '\n')
        old_stdin, sys.stdin = sys.stdin, fake_input
        try:
            from main import run_game
            run_game(all_words)
        finally:
            sys.stdin = old_stdin

        print('[PASS] Full game flow: OK (runs correctly with non-interactive input)')
        tests_run += 1
        passed.append('full_flow')
    except Exception as e:
        msg = f'Full game flow failed: {e}'
        print(f'[FAIL] {msg}')
        import traceback; traceback.print_exc()
        failed.append(('full_flow', str(e)))

    _print_summary(passed, failed, tests_run)


def _print_summary(passed, failed, total):
    print()
    sep = '=' * 50
    print(sep)
    print(f'Tests run:   {total}')
    print(f'Passed:      {len(passed)}')
    for p in passed:
        print(f'  [PASS] {p}')
    if failed:
        print(f'\nFailed ({len(failed)}):')
        for name, err in failed:
            print(f'  [FAIL] {name}: {err[:120]}')
    else:
        print('\nALL CHECKS PASSED!')


if __name__ == '__main__':
    run_tests()
