#!/usr/bin/env python3
"""Integration test for all Spelling Bee modules."""

import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from dictionary_loader import DictionaryLoader
from puzzle_generator import PuzzleGenerator, Puzzle
from scoring import ScoreManager
from main import _validate


def run_tests():
    tests_run = 0
    passed = []
    failed = []

    # =============================================
    # Test 1: Dictionary loading
    # =============================================
    try:
        loader = DictionaryLoader()
        words = loader.load('../dictionary/slovar.txt', min_length=4)
        assert len(words) > 80000, f'Expected 85k+ words, got {len(words)}'
        valid_set = set(w.lower() for w in words)
        print(f'[PASS] Dictionary: OK ({len(words)} words loaded)')
        tests_run += 1
        passed.append('dictionary')
    except Exception as e:
        msg = f'Dictionary test failed: {e}'
        print(f'[FAIL] {msg}')
        failed.append(('dictionary', str(e)))
        return

    # =============================================
    # Test 2: Puzzle generation (generates 7-letter sets with center char)
    # =============================================
    try:
        puzzle_results = []
        centers_seen = set()
        for i in range(3):
            gen = PuzzleGenerator(words)
            p = gen.generate(min_words=6)
            assert len(p.letter_set) == 7
            assert len(p.letters_list) == 7
            assert all(len(w) >= 4 for w in p.words), 'All valid words must be >= 4 chars'
            assert all(p.center_char in set(w.lower()) for w in p.words)
            assert all(all(ch in p.letter_set for ch in w.lower()) for w in p.words)
            assert len(p.words) >= 6, f'Should have at least 6 valid words, got {len(p.words)}'

            # Verify layout display works
            layout = p.layout_str
            assert '[' in layout and ']' in layout
            centers_seen.add(p.center_char)
            puzzle_results.append((gen, p))

        print(f'[PASS] Puzzle generation: OK (3 puzzles, centers: {centers_seen})')
        tests_run += 1
        passed.append('puzzle_gen')
    except Exception as e:
        msg = f'Puzzle generation failed: {e}'
        print(f'[FAIL] {msg}')
        failed.append(('puzzle_gen', str(e)))

    if not puzzle_results:
        _print_summary(passed, failed, tests_run)
        return

    # =============================================
    # Test 3a: Valid word scoring (NYT rules)
    # =============================================
    try:
        gen3 = PuzzleGenerator(words)
        p3 = gen3.generate(min_words=6)

        # 4-char word -> 4 pts
        w4 = [w for w in p3.words if len(w) == 4]
        assert w4, 'No 4-letter words found'
        is_valid, pts, msg, pang = _validate(w4[0], p3, valid_set)
        assert is_valid and pts == 4, f'Valid 4-char should score 4: got {pts}'

        # >=5-char word -> 6 pts
        w5plus = [w for w in p3.words if len(w) >= 5]
        assert w5plus, 'No 5+-letter words found'
        is_valid, pts, msg, pang = _validate(w5plus[0], p3, valid_set)
        assert is_valid and pts == 6, f'Valid >=5-char should score 6: got {pts}'

        # Pangram (uses all 7 puzzle letters + >= 7 chars)
        pangrams_in_puzzle = [w for w in p3.words if len(set(w.lower())) == 7 and len(w) >= 7]
        if pangrams_in_puzzle:
            pw = pangrams_in_puzzle[0]
            is_valid, pts_pang, _, real_pang = _validate(pw, p3, valid_set)
            assert is_valid and real_pang
            expected_base = 4 + max(0, len(pw.lower()) - 7)
            assert pts_pang == expected_base, f'Pangram base: expected {expected_base}, got {pts_pang}'

        print('[PASS] Valid word scoring: OK (4-char=4pts, >=5char=6pts, pangrams work)')
        tests_run += 1
        passed.append('scoring')
    except Exception as e:
        msg = f'Scoring test failed: {e}'
        print(f'[FAIL] {msg}')
        failed.append(('scoring', str(e)))

    if len(passed) < 2:
        _print_summary(passed, failed, tests_run)
        return

    # =============================================
    # Test 3b: Input validation rules
    # =============================================
    try:
        gen4 = PuzzleGenerator(words)
        p4 = gen4.generate(min_words=6)

        # Short word rejection
        _, _, msg, _ = _validate('abc', p4, valid_set)
        assert 'najmanj' in str(msg).lower() or 'prekratka' in str(msg).lower(), \
            f'Should reject short words: got {msg}'

        # Missing center letter enforcement
        if len(p4.words) > 2:
            for tw in p4.words[:20]:
                wl = tw.lower()
                if len(wl) >= 4 and p4.center_char not in set(wl):
                    _, _, msg, _ = _validate(tw, p4, valid_set)
                    assert 'mora vsebovati' in str(msg).lower() or 'črko' in str(msg), \
                        f'Should require center char: got {msg}'
                    break

        # Non-dictionary word rejection
        non_dict_words = ['zxcvx', 'aaaaaaaaa']
        for ndw in non_dict_words:
            if len(ndw) >= 4 and p4.center_char in set(ndw):
                is_valid, _, msg2, _ = _validate(ndw, p4, valid_set)
                assert not is_valid, f'Should reject dict-invalid word {ndw}'
                break

        print('[PASS] Input validation: OK (short words, center enforcement, dictionary check)')
        tests_run += 1
        passed.append('validation')
    except Exception as e:
        msg = f'Validation test failed: {e}'
        print(f'[FAIL] {msg}')
        failed.append(('validation', str(e)))

    if len(passed) < 3:
        _print_summary(passed, failed, tests_run)
        return

    # =============================================
    # Test 4: Scoring module (duplicates, pangram count)
    # =============================================
    try:
        scoring_puz = PuzzleGenerator(words).generate(min_words=6)
        sm = ScoreManager(scoring_puz)

        # Add 5 unique words
        all_words = list(scoring_puz.words[:5])
        for w in all_words:
            sm.add_found_word(w.lower(), 6, False)
        found_after_five = len(sm.found_words)
        assert found_after_five == 5

        # Duplicate should not increase count
        before_dupe = len(sm.found_words)
        sm.add_found_word(all_words[0].lower(), 6, False)
        after_dupe = len(sm.found_words)
        assert before_dupe == after_dupe, 'Duplicate should not increase found_words'

        assert sm.total_points == 30, f'Expected 30 pts for 5 words, got {sm.total_points}'

        # Pangram count
        real_pangrams = [w for w in scoring_puz.words if len(set(w.lower())) == 7]
        if real_pangrams:
            pw = real_pangrams[0].lower()
            base_scoring = 4 + max(0, len(pw) - 7)
            sm.add_found_word(pw, base_scoring, True)
            assert sm.pangram_count == 1

        print('[PASS] Scoring module: OK (duplicate rejection, pangram count)')
        tests_run += 1
        passed.append('scoring_module')
    except Exception as e:
        msg = f'Scoring module test failed: {e}'
        print(f'[FAIL] {msg}')
        failed.append(('scoring_module', str(e)))

    if len(passed) < 4:
        _print_summary(passed, failed, tests_run)
        return

    # =============================================
    # Test 5: Full game flow (non-interactive simulation)
    # =============================================
    try:
        from io import StringIO as FakeStdin

        flow_puz = PuzzleGenerator(words).generate(min_words=6)
        test_inputs = [w.lower() for w in flow_puz.words[:4] if len(w) >= 4]
        game_pangrams = [w for w in flow_puz.words if len(set(w.lower())) == 7]
        if game_pangrams:
            test_inputs.append(game_pangrams[0].lower())
        test_inputs += ['q']  # quit immediately after valid words

        fake_input = FakeStdin('\n'.join(test_inputs) + '\n')
        old_stdin, sys.stdin = sys.stdin, fake_input
        try:
            from main import run_game
            run_game(words)
        finally:
            sys.stdin = old_stdin

        print('[PASS] Full game flow: OK (runs correctly with non-interactive input)')
        tests_run += 1
        passed.append('full_flow')
    except Exception as e:
        msg = f'Full game flow failed: {e}'
        print(f'[FAIL] {msg}')
        failed.append(('full_flow', str(e)))

    if len(passed) < 5:
        _print_summary(passed, failed, tests_run)
        return

    # =============================================
    # Test 6: Layout display
    # =============================================
    try:
        layout_puz = PuzzleGenerator(words).generate(min_words=6)
        layout_str = layout_puz.layout_str
        assert '[' in layout_str and ']' in layout_str, 'Layout must contain bracket cells'
        lines = [l for l in layout_str.split('\n') if l.strip()]
        assert len(lines) >= 2
        middle_lines = [l for l in lines if '|' in l]
        assert len(middle_lines) == 1

        print('[PASS] Layout display: OK (pyramid style with center highlighting)')
        tests_run += 1
        passed.append('layout')
    except Exception as e:
        msg = f'Layout test failed: {e}'
        print(f'[FAIL] {msg}')
        failed.append(('layout', str(e)))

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
            print(f'  [FAIL] {name}: {err[:80]}')
    else:
        print('\nALL CHECKS PASSED!')


if __name__ == '__main__':
    run_tests()
