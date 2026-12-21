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

---

## 4. CLI Game Implementation

This chapter explains the Spelling Bee game engine built in the `project/spelling_bee/` directory using Python 3.

### Overview

- **Puzzle generation** creates valid puzzles from the dictionary
- **Word validation** checks input against the 85,357-word dictionary file (`slovar.txt`) and puzzle constraints
- **Point system** rewards longer words with more points and detects pangrams

### File Structure

The game consists of four modules:

| File | Responsibility |
|---|---|
| `dictionary_loader.py` | Loads from `../dictionary/slovar.txt` one word per line, all lowercase. Returns a list of 85,357 words |
| `puzzle_generator.py` | Creates valid 7-letter puzzles with a highlighted center char (must appear in every valid word). Enforces vowel (2-3), and guarantees at least 1 pangram exists |
| `scoring.py` | Tracks found words, points, duplicate rejection, and pangram detection |
| `main.py` | CLI game loop: displays puzzle header, prompts for input, validates each answer, shows feedback, calculates score, prints end-of-game summary grouped by word length |

### Puzzle Generation Algorithm

The generator uses a **frequency-based random sampling approach**:

1. Builds a per-character index of all dictionary words (≥4 chars)
2. Picks the most common center letter candidates from the frequency pool (top ~30)
3. Samples candidate words containing each center char
4. Randomly merges word character sets until exactly 7 unique letters are covered, building a set of exactly **7 unique puzzle letters**
5. Filters to keep valid = center char must appear in every valid word using only the 7 letters + contains that letter
6. Validates constraints: **2–3 vowels**, at least one pangram (word using all 7 letters), and ≥6 words total
7. If any constraint fails, retries with a new center or different combo until success
8. Falls back after max attempts (~300 per puzzle)

#### Hard Constraints:
- Exactly **2–3 vowels** across the 7 puzzle letters (fewer = too hard, more = too many valid words to be a pangram is very rare!
- **At least one pangram must exist** — if no dictionary word uses all 7 letters, that combo is discarded
- Center letter appears in at least **6 valid words** (≥4 chars each)

### Word Validation Pipeline

Every player input goes through these 4 checks:

1. **Minimum length**: Must be ≥4 characters (rejects acronyms, initials, prepositions)
2. **Center letter mandatory**: Must contain the puzzle's center char
3. **Dictionary lookup**: Must exist in `slovar.txt`
4. **Letter set constraint**: All letters must come from the 7-letter puzzle set

If any check fails, an appropriate error message is shown (e.g., "Prekratka!", "Mora vsebovati črko [X]!", or "ni v slovarju").

### Point System

Points are awarded based on word length **before** the pangram bonus:

| Word Length | Base Points |
|-------------|:---:|
| 4 letters   | 1 |
| 5 letters   | 5 |
| 6 letters   | 6 |
| ...         | ...
| N letters (N ≥ 5)   | N points |

**Pangram Bonus**: A word that uses all **7 puzzle letters earns its base score + 7-point bonus.

Example: a 9-letter pangram = 9 (base) + 7 (bonus) = 16 total points for that word!

### Display Format

```
==================================================
  SLOVENIAN SPELLING BEE
==================================================
Pisane črke:   a, e, j, m, n, t, v     ← center 'm' is yellow/Dark terminal compatible
Dolžina besed: >= 4 črke

Beseda: vaja
  ✓ 'vaja' — 1 točka

Beseda: celjenje
  ✓ 'celjenje' — 8 točk

Beseda: miljenec
  ★ PANGRAM! 'miljenec' -- 16 točk (bonus +7)
```

## 5. PWA (Progressive Web App) Implementation

This chapter explains the browser-based Progressive Web App version of the game, located in `pwa/`.

### What was built

The existing Python terminal game was ported to TypeScript and wrapped into a full responsive web application with offline support. The original Python code was **not modified** — it remains the reference for all game rules.

### How the PWA works

1. **Game logic port**: All puzzle generation, word validation, scoring, and pangram detection were rewritten in TypeScript (`pwa/src/game/`). Each module mirrors a Python file one-to-one so the behavior is identical.

2. **Dictionary handling**: The script `pwa/scripts/copy-dictionary.js` copies `../dictionary/slovar.txt` into `pwa/public/data/slovar.txt` at build time. On first load, the app fetches that file once (~970 KB) and caches it in **IndexedDB** for instant future loads and offline play. It is **not** included in the Workbox precache because individual files exceeding 1 MB are rejected by default.

3. **UI**: The layout is a left/right split — left side has the title, honeycomb letter cluster, input box, and feedback; right side shows the score, progress bar, found words list, and action buttons. On screens under 820 px the columns stack vertically.

4. **PWA capabilities** (via `vite-plugin-pwa`):
   - Web App Manifest (`manifest.webmanifest`) with name, short_name, icons, theme color
   - Service worker generated by Workbox that precaches the app shell (HTML, CSS, JS, icons)
   - Install prompt on supported browsers — users can "Install" the game to their home screen / Start menu and run it as a standalone app without the browser chrome
   - Auto-update detection — when a new build is deployed, the service worker notifies the user that content has been updated

### File structure at a glance

```
pwa/
├── public/data/slovar.txt        ← copied from ../dictionary/slovar.txt
├── public/icons/icon-*.png       ← generated PWA icons
├── src/game/                     ← ported game logic (TS)
│   ├── dictionary.ts             ← loads, caches, checks words
│   ├── puzzle.ts                 ← generatePuzzle() same algorithm as Python
│   ├── validation.ts             ← WordValidator matches _validate() rules
│   └── scoring.ts                ← ScoreManager parity with Python class
├── src/ui/                       ← DOM rendering (browser-specific)
├── src/storage/statistics.ts     ← localStorage persistence
├── vite.config.ts                ← Vite + VitePWA plugin config
├── tests/                        ← 51 Vitest unit tests, all passing
└── README.md                     ← this folder's own docs
```

### How to run the PWA locally

```bash
cd pwa
npm install          # install dependencies
npm run copy-dictionary   # copy dictionary into public/data/
npm run dev           # start dev server at localhost:5173
npm test              # run 51 unit tests
npm run build         # production build → dist/
npm run preview       # preview the production build locally
```

### Parity with the Python game

All 51 TypeScript tests load the **same** `slovar.txt` and verify that:

- The same puzzle constraints hold (7 letters, 2-3 vowels, ≥6 valid words, ≥1 pangram)
- Word validation rejects the same inputs and accepts the same outputs as Python's `_validate()`
- Scoring matches exactly: 4-letter = 1 pt, N≥5 letter = N pts, pangram = base + 7
- Found-word tracking, duplicate rejection, and end-of-game summary match Python's `ScoreManager` and `_print_summary()`

---

## 6. Statistics

The PWA stores all game data locally in **localStorage** under the key `slovenian-bocma-games`. The statistics screen (accessible via the 📊 Statistika button) displays aggregated results across all games. Each session stores up to 100 records; older ones are automatically discarded.


### What the Statistics Screen Shows

The statistics page is organized into four sections:

#### 1. Stats Overview (top cards)

Four summary cards shown at the very top of the screen:

| Card | Description |
|---|---|
| **Igrane igre** | Total number of completed games played |
| **Povpr. besed** | Average percentage of words found across all completed games (e.g., "65%" means on average the user found 65% of all possible words) |
| **Povpr. točk** | Average progress percentage relative to max possible score across all completed games |
| **Najdeni pangrami** | Total count of pangrams found across all completed games |

Only **completed** games (where the user pressed "Končaj") are included in these averages.

#### 2. Level Distribution (Porazdelitev ravni)

A horizontal bar chart showing the percentage of completed games that reached each rank level. Every game counts only toward its **highest reached rank** (non-cumulative).

The 10 levels from lowest to highest:

| Level | Threshold (% of max score) |
|---|---|
| Začetnik | 0%+ |
| Dober začetek | 2%+ |
| Napredovanje | 5%+ |
| Dobro | 8%+ |
| Solidno | 15%+ |
| Lepo | 25%+ |
| Super | 40%+ |
| Neverjetno | 50%+ |
| Genialno | 70%+ |
| Čebelar | 100%+ (all words found) |

For example, if the user has completed 20 games and 8 of them reached at least "Lepo" (25%) as their highest rank but not higher, that level would show **40%**.

All 10 levels are always displayed, even those with 0%.

#### 3. Longest Words (Najdaljše besede)

A ranked list of the **top 10 longest words ever found** across all games:

- Sorted by word length (descending), then alphabetically for ties
- A word can appear only once (duplicates are ignored)
- Only words with **7 or more characters** are tracked
- New qualifying words push shorter words out of the list when the list is full
- Top 3 positions show medal emojis: 🥇, 🥈, 🥉
- Each entry displays the word and its character count (e.g., "14 črke")

#### 4. Past Games (Zadnje igre)

A list of the last **20 games** displayed as cards in reverse chronological order (most recent first). Each card shows:

| Element | Description |
|---|---|
| **Date & time** | When the game was played (e.g., "18. dec 14:32") |
| **Letters (Črke)** | The 7 available puzzle letters (e.g., "Črke: a, e, j, m, n, t, v") |
| **Word progress bar** | Percentage of possible words found with a visual fill bar |
| **Words found** | "65% (55/85 besed)" — percentage and raw count |
| **Score** | "210/450 točk" — score achieved vs. max possible |
| **▶ Nadaljuj z igro** | Button to resume the game with all previously found words restored (works for both completed and in-progress games) |

Incomplete (partial) games show a **"Shranjeno"** badge next to their date.

### Data Persistence

- All statistics are stored in **localStorage per-browser** — they do not sync across devices
- The game record format:
  ```json
  {
    "date": "2024-12-18T14:32:00.000Z",
    "puzzleCenter": "m",
    "lettersList": ["a", "e", "j", "m", "n", "t", "v"],
    "foundWords": 64,
    "totalWords": 85,
    "score": 210,
    "maxPossibleScore": 450,
    "pangramsFound": 3,
    "completed": true
  }
  ```
- Incomplete games also include a `foundWordsList` array with each word found so far, enabling the resume feature
- The longest words list is stored separately under key `slovenian-bocma-longest-words`
- Use **"Clear statistics"** in settings to remove all data (including longest words)

---

## 7. Hints

The game screen has two hint buttons in the lower-left panel (below the honeycomb and word input):

| Button | Behaviour |
|---|---|
| **Namig** | Selects a random word from the shortest undiscovered valid words and shows a pattern with only its first letter revealed (e.g. `K___`). After the first hint the label changes to **Dodatni namig**. |
| **Dodatni namig** | Reveals exactly one additional letter of the same target word, chosen from a random still-hidden position. It is disabled once only one underscore remains — the final hidden letter is never revealed. |
| **Zamenjaj namig** | Discards the current target and selects a *different* undiscovered word (same shortest-word rule), then shows a fresh first-level hint. Disabled while no hint is active. |

### Rules implemented in `pwa/src/game/hints.ts` (`HintManager`)

- **Target selection**: only the shortest undiscovered valid words are eligible. A longer word is never selected while shorter undiscovered words remain.
- **No found words as targets**: hints can never target an already-found word.
- **Pattern**: the first letter is always revealed; every additional reveal keeps letters in their correct positions (`K___` → `K_N_` → `KON_`).
- **Found hinted word**: when the user submits the currently hinted word, the hint is cleared immediately, the button label resets to **Namig**, and a new hint can be requested. Finding a *different* word keeps the hint active.
- **Graceful handling**: if no other eligible undiscovered word exists, "Zamenjaj namig" simply shows a feedback message instead of erroring.
- **Hint counter**: `HintManager.hintsUsed` is incremented by exactly 1 on every successful hint action (first hint, each additional hint, each replacement). Failed actions (nothing to replace / all words found) are not counted. The counter is reset to 0 for every new puzzle.

The hint logic is entirely in the game layer (`pwa/src/game/hints.ts`) and is reused by the UI layer only for rendering — the UI never picks words itself.

### How hint usage is stored

Each game record in localStorage gains an optional **`hintsUsed`** field (see the Data Persistence section of the Statistics chapter above). It is persisted together with the rest of the game data:

- Saved after every hint click (via the partial-game save), so it survives page refreshes
- Restored when an unfinished game is resumed (`record.hintsUsed ?? 0`)
- Written into the final record when the game is completed
- Displayed on each history card in the statistics screen ("💡 N namigov")
- **Backward compatible**: records saved by older versions lack the field and are treated as having used 0 hints — existing statistics are never deleted or reset
