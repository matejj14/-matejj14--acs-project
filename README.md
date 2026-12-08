# Slovenian spelling bee

## 1. Introduction
This is a project about a slovenian version of a New York Times game called 'Spelling bee'. The whole project will be done by local AI agents such as pi. The goal is to find out how capable those agents are.

## 2. Goals
Firstly the agent should make a working game in terminal. These are some of the cruicial features it needs to implement:
- make a list of all valid slovenian words. That does not include names, acronyms and declensions (sklanjatev) of words. a.k.a. all words are in nominative (slo. imenovalnik)
- generation of the puzzle
- validating the words
- make a list of already found words
- make a point system that awards a different amount of points based on the inputed word. The longer the word the more points. It also needs to detect panagrams - words that consist of all available letters - and award even more points for them.

If the agent succeeds in implementing all basic functionalities, I will move on upgrading the game and adding extra functionalities:
- GUI
- clues that help user find the next word if stuck
- saving the results and showing stats



## 3. Valid Words (Dictionary Filter Pipeline)

This dictionary was built through a multi-stage filtering pipeline applied to the Sloleks 3.1 dataset.
All words in the final list are valid Slovenian **dictionary forms**:

- **Nouns** $→$ nominative singular
- **Verbs** $→$ infinitive form (ending in -ti, e.g. "brati", "pisati")
- **Adjectives** $→$ masculine nominative singular  
- **Adverbs** $→$ invariant form

---

### Data Source

**Sloleks 3.1** - Morphological Lexicon of Slovene  
Version: 3.1 | Authors: Čibej, Jaka et al. (Institute of the Slovene Language, ZRC SAZU)  
URL: https://hdl.handle.net/11356/2080  
License: CC BY-SA 4.0

Sloleks is a comprehensive morphological dictionary developed by the Institute of the Slovene Language at the Research Centre of the Slovenian Academy of Sciences and Arts (ZRC SAZU).

---

### Complete Pipeline Statistics

```
+------------------------------------------------------------+
 | Stage                        Count         Removed        |
 +------------------------------------------------------------+ 
 | Raw Sloleks 3.1 entries    ~372,000                       | 
 | Lemmas extracted            135,061 (before filter)        |
 +------------------------------------------------------------+ FILTERING STAGES:
 | Filter 1 - proper nouns       ~9,874           9,874      |
 | Filter 2 - compounds/MWEs       5,909          15,783     |
 | Filter 3 - incorrect chars       866           16,649     | 
   (x, y, w, Đ/đ only)                                           |
 | Filter 4 - short words (<4)      ~570          17,219     |
 | Filter 5 - AUTOMATIC low        19,655         36,874     | 
   freq < 35                                                       |
 +------------------------------------------------------------+ 
 | FINAL VALID WORDS              85,357          49,704      |
 | Percentage removed                       = 36.8%            |
 +------------------------------------------------------------+
```

### Key XML Attributes Used for Filtering

| Attribute / Path | Purpose |
|---|---|
| `<head><status>` | **MANUAL** or **AUTOMATIC** - indicates whether the entry was verified by a human linguist (MANUAL) or automatically generated from the Gigafida 2.0 corpus (AUTOMATIC). The final dictionary keeps both, but applies a stricter frequency threshold to AUTOMATIC entries (frequency >= 35). |
| `<lexicalUnit @sloleksKey>` | Keys starting with **G_** refer to genuine/common words. Keys starting with **S_** typically indicate proper nouns or other exclusions. We only keep G_-prefixed keys. |
| `<lexicalUnit type="...">` | Values: `single`, `MWE`, `PHRASE`, `compound`. We keep only `type="single"`. Multiple-word expressions (phrases) and compound words are excluded because Spelling Bee uses single-token words only. |
| `<grammarFeature name="type">proper</grammarFeature>` | Explicit flag marking proper nouns (personal names, place names, etc.). All such entries are removed regardless of whether the lemma text starts with a capital letter. |
| `<lemma norm="non-standard">` | Marks non-standard or variant spellings. These are excluded to keep orthographic consistency in the dictionary. |
| `<measure type="frequency" source="Gigafida 2.0">value</measure>` | **Core frequency metric** - how many times this lemma occurs in the Gigafida 2.0 reference corpus (contemporary written Slovene). Only values from `<head>` level are used; frequencies inside `<body>` refer to inflected word forms and are ignored. |

---

### Full Filtering Criteria (All Stages Combined)

#### Included POS Categories:
- **noun** - common nouns only (no proper names): e.g., *abeceda* alphabet, *miza* table  
- **verb** - infinitive form only: e.g., *brati* to read, *pisati* to write
- **adjective** - masculine nominative singular: e.g., *lep* beautiful, *velik* big
- **adverb** - invariant adverbs: e.g., *hitro* fast, *počasi* slowly

#### Exclusion Rules (applied in order):

1. **Proper nouns** $→$ removed all entries with `<grammarFeature name="type">proper</grammarFeature>`
   - Removes names like "Ljubljana", "Slovenec", etc.

2. **Compound words & MWEs** $→$ removed `<lexicalUnit type="compound">` and `type="MWE"`, `type="PHRASE"` entries 
   - Keeps only single-token lemmas

3. **Incorrect characters** $→$ removed any word containing letters NOT in the 25-letter Slovenian alphabet: a,b,c,č,d,e,f,g,h,i,j,k,l,m,n,o,p,r,s,š,t,u,v,z,ž
   - Specifically removes words with **x**, **y**, **w**: foreign loanwords and Anglicisms
   - Specifically removes words with **Đ**/**đ**/**DE**/**de**/**dz**: Croatian/Serbian characters
     Example removed: *međimurski* (Croatian spelling) should be *medjimurski* in Slovene

4. **Words shorter than 4 letters** $→$ removed all entries with word length of only 1, 2, or 3 characters
   - Mostly acronyms (cd, km, nm), initials, single-letter prepositions (a, v)

5. **Frequency cutoff for automatic entries** $→$ AUTOMATIC entries with frequency < 35 removed
   - MANUAL entries are kept regardless of frequency (already verified by linguists)
   - Removed 19,655 words that met all other criteria but were considered rare

---

### Final Statistics Summary

| Metric | Value | Notes |
|---|---|---|
| Total original Sloleks lemmas extracted | 135,061 | All entries after initial extraction + deduplication |
| Final valid words (after ALL filters) | **85,357** | 36.8% of original removed |
| MANUAL entries (verified by linguists) | 74,247 | 87.0% |
| AUTOMATIC entries (corpus-derived) | 11,110 | 13.0% - passed stricter frequency check |

---

### Category Breakdown (Final Set)

```
+------------+--------+----------+----------------------------+
| Category   | Count  | Percentage | Description                |
+------------+--------+----------+----------------------------+
| noun       |41,727 |  48.9%   | Common nouns               | 
| adjective  |28,373 |  33.2%   | Adjectives                 |
| verb       | 9,330 |   10.9%  | Infinitives                |
| adverb     | 5,927 |   6.9%   | Invariant adverbs          |
+------------+--------+----------+----------------------------+
| TOTAL      |85,357 | 100.0%   |                            |
+------------+--------+----------+----------------------------+```

---

### Frequency Distribution (of Final Set)

| Freq Range    | Count | Percentage | Description          | 
|---------------|-------|-------------|---------------------+  
| >= 1,000       |23,614 | 27.7%      | Very common         |
| 100-999        |30,948 | 36.3%      | Common              | 
|   50-99        |13,089 | 15.3%      | Moderate frequency  |
|    30-49       | 8,873 | 10.4%      | Somewhat rare       |
|     10-29      | 8,888 | 10.4%      | Rare (kept anyway)  |
+---------------|-------+----------+---------------------+

---

### Examples of Removed Words

**Removed for incorrect characters (x, y, w, Đ/đ):**
```python
# Contains 'x' - foreign proper names or loanwords
"ajaxov"        # Ajax-related adjective  
"asterixov"     # Asterix-related adjective

# Contains 'y' - English loanwords (Anglicisms)
"agility"       # English sport term  
"afterparty"    # English social event


# Contains 'w' - Western European names/terms  
"antwerpenski"  # Antwerp-related adjective
"adware"        # Computing loanword

# Contains đ - Croatian/Serbian characters (not Slovenian)
"tuđmanizem"    # Tuđman-related ideology (removed)
"međimurski"    # Međimurje region (Croatian spelling)
```

**Removed due to low frequency (<35, AUTOMATIC entries only):**
```python  
# These pass all other filters but are too rare for our purposes
"pikosekunda"        # femtosecond - freq: 28
"mikroklimatizacija" # microclimate - freq: 19  
"ahniti"             # (verb) - freq: 4

# short words (1-3 letters)
"a"                 # single letter preposition - removed by length filter
"ara"               # 3 letters is still not enough
```

---

### Output File Formats

- **slovar.txt** - One word per line, sorted alphabetically, all lowercase (e.g., `abeceda`, `brati`, `lep`)
- **slovar.csv** - CSV with columns: `lemma` (base form), `kategorija` (POS tag), `pogostost` (frequency from Gigafida 2.0 corpus), `status` (MANUAL or AUTOMATIC)

---

### Limitations and Notes

- All words are in their base dictionary form (lemmas), NOT inflected forms. For example: "skakanje" instead of "skačem", "brati" instead of "berem".
 
- Frequency data comes from Gigafida 2.0 corpus. Higher frequency generally means more common in **written** Modern Slovene, but does not necessarily reflect spoken usage or regional variation.

- AUTOMATIC entries (13.0% of final set) were auto-generated from the corpus, but still passed through multiple quality filters as they may contain less standard forms that a human linguist would have excluded. MANUAL entries (87.0%) are fully verified by professional linguists.
 
- Some rare words with frequency < 35 remain in the final list because they were flagged as MANUAL by the original Sloleks dataset and thus deemed worthy of inclusion despite low corpus counts. For Spelling Bee purposes, users may find some of these too obscure.
