#!/usr/bin/env python3
"""
Comprehensive tests for the Spelling Bee dictionary (slovar.txt / slovar.csv).

Tests validate data quality, correctness, and fitness for use in
the NYT-style Slovenian Spelling Bee game.  Run via:  python test_dictionary.py
"""

import csv
import os
import re
import sys
import unittest
import unicodedata
from collections import Counter


DATA_DIR = os.path.dirname(os.path.abspath(__file__))
SLOVAR_TXT = os.path.join(DATA_DIR, 'slovar.txt')
SLOVAR_CSV = os.path.join(DATA_DIR, 'slovar.csv')


def load_words():
    with open(SLOVAR_TXT, 'r', encoding='utf-8') as f:
        return [l.strip() for l in f if l.strip()]


def load_csv_entries():
    entries = {}
    with open(SLOVAR_CSV, 'r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        for row in reader:
            entries[row['lemma']] = row
    return entries


# Valid Slovene extended Latin characters
VALID_SLOVENE_CHARS = frozenset(
    set('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ') |
    {'\u010C', '\u010D', '\u017D', '\u017E',
     '\u0160', '\u0161', '\u0110', '\u0111'}  # Čč Žž Šš Đđ
)


# ============================================================
class TestFileStructure(unittest.TestCase):
    def test_slovar_txt_exists(self):
        self.assertTrue(os.path.isfile(SLOVAR_TXT))

    def test_slovar_csv_exists(self):
        self.assertTrue(os.path.isfile(SLOVAR_CSV))

    def test_slovar_txt_not_empty(self):
        words = load_words()
        self.assertGreater(len(words), 50000,
                           "Expected >50K words, got %d" % len(words))

    def test_csv_header_columns(self):
        with open(SLOVAR_CSV, 'r', encoding='utf-8') as f:
            header = f.readline().strip()
        for col in ('lemma', 'kategorija', 'pogostost', 'status'):
            self.assertIn(col, header, "CSV column '%s' missing" % col)


# ============================================================
class TestWordQuality(unittest.TestCase):

    def setUp(self):
        self.words = load_words()
        self.csv_entries = load_csv_entries()

    def test_all_lower_case(self):
        for i, w in enumerate(self.words):
            self.assertEqual(w, w.lower(), "Line %d: '%s' not lowercase" % (i+1, w))

    def test_no_uppercase_start(self):
        bad = []
        for i, w in enumerate(self.words):
            if w and w[0].isupper():
                bad.append((i+1, w[:20]))
        self.assertEqual(len(bad), 0, "First few: %s" % str(bad[:5]))

    def test_all_alpha_only(self):
        bad = [(i+1, w) for i, w in enumerate(self.words) if not w.isalpha()]
        self.assertEqual(len(bad), 0, "Issues: %s" % str(bad[:5]))

    def test_no_numbers_in_words(self):
        digits = [w for w in self.words if re.search(r'\d', w)]
        self.assertEqual(len(digits), 0, "Words with digits: %s" % str(digits[:5]))

    def test_no_dots_or_punctuation(self):
        bad = []
        for w in self.words:
            if not all(c.isalpha() or c in 'ccsszzddDDSSZZ' for c in w):
                # allow diacritics only, check specific chars
                has_bad = any(
                    ord(c) > 127 and c not in VALID_SLOVENE_CHARS
                    for c in w
                )
                if has_bad:
                    bad.append(w)
        self.assertEqual(len(bad), 0, "Words with bad punctuation: %s" % str(bad[:5]))

    def test_all_alpha_unicode(self):
        bad = [w for w in self.words if not all(c.isalpha() for c in w)]
        self.assertEqual(len(bad), 0, "Non-alphabetic: %s" % str(bad[:5]))

    def test_valid_slovene_characters_only(self):
        """Every character must be basic Latin A-Z or a valid Slovene extended char."""
        bad = []
        for i, w in enumerate(self.words):
            for c in w:
                if c not in VALID_SLOVENE_CHARS:
                    bad.append((i+1, w, "U+%04X" % ord(c)))
                    break
        self.assertEqual(len(bad), 0,
                         "Non-Slovene characters: \n" + "\n".join(
                            "  Line %d: '%s' char=%s" % (a,b,c) for a,b,c in bad[:5]))

    def test_min_word_length_2(self):
        short = [w for w in self.words if len(w) < 2]
        self.assertEqual(len(short), 0, "Short words: %s" % str(short[:10]))

    def test_no_spaces_in_words(self):
        bad = [w for w in self.words if ' ' in w or '\t' in w]
        self.assertEqual(len(bad), 0, "Words with spaces: %s" % str(bad[:5]))

    def test_unique_entries(self):
        seen = set()
        for i, w in enumerate(self.words):
            self.assertNotIn(w, seen, "Duplicate at line %d: '%s'" % (i+1, w))
            seen.add(w)
        self.assertEqual(len(seen), len(self.words))

    def test_alphabetical_order(self):
        for i in range(1, len(self.words)):
            prev = self.words[i-1]
            curr = self.words[i]
            self.assertLessEqual(prev, curr,
                                 "Order wrong: '%s' > '%s'" % (prev, curr))

    def test_unicode_nfc_normalized(self):
        bad = [w for w in self.words if unicodedata.normalize('NFC', w) != w]
        self.assertEqual(len(bad), 0, "Not NFC: %s" % str(bad[:5]))


# ============================================================
class TestCSVMetadata(unittest.TestCase):

    def setUp(self):
        self.entries = load_csv_entries()

    def test_valid_category(self):
        valid_cats = {'noun', 'verb', 'adjective', 'adverb'}
        bad = [(w, e['kategorija']) for w, e in self.entries.items()
               if (e.get('kategorija') or '').lower() not in valid_cats]
        self.assertEqual(len(bad), 0, "Invalid category: %s" % str(bad[:5]))

    def test_no_missing_frequency(self):
        all_empty = [(w, e['pogostost']) for w, e in self.entries.items()
                     if not (e.get('pogostost') or '').strip()]
        if all_empty:
            self.fail("Missing frequency: %s" % str(all_empty[:5]))

    def test_all_frequencies_valid(self):
        bad = []
        for w, e in self.entries.items():
            freq_str = (e.get('pogostost') or '').strip()
            if not freq_str:
                bad.append((w, 'empty'))
                continue
            try:
                freq = int(freq_str)
                if freq < 10:
                    bad.append((w, "freq=%d" % freq))
            except ValueError:
                bad.append((w, "'%s' not int" % freq_str))
        self.assertEqual(len(bad), 0, "Freq issues: %s" % str(bad[:5]))

    def test_valid_status(self):
        valid = {'manual', 'automatic'}
        bad = [(w, e['status']) for w, e in self.entries.items()
               if (e.get('status') or '').lower() not in valid]
        self.assertEqual(len(bad), 0, "Bad status: %s" % str(bad[:5]))

    def test_csv_txt_sets_match(self):
        words = load_words()
        csv_keys = set(self.entries.keys())
        txt_set = set(words)
        extra_csv = list(csv_keys - txt_set)[:3]
        extra_txt = list(txt_set - csv_keys)[:3]
        self.assertSetEqual(csv_keys, txt_set,
                             "Extra CSV: %s | Extra TXT: %s" % (extra_csv, extra_txt))
        self.assertEqual(len(self.entries), len(words),
                         "Count mismatch: CSV=%d TXT=%d" % (len(self.entries), len(words)))


# ============================================================
class TestWordClassDistribution(unittest.TestCase):

    def setUp(self):
        self.entries = load_csv_entries()
        self.nouns  = [w for w, e in self.entries.items() if (e['kategorija'] or '').lower() == 'noun']
        self.verbs  = [w for w, e in self.entries.items() if (e['kategorija'] or '').lower() == 'verb']
        self.adjs   = [w for w, e in self.entries.items() if (e['kategorija'] or '').lower() == 'adjective']
        self.adverbs = [w for w, e in self.entries.items() if (e['kategorija'] or '').lower() == 'adverb']

    def test_nouns_abundant(self):
        self.assertGreater(len(self.nouns), 20000, "Nouns=%d" % len(self.nouns))

    def test_verbs_sufficient(self):
        self.assertGreater(len(self.verbs), 5000, "Verbs=%d" % len(self.verbs))

    def test_adjectives_abundant(self):
        self.assertGreater(len(self.adjs), 15000, "Adjectives=%d" % len(self.adjs))

    def test_adverbs_sufficient(self):
        self.assertGreater(len(self.adverbs), 3000, "Adverbs=%d" % len(self.adverbs))

    def test_only_allowed_categories(self):
        allowed = {'noun', 'verb', 'adjective', 'adverb'}
        other_cats = [(w, e['kategorija']) for w, e in self.entries.items()
                      if (e.get('kategorija') or '').lower() not in allowed]
        self.assertEqual(len(other_cats), 0, "Other: %s" % str(other_cats[:5]))


# ============================================================
class TestExclusionQuality(unittest.TestCase):

    def setUp(self):
        self.words = load_words()
        self.entries = load_csv_entries()

    def test_slovene_special_chars_present(self):
        """Check that č, š, ž characters exist in the dictionary."""
        specials = set()
        for w in self.words:
            for c in w:
                if ord(c) > 127:
                    specials.add(c)
        required = {'č', 'š', 'ž'}
        missing = required - specials
        self.assertEqual(missing, set(), "Missing Slovene special chars: %s" % str(missing))

    def test_minimum_frequency_met(self):
        below = []
        for w, e in self.entries.items():
            freq_str = (e.get('pogostost') or '').strip()
            if not freq_str:
                below.append(w)
                continue
            freq = int(freq_str)
            if freq < 10:
                below.append("%s(f=%s)" % (w, freq_str))
        self.assertEqual(len(below), 0, "Below threshold: %s" % str(below[:5]))

    def test_no_proper_nouns(self):
        upper = [w for w in self.words if w and w[0].isupper()]
        self.assertEqual(len(upper), 0, "Uppercase: %s" % str(upper[:5]))

    def test_no_multiword_expressions(self):
        multi = [w for w in self.words if ' ' in w]
        self.assertEqual(len(multi), 0, "Multi-word: %s" % str(multi[:5]))

    def test_no_numbers_or_symbols_in_words(self):
        bad = []
        for w in self.words:
            has_digits = any(c.isdigit() for c in w)
            if has_digits:
                bad.append(w)
        self.assertEqual(len(bad), 0, "Digits found: %s" % str(bad[:5]))


if __name__ == '__main__':
    unittest.main(verbosity=2)
