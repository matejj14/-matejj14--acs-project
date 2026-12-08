#!/usr/bin/env python3
"""Sloleks 3.1 Lemma Extractor for Spelling Bee Dictionary.

Extracts base forms (lemmas) from the Sloleks 3.1 Morphological Lexicon
(CLARIN.SI), applies filtering, and writes output files.

Data source: https://hdl.handle.net/11356/2080 | CC BY-SA 4.0

=== FILTERING CRITERIA (configurable below) ===
1. ALLOWED_CATEGORIES : Parts of speech to keep (noun, verb, adjective, adverb)
2. MIN_FREQUENCY      : Minimum Gigafida 2.0 corpus frequency
3. EXCLUDED_PTYPE     : Excluded pronunciation types (acronyms, abbreviations, numerals, symbols)
4. MIN_WORD_LENGTH   : Minimum word length in characters

All entries undergo ALL applicable filters regardless of MANUAL/AUTOMATIC status.
Only lemmas (base dictionary forms) are retained; inflected forms, compounds,
non-standard spellings, proper nouns, abbreviations, MWEs are excluded.

Usage:  python sloleks_extractor.py
"""

import csv
import io
import os
import sys
import unicodedata
import zipfile
from collections import Counter
import xml.etree.ElementTree as ET


# ============================================================
# CONFIGURABLE PARAMETERS (centralised for easy modification):
# ============================================================

MIN_FREQUENCY = 10

ALLOWED_CATEGORIES = frozenset({'noun', 'verb', 'adjective', 'adverb'})

EXCLUDED_PTYPE = frozenset({'acronym', 'abbreviation', 'numeral', 'symbol'})

MIN_WORD_LENGTH = 2


# ============================================================
# Valid Slovene characters (Unicode)
# ============================================================

SLOVENE_EXT_CHARS = frozenset([
    '\u010C', '\u010D',  # C-caron / c-caron   (Čč)
    '\u017D', '\u017E',  # Z-caron / z-caron   (Žž)
    '\u0160', '\u0161',  # S-caron / s-caron   (Šš)
    '\u0110', '\u0111',  # D-stroke / d-stroke (Đđ) Serbian-Croatian variant used in Slovene loanwords
])

SLOVENE_ALLOWED = frozenset('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ') | SLOVENE_EXT_CHARS


def _is_valid_slovene_word(word):
    """Check that every character is basic Latin A-Z or a valid Slovene character.

    Rejects foreign characters such as:
      - c-acute / C-cacute (Ć ć U+0106/0107) Croatian/Serbian
      - umlaut (ä ö ü ß) German
      - mu (μ M+03BC) Greek
      - any other non-Slovene diacritics
    """
    return all(c in SLOVENE_ALLOWED for c in word)


# XML namespace constant (for future use / comments)
SLOLEKS_NS = '{http://www.lexicography.org/Sloleks}'


def _name(tag):
    """Strip namespace from a tag name."""
    return tag.rsplit('}', 1)[-1] if '}' in tag else tag


# ============================================================
# Extraction: one <entry> element
# ============================================================

def extract_entry(entry_elem):
    result = {
        'lemma': None,
        'status': 'UNKNOWN',
        'category': '',
        'lemma_type_attr': None,
        'norm_attr': None,
        'freq': -1,
        'lu_type': '',
        'is_proper': False,
        'pronunciation_type': None,
    }

    head_elem = None

    for child in entry_elem:
        tag_name = _name(child.tag)

        if tag_name == 'head':
            head_children = list(child)  # snapshot to avoid iteration issues

            for gc in head_children:
                gn = _name(gc.tag)

                # status
                if gn == 'status' and result['status'] == 'UNKNOWN':
                    raw = (gc.text or '').strip()
                    alpha_part = ''.join(c.upper() for c in raw if c.isalpha())
                    result['status'] = alpha_part if alpha_part else 'UNKNOWN'

                # headword / lemma
                elif gn == 'headword':
                    for hh in gc:
                        hhn = _name(hh.tag)
                        if hhn == 'lemma' and hh.text is not None:
                            result['lemma'] = hh.text.strip()
                            result['lemma_type_attr'] = (hh.get('type') or '').lower()
                            result['norm_attr'] = (hh.get('norm') or '').lower()

                # lexicalUnit
                elif gn == 'lexicalUnit':
                    raw_lt = (gc.get('type') or '').upper()
                    if raw_lt and raw_lt != 'SINGLE':
                        result['lu_type'] = raw_lt

                # grammar block
                elif gn == 'grammar':
                    for gc2 in gc:
                        n3 = _name(gc2.tag)
                        if n3 == 'category' and gc2.text is not None:
                            cat_text = gc2.text.strip()
                            if cat_text:
                                result['category'] = cat_text.lower()

                        if n3 == 'grammarFeature':
                            gf_name = (gc2.get('name') or '').strip()
                            if gf_name == 'type' and gc2.text is not None:
                                gf_val = gc2.text.strip().lower()
                                if gf_val == 'proper':
                                    result['is_proper'] = True

                        elif n3 == 'measure':
                            if (gc2.get('type') or '').strip() == 'frequency':
                                ft = ''.join(c for c in (gc2.text or '') if c.isdigit())
                                if ft:
                                    result['freq'] = int(ft)

                # measureList inside head (lemma frequency)
                elif gn == 'measureList':
                    for ml_child in gc:
                        if _name(ml_child.tag) != 'measure':
                            continue
                        if (ml_child.get('type') or '').strip() != 'frequency':
                            continue
                        ft = ''.join(c for c in (ml_child.text or '') if c.isdigit())
                        if ft:
                            result['freq'] = int(ft)
                            break

            return result

        elif tag_name == 'body':
            break

    return result


# ============================================================
# Filtering
# ============================================================

def filter_entry(data):
    raw = data.get('lemma')
    cat = (data.get('category') or '').strip().lower()
    lt  = (data.get('lemma_type_attr') or '').lower()
    norm_val = (data.get('norm_attr') or '').lower()
    freq   = data.get('freq', -1)
    is_proper = data.get('is_proper', False)
    lu_type = (data.get('lu_type') or '').upper()

    if not raw:
        return False, 'empty_lemma'
    if len(raw) < MIN_WORD_LENGTH:
        return False, 'too_short'
    if not all(c.isalpha() for c in raw):
        return False, 'invalid_chars'
    if not _is_valid_slovene_word(raw):
        return False, 'wrong_characters'
    if ' ' in raw:
        return False, 'multiword_lemma'
    if lt == 'compound':
        return False, 'comp_lemma'
    if norm_val == 'non-standard':
        return False, 'non_standard'
    if lu_type in ('MWE', 'PHRASE'):
        return False, 'mwe'
    if cat not in ALLOWED_CATEGORIES:
        return False, 'wrong_category'
    if is_proper and cat in ('noun', 'adjective'):
        return False, 'proper_noun'

    pron = data.get('pronunciation_type')
    if pron:
        ptype = pron.lower().strip()
        if ptype in EXCLUDED_PTYPE:
            return False, ptype

    if freq < 0:
        return False, 'missing_freq'
    if freq < MIN_FREQUENCY:
        return False, 'low_freq'

    return True, None


# ============================================================
# Main pipeline
# ============================================================

def main():
    zip_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sloleks.zip')
    if not os.path.exists(zip_path):
        print(f'[ERROR] Cannot find Sloleks ZIP: {zip_path}', file=sys.stderr)
        sys.exit(1)

    print('=== Configuration ===')
    print(f'  MIN_FREQUENCY       = {MIN_FREQUENCY}')
    print(f'  ALLOWED_CATEGORIES  = {ALLOWED_CATEGORIES}')
    print(f'  EXCLUDED_PTYPE      = {EXCLUDED_PTYPE}')
    print(f'  MIN_WORD_LENGTH     = {MIN_WORD_LENGTH}')

    with zipfile.ZipFile(zip_path, 'r') as zf:
        xml_list = sorted(n for n in zf.namelist()
                          if n.startswith('Sloleks.3.1/') and n.endswith('.xml'))
    total_xml_files = len(xml_list)
    print(f'[info] Found {total_xml_files} XML files in sloleks.zip')

    stats_total   = 0
    stats_excluded = Counter()
    exclusion_samples = {}
    seen_lemmas   = set()
    all_results   = []

    pre_cat_counts     = Counter()
    pre_status_counts  = Counter()
    pre_freq_buckets   = Counter()

    for idx_file, xml_file in enumerate(xml_list, start=1):
        sys.stdout.write(f'[process] {xml_file.split("/")[-1][:45]:<50s} ')
        sys.stdout.flush()

        with zipfile.ZipFile(zip_path, 'r') as zf:
            raw_bytes = zf.read(xml_file)

        if raw_bytes[:3] == b'\xef\xbb\xbf':
            raw_bytes = raw_bytes[3:]

        stream = io.BytesIO(raw_bytes)

        for event, elem in ET.iterparse(stream, events=['end']):
            tag_name = _name(elem.tag)
            if tag_name != 'entry':
                continue

            stats_total += 1
            data = extract_entry(elem)

            raw_status = (data.get('status') or 'UNKNOWN').upper()
            raw_cat    = data.get('category') or 'unknown'

            pre_cat_counts[raw_cat] += 1
            pre_status_counts[raw_status] += 1
            fval = data.get('freq', -1)
            pre_freq_buckets[fval] += 1

            keep, reason = filter_entry(data)

            if not keep:
                stats_excluded[reason] += 1
                raw_word = (data.get('lemma') or '?')[:30]
                if reason not in exclusion_samples:
                    exclusion_samples[reason] = []
                samples = exclusion_samples[reason]
                if len(samples) < 6 and raw_word.strip():
                    samples.append(raw_word)
                continue

            freq_val = data['freq']
            normed_word = unicodedata.normalize('NFC', (data.get('lemma') or '').strip().lower())

            if not normed_word:
                continue

            if normed_word in seen_lemmas:
                continue
            seen_lemmas.add(normed_word)
            all_results.append((normed_word, raw_status, raw_cat, freq_val))

        if idx_file <= 5 or idx_file == total_xml_files:
            kept_so_far = len(seen_lemmas)
            print(f'{stats_total:>10,d} processed | kept={kept_so_far:>7,d} | '
                  f'excluded={sum(stats_excluded.values()):>8,d}')

    # ---- Write output files ----
    print('\n[report] Writing output files...')

    sorted_lemmas = sorted(r[0] for r in all_results)

    txt_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'slovar.txt')
    with open(txt_path, 'w', encoding='utf-8') as f:
        for lemma in sorted_lemmas:
            f.write(lemma + '\n')
    print(f'  Written {len(sorted_lemmas):>7,d} entries to {txt_path}')

    csv_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'slovar.csv')
    result_lookup = {}
    for r in all_results:
        if r[0] not in result_lookup:
            result_lookup[r[0]] = r

    with open(csv_path, 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['lemma', 'kategorija', 'pogostost', 'status'])
        for lemma in sorted_lemmas:
            r = result_lookup[lemma]
            freq_str = str(r[3]) if r[3] > 0 else ''
            status_str = (r[1] or 'unknown').lower()
            cat_str = ((r[2] or '')).lower()
            w.writerow([r[0], cat_str, freq_str, status_str])
    print(f'  Written CSV')

    exc_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'excluded_words.csv')
    with open(exc_path, 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['beseda', 'razlog', 'kategorija'])
        for reason in sorted(stats_excluded.keys()):
            count = stats_excluded[reason]
            samples = exclusion_samples.get(reason, [])
            sample_str = ', '.join(sorted(set(samples)))[:255]
            w.writerow([sample_str, reason, str(count)])
    print(f'  Written excluded words to {exc_path}')

    _print_final_report(all_results, stats_total,
                        stats_excluded, exclusion_samples,
                        pre_cat_counts, pre_status_counts, pre_freq_buckets)


# ============================================================
# Reporting helpers
# ============================================================

def _fmt_number(n):
    """Format integer with underscore thousands separator."""
    if not isinstance(n, int):
        n = int(n)
    s = str(abs(n))
    if len(s) <= 3:
        return ('-' if n < 0 else '') + s
    parts = [s[max(0, i - 3):i] for i in range(len(s), 0, -3)]
    result = '_'.join(reversed(parts))
    return '-' + result if n < 0 else result


def _print_final_report(all_results, total_entries, stats_excluded, exclusion_samples,
                        pre_cat_counts, pre_status_counts, pre_freq_buckets):
    cat_counts   = Counter()
    status_counts = Counter()
    freq_vals_all = []

    for lemma, status, category, freq_val in all_results:
        ci = (category or 'unknown').lower()
        si = ((status or 'UNKNOWN')).upper() if isinstance(status, str) else 'UNKNOWN'
        cat_counts[ci] += 1
        status_counts[si] += 1
        if freq_val > 0:
            freq_vals_all.append(freq_val)

    total_kept   = len(all_results)
    exc_total    = sum(stats_excluded.values())

    print('\n' + '=' * 62)
    print('  FINAL REPORT -- Sloleks 3.1 Lemma Extraction')
    print('=' * 62)

    # --- Counts summary ---
    initial_fmt = str(total_entries)
    exc_fmt     = str(exc_total)
    kept_fmt    = str(total_kept)
    print('\n--- Counts / Stevila ---')
    print(f'   Initial number of entries parsed : {initial_fmt:>10}')
    print(f'   Total excluded                 : {exc_fmt:>10}')
    print(f'   Final number of lemmas          : {kept_fmt:>10}')

    # --- Pre-filter category distribution ---
    print(f'\n--- Pre-filter: Parts of speech (total = {initial_fmt}) ---')
    for cat_name in ['noun', 'verb', 'adjective', 'adverb']:
        ct = pre_cat_counts.get(cat_name, 0)
        pct = ct / total_entries * 100 if total_entries else 0
        print(f'   {cat_name:<12s}: {ct:>10,d} ({pct:6.1f} %)')

    remaining_cats = sorted(set(pre_cat_counts.keys()) - set(ALLOWED_CATEGORIES))
    if remaining_cats:
        for c in remaining_cats[:10]:
            ct = pre_cat_counts[c]
            pct = ct / total_entries * 100 if total_entries else 0
            print(f'      {c:^12s}: {ct:>6,d} ({pct:5.1f} %)')
        if len(remaining_cats) > 10:
            other_sum = sum(pre_cat_counts[c] for c in remaining_cats[10:])
            pct = other_sum / total_entries * 100 if total_entries else 0
            print(f'      ... (+{len(remaining_cats)-10} more): {other_sum:,}')

    # --- Pre-filter status distribution ---
    print('\n--- Pre-filter: Status ---')
    for s in sorted(pre_status_counts.keys()):
        cnt = pre_status_counts[s]
        pct = cnt / total_entries * 100 if total_entries else 0
        print(f'   {s:<12s}: {cnt:>10,d} ({pct:5.1f} %)')

    # --- Frequency distribution: pre-filter (for freq < MIN_FREQUENCY) ---
    print('\n--- Pre-filter: Frequency buckets ---')
    for bucket_key in sorted(pre_freq_buckets.keys()):
        cnt = pre_freq_buckets[bucket_key]
        if bucket_key == -1:
            label = 'no_freq'
        elif bucket_key is None:
            label = 'None'
        else:
            label = str(bucket_key)
        pct = cnt / total_entries * 100 if total_entries else 0
        print(f'   freq == {label:<12s}: {cnt:>10,d} ({pct:5.1f} %)')

    # --- Frequency distribution in final dictionary ---
    if freq_vals_all:
        min_f = min(freq_vals_all)
        max_f = max(freq_vals_all)
        sorted_f = sorted(freq_vals_all)
        median_f = sorted_f[len(sorted_f) // 2]

        buckets_post = Counter()
        for fv in freq_vals_all:
            bucket_post = (fv - 1) // 10 * 10 + 1
            if bucket_post >= MIN_FREQUENCY:
                buckets_post[bucket_post] += 1

        print('\n--- Frequency distribution (final dictionary) ---')
        print(f'   min: {min_f:>10,d}')
        print(f'   median: {median_f:>10,d}')
        print(f'   max: {max_f:>12,}')
        print('\n   Frequency bins:')
        for bucket in sorted(buckets_post.keys()):
            cnt = buckets_post[bucket]
            pct = cnt / total_kept * 100 if total_kept else 0
            upper = bucket + 9
            print(f'      {bucket:>6,d}-{upper:>2,d} : {cnt:>10,d} ({pct:5.1f} %)')

    # --- Category distribution (final) ---
    print('\n--- Parts of speech (final dictionary: {} entries total) ---'.format(kept_fmt))
    for cat_name in ['noun', 'verb', 'adjective', 'adverb']:
        cnt = cat_counts.get(cat_name, 0)
        pct = cnt / total_kept * 100 if total_kept else 0
        print(f'   {cat_name:<12s}: {cnt:>10,d} ({pct:5.1f} %)')

    # --- Status ratio (final) ---
    manual_count = status_counts.get('MANUAL', 0)
    auto_count   = status_counts.get('AUTOMATIC', 0)
    print('\n--- MANUAL vs AUTOMATIC ratio ---')
    if total_kept:
        pct_m = manual_count / total_kept * 100
        pct_a = auto_count / total_kept * 100
        print(f'   MANUAL:     {manual_count:>10,d} ({pct_m:.1f} %)')
        print(f'   AUTOMATIC:  {auto_count:>10,d} ({pct_a:.1f} %)')

    # --- Excluded words breakdown ---
    exc_int = int(exc_total)
    print('\n--- Exclusion reasons (total excluded = {:,}) ---'.format(exc_int))
    for reason in sorted(stats_excluded.keys(), key=lambda r: -stats_excluded[r]):
        cnt = stats_excluded[reason]
        pct = cnt / exc_total * 100 if exc_total else 0
        print(f'   {reason:<23s}: {cnt:>10,d} ({pct:5.1f} %)')

    # --- Sample excluded words ---
    shown = 0
    print('\n--- Example excluded words ---')
    for reason in sorted(stats_excluded.keys()):
        cnt = stats_excluded[reason]
        if cnt == 0 or cnt < 3:
            continue
        samples = exclusion_samples.get(reason, [])
        if not samples:
            continue
        if shown >= 6:
            break
        print('\n   Reason: "{}" ({})'.format(reason, cnt))
        for s in sorted(set(samples))[:5]:
            print('     - {}'.format(s))
        shown += 1

    print('\n' + '=' * 62)


if __name__ == '__main__':
    main()
