#!/usr/bin/env python3
"""
Sloleks 3.1 Lemma Extractor for Spelling Bee Dictionary

Izvleče leme (osnovne oblike) iz slovenskega morfološkega slovarja Sloleks 3.1.
Filtrira samo besede, primerne za igro Spelling Bee: samostalnike, glagole,
pridevnike in prislove — brez lastnih imen, kratic, števil, simbolov
in ne-besednih zapisov.

Vir podatkov: CLARIN.SI - https://hdl.handle.net/11356/2080
Licenca podatkov: CC BY-SA 4.0
"""

import argparse
import csv
import os
import re
import sys
import unicodedata
from collections import Counter, defaultdict


# -----------------------------------------------------------
# XML parsing helpers (lightweight regex-based)
# -----------------------------------------------------------

def _get_text(block, tag):
    pat = '<' + tag + r'>\s*([^<]+)</' + tag + '>'
    m = re.search(pat, block)
    return m.group(1).strip() if m else ''


def _get_attr(block, tag, attr):
    pat = '<' + tag + r'\b[^>]*?\b' + attr + r'\s*=\s*"([^"]*)"'
    m = re.search(pat, block)
    return m.group(1) if m else None


def _get_all_type_feats(block):
    """Get all grammarFeature name=value pairs."""
    pat = r'name="type">\s*(\w+)\s*'
    return [m_.group(1).lower() for m_ in re.finditer(pat, block)]


# -----------------------------------------------------------
# Entry extraction from <entry> blocks
# -----------------------------------------------------------

def extract_entry_info(block):
    """Parse one XML entry and return dict with key info."""
    info = {}
    
    info['status'] = _get_text(block, 'status') or 'UNKNOWN'

    # Parse lemma
    pat1 = r'<lemma\s+([^>]*)>([^<]+)</lemma>'
    m1 = re.search(pat1, block)
    
    if m1:
        info['raw_lemma'] = m1.group(2).strip()
        info['lemma_type'] = _get_attr(block, 'lemma', 'type')
        info['norm'] = _get_attr(block, 'lemma', 'norm')
    else:
        # Fallback: lemma without attributes
        pat0 = r'<lemma>([^<]+)</lemma>'
        m1 = re.search(pat0, block)
        if m1:
            info['raw_lemma'] = m1.group(1).strip()
            info['lemma_type'] = ''
            info['norm'] = None
    
    # If raw lemma still empty after both patterns, return early
    if not info.get('raw_lemma'):
        info['norm'] = None
        info['lemma_type'] = ''

    info['category'] = (_get_text(block, 'category') or 'residual').lower()

    # Pronunciation subcategory
    pat_pron = r'subcategory\s+type="pronunciation">\s*(\S+)\s*'
    m2 = re.search(pat_pron, block)
    if m2:
        val = m2.group(1).strip()
        info['pron_type'] = val.split(' ')[0].lower()

    # grammarFeature type values (proper/common distinction)
    info['type_features'] = _get_all_type_feats(block)

    # Frequency from Gigafida 2.0
    pat_freq = r'<measure\s+type="frequency"[^>]*>\s*(\d+)'
    mf = re.search(pat_freq, block)
    info['freq'] = int(mf.group(1)) if mf else -1

    # lexicalUnit type
    info['lu_type'] = (_get_attr(block, 'lexicalUnit', 'type') or '').upper()

    return info


# -----------------------------------------------------------
# Filtering logic
# -----------------------------------------------------------

EXCLUDED_PRONOUNC = {'acronym', 'abbreviation', 'numeral', 'symbol'}
VALID_CATS = {'noun', 'verb', 'adjective', 'adverb'}


def should_include(info):
    """Return (keep, reason). Reasons are for stats tracking."""
    
    # 1) Pronunciation type (skip acronyms etc.)
    pt = ((info.get('pron_type') or '').lower())
    if pt in EXCLUDED_PRONOUNC:
        return False, pt
    
    # 2) Valid word class check
    raw = info.get('raw_lemma', '')
    cat = info.get('category', 'residual').lower()
    
    if not raw:
        return False, 'no_lemma'
    if cat not in VALID_CATS:
        return False, 'wrong_category'

    # 3) Compound lemma (type="compound")
    lt_val = ((info.get('lemma_type') or '').lower()) == 'compound'
    if lt_val:
        return False, 'comp_lemma'
    
    # 4) MWE entries
    lu_val = info.get('lu_type', '')
    if lu_val in ('MWE', 'PHRASE'):
        return False, 'mwe'
    
    # 5) Multi-word lemma (contains space)
    if ' ' in raw:
        return False, 'multiword_lemma'
    
    # 6) Non-standard norm on lemma
    nv_val = ((info.get('norm') or '').lower())
    if nv_val == 'non-standard':
        return False, 'non_standard'
    
    # 7) Proper noun / proper adjective
    feats = info.get('type_features', [])
    is_proper = 'proper' in feats
    if is_proper and cat in ('noun', 'adjective'):
        return False, 'proper_noun'
    
    # 8) Must have latin letters
    if not raw.strip().isalpha():
        return False, "invalid_chars"
    if len(raw.strip()) < 2:
        return False, "too_short"
        return False, 'no_letters'
    
    # 9) Minimum length (filter noise for target categories)
    if cat in ('noun', 'verb', 'adjective') and len(raw.strip()) < 3:
        return False, 'too_short'

    return True, None


def normalize_lemma(raw):
    """Normalize lemma to NFC lowercase."""
    return unicodedata.normalize('NFC', raw.strip().lower())


# -----------------------------------------------------------
# Archive processing
# -----------------------------------------------------------

def process_zip(zip_path, stats_holder):
    """Process the entire Sloleks ZIP. Returns (results, stats, exclusion_ex)."""
    import zipfile
    
    # Get XML file list
    with zipfile.ZipFile(zip_path, 'r') as zf:
        xml_files = sorted([n for n in zf.namelist() if
                          n.startswith('Sloleks.3.1/') and n.endswith('.xml')])

    print('[info] Found {} XML files'.format(len(xml_files)))
    for fn in xml_files[:5]:
        print('    {}'.format(fn))
    if len(xml_files) > 5:
        print('    ... plus {} more\n'.format(len(xml_files)-5))
    
    seen = set()
    results = []
    exclusion_ex = defaultdict(list)

    with zipfile.ZipFile(zip_path, 'r') as zf:
        for xml_file in sorted(xml_files):
            short_name = xml_file.split('/')[-1][:20]
            print('[process] {}... '.format(short_name), end='', flush=True)
            
            with zf.open(xml_file) as xf:
                content = xf.read().decode('utf-8', errors='replace')

            entries_raw = content.split('<entry>')
            valid_count = 0
            
            for entry in entries_raw[1:]:
                if '</entry>' not in entry:
                    continue
                
                block = entry.split('</entry>')[0]
                info = extract_entry_info(block)
                
                stats_holder['total'] += 1
                
                keep, reason = should_include(info)
                
                if not keep:
                    stats_holder['excluded'][reason] += 1
                    raw_text = (info.get('raw_lemma') or '?')[:30] or '?'
                    samples = exclusion_ex[reason]
                    if len(samples) < 4:
                        samples.append(raw_text)
                    continue
                
                normed = normalize_lemma(info['raw_lemma'])
                
                if normed in seen:
                    stats_holder['duplicates'] += 1
                    continue
                seen.add(normed)
                
                res_info = dict(info)
                res_info['_normed'] = normed
                results.append((normed, res_info))
                valid_count += 1
            
            print('valid={}'.format(valid_count))

    return results, stats_holder, exclusion_ex


# -----------------------------------------------------------
# Output writing
# -----------------------------------------------------------

def write_outputs(results, txt_path, csv_path):
    """Write slovar.txt and slovar.csv."""
    
    # Group by lemma (should already be unique due to dedup)
    entries_by_lemma = {}
    for normed, info in results:
        if normed not in entries_by_lemma:
            entries_by_lemma[normed] = []
        entries_by_lemma[normed].append(info)
    
    sorted_keys = sorted(entries_by_lemma.keys())

    # slovar.txt - one word per line
    with open(txt_path, 'w', encoding='utf-8') as f:
        for lemma in sorted_keys:
            f.write(lemma + '\n')

    # slovar.csv - with metadata
    with open(csv_path, 'w', encoding='utf-8', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['lemma', 'kategorija', 'pogostost', 'status', 'vrsta_pronun'])
        for lemma in sorted_keys:
            infolist = entries_by_lemma[lemma]
            cat = infolist[0].get('category', '')
            freq_list = [i.get('freq') or 0 for i in infolist]
            freq = max(freq_list) if freq_list else 0
            if freq <= 0:
                freq_str = ''
            else:
                freq_str = str(freq)
            status = (infolist[0].get('status') or 'UNKNOWN').lower()
            pron_raw = infolist[0].get('pron_type') or ''
            pron = pron_raw.upper().replace('-', '_') if pron_raw else 'SLOVENE_G2P'
            
            writer.writerow([lemma, cat, freq_str, status, pron])

    return sorted_keys


# -----------------------------------------------------------
# Main
# -----------------------------------------------------------

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))


def main():
    parser = argparse.ArgumentParser(
        description='Extract lemmas from Sloleks 3.1 for Spelling Bee'
    )
    parser.add_argument('zip_path', nargs='?', default=None, help='Path to sloleks.zip')
    args = parser.parse_args()

    zip_path = os.path.join(SCRIPT_DIR, 'sloleks.zip')
    if not os.path.exists(zip_path):
        print('[ERROR] Cannot find Sloleks ZIP: ' + zip_path, file=sys.stderr)
        sys.exit(1)

    stats_holder = {'total': 0, 'excluded': Counter(), 'duplicates': 0}

    print('\n[info] Processing: {}'.format(zip_path))

    results, stats_holder, exclusion_ex = process_zip(zip_path, stats_holder)
    
    txt_path = os.path.join(SCRIPT_DIR, 'slovar.txt')
    csv_path = os.path.join(SCRIPT_DIR, 'slovar.csv')
    
    sorted_lemmas = write_outputs(results, txt_path, csv_path)

    # Calculate stats
    cat_counts = Counter(info['category'] for _, info in results if isinstance(info, dict))
    
    print('\n' + '=' * 60)
    print('EKSTRAKCIJA KONČANA')
    print('=' * 60)
    
    total_entries = stats_holder['total']
    valid_count = len(results)
    dupes = stats_holder['duplicates']
    
    print('\nSkupaj obdelanih vnosov:  {:>12,d}'.format(total_entries))
    print('Veljavnih lem izvlečenih: {:>13,d}'.format(valid_count))
    print('Podvojnih (preskočeno):   {:>13,d}'.format(dupes))
    
    print('\nIzločeni po vzroku:')
    for reason, count in stats_holder['excluded'].most_common():
        samples = exclusion_ex.get(reason, [])
        sample_str = ' '.join(samples[:3]) if samples else '(nobeno)'
        print('  {:<23s} {:>8,d}   primeri: [{}]'.format(reason, count, sample_str))

    print('\nBesedne vrste:')
    for cat in ['noun', 'verb', 'adjective', 'adverb']:
        c = cat_counts.get(cat, 0)
        if c > 0:
            pct = c / valid_count * 100 if valid_count else 0
            print('  {:>13s}: {:>7,d} ({:.1f}%)'.format(cat, c, pct))

    total_excluded = sum(stats_holder['excluded'].values())
    print('\nSkupaj izločenih: ~{:>11,d}'.format(total_excluded))
    
    # Check words in our dictionary
    print('\nPrva lema: ' + sorted_lemmas[0] if sorted_lemmas else 'BESOD')
    zadnjih = sorted_lemmas[-20:] if len(sorted_lemmas) > 19 else sorted_lemmas
    print('Zadnjih 20 lem: ' + ', '.join(zadnjih))


if __name__ == '__main__':
    main()
