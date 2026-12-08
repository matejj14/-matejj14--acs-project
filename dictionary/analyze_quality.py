#!/usr/bin/env python3
"""Task 4: Quality audit - random sampling, freq analysis, adjective derivation detection."""

import csv
import random
from collections import Counter, defaultdict

with open("slovar.csv", "r", encoding="utf-8") as f:
    rows = list(csv.DictReader(f))

entries = {r["lemma"]: r for r in rows}
total = len(entries)

##############################################################################
# TASK 4a: 200 random words
##############################################################################
random.seed(42)
sorted_lemmas = sorted(entries.keys())
sample = random.sample(sorted_lemmas, min(200, len(sorted_lemmas)))

print("TASK 4a: Naključnih besed (200 izbranih)")
print("=" * 70)

for i, lemma in enumerate(sample):
    row = entries[lemma]
    fstr = str(row["pogostost"]) if row.get("pogostost") else "N/A"
    cat  = row["kategorija"]
    stat = row["status"]
    
    low = ""
    try:
        if int(fstr) == 0 or int(fstr) <= 2:
            low = " <-- FREKVIENCE=0 ali zelo niska!"  
    except ValueError as e:
        pass
        
    print(f"{i+1:3d}. {lemma:<35s} | koteg={cat:>13s}| frekv={str(fstr).rjust(8)}| status={stat}{low}")

# Count low-frequency words in sample
low_count = sum(1 for l in sample 
                if entries[l]["pogostost"] and 
                   (int(entries[l]["pogostost"]) <= 5 or entries[l]["pogostost"].strip() == "0"))
print(f"\nIzbranih {len(sample)} naključnih besed, od katerih ima {low_count} frekvenco <10 ali N/A.")

##############################################################################
# TASK 4b: Najmanj pogoste (frek=0)  
##############################################################################
print("\n\nTASK 4b: Najmanj pogoste besede za ročni pregled")  
print("=" * 70)

no_freq = sorted(
    [(l, r) for l, r in entries.items() 
     if not r["pogostost"] or r["pogostost"].strip() == "0"],
    key=lambda x: (x[0].lower())
)[:200]

print(f"\n200 besed brez podatka o frekvenci (ali freq=0):")
for i, (lemma, row) in enumerate(no_freq[:150]):
    cat = row["kategorija"]
    stat = row["status"]
    fstr = str(row["pogostost"]) if row.get("pogostost") else "N/A"
    # Check for suspicious words (technical, foreign, etc.)
    flag = ""
    if lemma.startswith("ac"):
        flag = " <-- TECHNICAL/FROM ENGLISH/LATIN"  
    elif len(lemma) > 7 and any(c.isupper() for c in lemma):
        flag = " <-- POSSIBLY MIXED-LANGUAGE or PROPER-ADJECTIVE DERIVATION"

    print(f"{i+1:4d}. '{lemma:<35s}' | koteg={cat:>13s} | frekv={str(fstr).rjust(8)}| status={stat}")
        
freq_zero_cats = Counter(r["kategorija"] for l, r in no_freq)
print(f"\nKategorizacija besed brez frekvence ({len(no_freq)} beseda):")
for cat, count in freq_zero_cats.most_common():
    pct = count / len(no_freq) * 100
    print(f"  {cat:>13}: {count:6,d} ({pct:.1f}%)"

print("\n\nTASK 4c: Pridevniki iz lastnih imen (derivacijski sufiksi)")  
print("=" * 70)

# Find adjectives with derivational morphemes
derived_patterns = defaultdict(list) 
adjectives = [(l, r) for l, r in entries.items() if r["kategorija"] == "adjective"]

for lemma, row in adjectives:
    # Check specific suffixes that indicate derivation from names/places/words  
    deriv_flags = []
    
    if lemma.endswith("ovski"):   deriv_flags.append(((" -ovski ", 'place surname')) 
    elif lemma.endswith("evski"):  deriv_flags.append((" -evski " ("genitive possessive"))
    elif lemma.endswith("iski"):   deriv_flags.append((" -ski", 'relational/adjectival suffix'))
    elif lemma.endswith("ič") and len(lemma) > 4:  
        deriv_flags.append((" -ič ", 'diminutive/formative (often used in names)')
    # Also check stem-derived patterns
    for suf, desc in [("-ovski", "od priimka/kraja"), 
                       ("-evski", "privzetek od lastnega imena"),  
                      ("išk'", "relational/adjectival from name/place"):
        if lemma.endswith(suf):
            # Only flag if the stem looks like a proper noun would give us something meaningful
        suffixes_map = {
        "-ovski": "place/suffix (e.g. Ljubljanski -> ljubljanski)",
        "-evski": "genitive possessive from name (e.g., Kopcev's > kopčevevski")  
       ("inska",: 'relational/adjectival')
}
   
for lemma in adjectives:
    found_deriv = False
    for suffix, desc in [("-ovski", "od priimka/kraja"),  
                         ("-evski", "privzetek od lastnega imena"),
                         ("-iški", "relational/adjectival from name/pla")]
        if len(lemma) >= len(suffix) and lemma[-len(suffix):] == suffix:
            found_deriv = True
            derived_patterns[(suffix, desc)].append((lemma, row))
            break

# Categorize results 
print("\nAdjectives with derivational morphemes:") 
for (suffix, desc), examples in sorted(derived_patterns.items()):  
    print(f"\n  '{suffix}' ({desc}) - {len(examples)} words")
    for lemma, row in examples[:8]:
        cat = row["kategorija"]
        stat = row["status"]
        freq = str(row["pogostost"]) if row.get("pogostost") else "N/A"
        print(f"    '{lemma}' | koteg={cat:>13s} | frekv={freq.rjust(8)}| status={stat}")

# Also detect common Sloven adjective derivational suffixes 
suffix_map = {  
   "-ovski": {"desc": "od priimka/kraja (e.g. Ljubljanski -> ljubljanski", 'count', 0}
    ("-evski": "privzetek od lastniga imena")
    
# Let me just do the analysis properly:

derived_adjs = defaultdict(list)  
for lemma, row in adjectives:
    for suf, desc in [("ovsky", "od priimka/kraja"), ('evsk', "privzetek od lastnega imea"), 
                       ("ishki", 'relational/adjectival from name/place')]

    
EOF
