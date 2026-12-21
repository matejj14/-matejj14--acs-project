# Slovenska Bocma — Progressive Web App

A responsive Progressive Web App (PWA) version of the Slovenian Spelling Bee game, ported from the original Python terminal implementation.

## 📋 Table of Contents

- [Architecture & Tech Stack](#architecture--tech-stack)
- [Game Rules (preserved from Python)](#game-rules-preserved-from-python)
- [Hint System](#hint-system)
- [Dictionary Loading & Updating](#dictionary-loading--updating)
- [Statistics Storage](#statistics-storage)
- [Offline Support](#offline-support)
- [How to Install Dependencies](#how-to-install-dependencies)
- [How to Start Development Server](#how-to-start-development-server)
- [How to Run Tests](#how-to-run-tests)
- [How to Build the Production App](#how-to-build-the-production-app)
- [How to Preview the Production Build](#how-to-preview-the-production-build)
- [How to Install the PWA on Desktop](#how-to-install-the-pwa-on-desktop)
- [How to Install the PWA on Android](#how-to-install-the-pwa-on-android)
- [Limitations](#limitations)

---

## Architecture & Tech Stack

### Frontend
| Technology | Purpose |
|---|---|
| **TypeScript** | Type-safe game logic and UI |
| **HTML5** | Semantic structure |
| **CSS3** | Responsive styling with CSS custom properties |
| **Vite 7** | Build tool, dev server, HMR |
| **vite-plugin-pwa v2** | PWA manifest, service worker, installability |
| **Workbox** | Runtime & precaching via the PWA plugin |

### Game Architecture (Ported from Python)

```
pwa/src/game/           ← Core game logic (portable, no browser dependencies)
├── dictionary.ts       ← Dictionary loading, storage, character handling
├── puzzle.ts           ← Puzzle generator (same algorithm as Python)
├── validation.ts       ← Word validation rules (same rules as Python)
├── scoring.ts          ← Score tracking, pangram detection, summary
└── hints.ts            ← Hint system (target selection, pattern revealing)
```

The game logic is entirely decoupled from the browser. All classes (`Dictionary`, `ScoreManager`, `WordValidator`) and functions (`generatePuzzle`) can be unit-tested in Node.js without any DOM or network dependencies.

### UI Layer
```
pwa/src/ui/             ← Browser-specific rendering code
├── game-view.ts        ← Game screen DOM structure & renderers
├── statistics-view.ts  ← Game history & stats display
└── notifications.ts    ← Toast notification system
```

### Storage
```
pwa/src/storage/
└── statistics.ts       ← localStorage-based game history persistence
```

### How the Python Logic Was Adapted

| Python Module | TypeScript Equivalent | Changes Made |
|---|---|---|
| `dictionary_loader.py` → `DictionaryLoader.load()` | `Dictionary.loadFromText()` | Added `.trim()` for Windows `\r\n` handling; added case-insensitive `.contains()` via lowercase normalization |
| `puzzle_generator.py` → `PuzzleGenerator.generate()` | `generatePuzzle()` | Ported the frequency-based random sampling algorithm exactly. Replaced Python `random.shuffle` with Fisher-Yates in JS. No rule changes |
| `main.py` → `_validate()` | `WordValidator.validate()` | Exact parity: min-length (≥4), center char mandatory, dictionary lookup, letter set constraint. All error messages translated to Slovenian |
| `scoring.py` → `ScoreManager` | `ScoreManager` (class) | Identical scoring rules: 4-letter = 1pt, N-letter (≥5) = N pts, pangram bonus +7. Added `groupByLength()` and `getPangrams()` summary helpers |

---

## Game Rules (Preserved from Python)

All game mechanics match the Python implementation exactly:

### Puzzle Constraints
- **Exactly 7 unique letters** are selected for each puzzle
- **One center letter** that MUST appear in every valid word
- **2–3 vowels** among the 7 letters
- **At least one pangram** (word using all 7 letters, length ≥ 7) must exist in the dictionary
- Puzzle generation uses frequency-based random sampling (same as Python)

### Word Validation (4 checks, same order as Python)
1. **Minimum length**: ≥ 4 characters
2. **Center letter mandatory**: Must contain the center char
3. **Dictionary lookup**: Must exist in `slovar.txt`
4. **Letter set constraint**: All letters must be from the 7-letter puzzle set

### Scoring Rules (exact parity)
| Word Length | Points |
|---|---|
| 4 characters | 1 point |
| ≥ 5 characters | length of word in points |
| Pangram | base score + **7-point bonus** |

Example: A 9-letter pangram = 9 (base) + 7 (bonus) = **16 points**

### Slovenian Character Support
- All words contain only characters from the valid set: `a,b,c,č,d,e,f,g,h,i,j,k,l,m,n,o,p,r,s,š,t,u,v,z,ž`
- Characters č, š, ž are preserved throughout (no normalization that removes diacritics)
- Unicode NFC form used consistently

---

## Hint System

The game screen has two hint buttons in the lower-left panel (below the honeycomb and word input):

| Button | Behaviour |
|---|---|
| **Namig** | Selects a random word from the shortest undiscovered valid words and shows a pattern with only its first letter revealed (e.g. `K___`). After the first hint the label changes to **Dodatni namig**. |
| **Dodatni namig** | Reveals exactly one additional letter of the same target word, chosen from a random still-hidden position. It is disabled once only one underscore remains — the final hidden letter is never revealed. |
| **Zamenjaj namig** | Discards the current target and selects a *different* undiscovered word (same shortest-word rule), then shows a fresh first-level hint. Disabled while no hint is active. |

### Rules implemented in `src/game/hints.ts` (`HintManager`)

- **Target selection**: only the shortest undiscovered valid words are eligible. A longer word is never selected while shorter undiscovered words remain.
- **No found words as targets**: hints can never target an already-found word.
- **Pattern**: the first letter is always revealed; every additional reveal keeps letters in their correct positions (`K___` → `K_N_` → `KON_`).
- **Found hinted word**: when the user submits the currently hinted word, the hint is cleared immediately, the button label resets to **Namig**, and a new hint can be requested. Finding a *different* word keeps the hint active.
- **Graceful handling**: if no other eligible undiscovered word exists, "Zamenjaj namig" simply shows a feedback message instead of erroring.
- **Hint counter**: `HintManager.hintsUsed` is incremented by exactly 1 on every successful hint action (first hint, each additional hint, each replacement). Failed actions (nothing to replace / all words found) are not counted. The counter is reset to 0 for every new puzzle.

The hint logic is entirely in the game layer (`src/game/hints.ts`) and is reused by the UI layer only for rendering — the UI never picks words itself.

### How hint usage is stored

Each game record in localStorage gains an optional **`hintsUsed`** field (see [Statistics Storage](#statistics-storage)). It is persisted together with the rest of the game data:

- Saved after every hint click (via the partial-game save), so it survives page refreshes
- Restored when an unfinished game is resumed (`record.hintsUsed ?? 0`)
- Written into the final record when the game is completed
- Displayed on each history card in the statistics screen ("💡 N namigov")
- **Backward compatible**: records saved by older versions lack the field and are treated as having used 0 hints — existing statistics are never deleted or reset

---

## Dictionary Loading & Updating

### Source of Truth
The dictionary lives in `../dictionary/slovar.txt` in the project root — the **same file** used by the Python game. We do not maintain a separate copy.

### Copy Script
```bash
# PowerShell
cd pwa
npm run copy-dictionary
# Copies ../dictionary/slovar.txt → public/data/slovar.txt (85,357 words)

# CMD
cd pwa && npm run copy-dictionary

# Any terminal
cd pwa && node scripts/copy-dictionary.js
```

### Loading Strategy at Runtime

The app uses a **three-tier loading strategy**:

1. **IndexedDB** → Primary offline cache (handles large data efficiently)
2. **localStorage** → Fallback for smaller cached subsets
3. **Network fetch** (`./data/slovar.txt`) → Initial load from bundled public file

```
First visit:   network → IndexedDB + localStorage (caching)
Subsequent:    IndexedDB → instant load (< 100ms)
Offline mode:  IndexedDB fallback → app still works fully
```

The dictionary is approximately **~2.5 MB** when loaded into memory, which exceeds Workbox's default precache file size limit. Therefore we **do NOT precache the dictionary in the service worker**. Instead:
- The application shell (HTML, CSS, JS) is precached
- The dictionary loads once from `./data/slovar.txt` and is then stored in IndexedDB
- This avoids Workbox's 1 MB default file size limit for individual files

### How to Update the Dictionary
When `../dictionary/slovar.txt` changes:
```bash
cd pwa && npm run copy-dictionary
# Then rebuild and redeploy
npm run build
```

Users will get the updated dictionary on their next visit (service worker will re-fetch from network). To force a refresh, clear IndexedDB in browser dev tools.

---

## Statistics Storage

Statistics are stored in **localStorage** under the key `slovenian-bocma-games`.

### Data Format
```json
{
  "date": "2024-12-16T10:30:00.000Z",
  "puzzleCenter": "č",
  "lettersList": ["a", "e", "j", "m", "n", "t", "v"],
  "foundWords": 42,
  "totalWords": 85,
  "score": 312,
  "maxPossibleScore": 450,
  "pangramsFound": 3,
  "hintsUsed": 2,
  "completed": true
}
```

For **incomplete games** (saved during active gameplay), the format includes:
```json
{
  "date": "2024-12-16T10:30:00.000Z",
  "puzzleCenter": "č",
  "lettersList": ["a", "e", "j", "m", "n", "t", "v"],
  "foundWords": 15,
  "totalWords": 85,
  "score": 75,
  "maxPossibleScore": 450,
  "pangramsFound": 1,
  "hintsUsed": 1,
  "completed": false,
  "foundWordsList": [
    {"word": "vaja", "points": 1, "isPangram": false},
    {"word": "miljenec", "points": 8, "isPangram": true}
  ]
}
```

### Key Fields
- **`completed`**: `true` when the user pressed "Končaj", `false` for in-progress games that can be resumed
- **`hintsUsed`**: number of hint-button clicks used during this game (optional — missing in legacy records, treated as 0)
- **`lettersList`**: All 7 available letters as a sorted array (replaces the old `lettersCount` field)
- **`foundWordsList`**: Array of already-found words with points — used to resume incomplete games

### Features
- Stores the **last 100 games** (oldest discarded when limit is reached)
- Statistics screen shows: total games played, average progress %, average points, level distribution bar chart
- Incomplete games show a "▶ Nadaljuj z igranjem" button to resume
- Average calculations only consider **completed** games
- `GameStatistics.clear()` removes all stored data

---

## Offline Support

### What Works Offline
| Feature | Offline? | Notes |
|---|---|---|
| Full game play | ✅ | Dictionary cached in IndexedDB |
| Scoring & validation | ✅ | All logic runs locally |
| Statistics view | ⚠️ | Shows last 20 games from localStorage |
| New puzzle generation | ✅ | Uses loaded dictionary |

### What Does NOT Work Offline
- Initial dictionary load (requires network on first visit)
- Service worker update checks
- Any new content updates

### How to Test Offline Mode
1. Build the production app: `npm run build`
2. Preview it: `npm run preview`
3. Open DevTools → Application tab → Service Workers
4. Check "Offline" checkbox or disconnect network
5. Refresh — the game should load fully from cache

---

## How to Install Dependencies

```bash
# PowerShell
cd pwa
npm install

# CMD
cd pwa & npm install

# Any terminal
cd pwa && npm install
```

### Required Versions (compatible with each other)
| Package | Version | Reason |
|---|---|---|
| Node.js | ≥ 20.19.0 | vite-plugin-pwa v2 requires this |
| Vite | 7.x | Compatible with plugin v2 |
| TypeScript | 5.8.x | Strict mode for game logic type safety |
| vitest | 3.x | Native ESM support for tests |

---

## How to Start Development Server

```bash
# PowerShell
cd pwa
npm run dev

# CMD
cd pwa & npm run dev

# Any terminal
cd pwa && npm run dev
```

Opens at `http://localhost:5173` with hot module replacement (HMR). The service worker is enabled in dev mode for debugging.

---

## How to Run Tests

```bash
# PowerShell
cd pwa
npm test

# CMD
cd pwa & npm test

# Any terminal
cd pwa && npm run test
```

### Test Coverage
| File | Tests | What It Validates |
|---|---|---|
| `tests/dictionary.test.ts` | 13 | Dictionary loading, Slovenian characters, case normalization, localStorage |
| `tests/validation.test.ts` | 10 | All validation rules vs Python parity: length, center char, dictionary, scoring |
| `tests/scoring.test.ts` | 12 | Scoring rules (4-letter=1pt, N-letter=N pts, pangram+7), duplicates, max score |
| `tests/puzzle.test.ts` | 10 | Puzzle constraints: 7 letters, center char, vowels, pangrams, valid chars |
| `tests/found-words.test.ts` | 6 | Found-word tracking, end-of-game summary, parity with Python `_print_summary` |
| `tests/game-resume.test.ts` | 27 | Level display, partial game save/resume, statistics calculations, pangram detection |
| `tests/hints.test.ts` | 26 | Hint target selection (shortest undiscovered words), pattern revealing, replacement, hint clearing, counter increments, hintsUsed persistence & backward compatibility |

**Total: 130 tests — all passing.**

Parity is ensured by loading the **same** `slovar.txt` file and generating puzzles from it, then verifying that validation results match exactly.

---

## How to Build the Production App

```bash
# PowerShell
cd pwa
npm run build

# CMD
cd pwa & npm run build

# Any terminal
cd pwa && npm run build
```

Output goes to `pwa/dist/` with:
- Optimized JS/CSS (g-zipped ~7 kB / ~2.5 kB)
- Service worker (`sw.js`) via Workbox
- Web App Manifest (`manifest.webmanifest`)
- Icons in `dist/icons/`
- Dictionary at `dist/data/slovar.txt`

---

## How to Preview the Production Build

```bash
# PowerShell
cd pwa
npm run preview

# CMD
cd pwa & npm run preview

# Any terminal
cd pwa && npm run preview
```

Serves from `dist/` on `http://localhost:4173`. Use this to test the service worker and PWA behavior before deployment.

---

## How to Install the PWA on Desktop (Windows / macOS)

### Chrome / Edge
1. Open the app in Chrome or Edge
2. Click the install icon (📲) in the address bar, OR
3. Go to **Menu → Apps → Install Slovenska Bocma**
4. The app appears in your Start menu / Applications folder as a standalone window

### Firefox
1. Open the app (Firefox has partial PWA support)
2. Click "Install this web app" when prompted, or
3. Use **Menu → More → Install...** if available

---

## How to Install the PWA on Android

1. Open Chrome on Android
2. Navigate to the app URL
3. Tap the **⋮ (menu)** button
4. Select **"Add to Home screen"** or **"Install app"**
5. Confirm — the app appears on your home screen as a standalone app

### iOS / Safari
iOS supports PWA installs via:
1. Open the app in Safari
2. Tap the **Share** button (⬆)
3. Scroll down and tap **"Add to Home Screen"**
4. Name it "Bocma" or "Slovenska Bocma"
5. Tap **Add**

---

## Limitations & Notes

### Browser Support
| Feature | Chrome 100+ | Edge 100+ | Firefox 100+ | Safari 14+ |
|---|---|---|---|---|
| PWA install | ✅ | ✅ | ⚠️ Partial | ✅ |
| Service Worker | ✅ | ✅ | ✅ | ✅ |
| IndexedDB (large data) | ✅ | ✅ | ✅ | ✅ |
| Web App Manifest | ✅ | ✅ | ⚠️ Limited | ✅ |
| Full offline play | ✅ | ✅ | ⚠️ Partial | ✅ |

### Local Statistics Limitation
Statistics are stored in **localStorage per-browser**. They do NOT sync across devices or browsers. Clearing browser data removes all history.

### First-Load Performance
The dictionary (~2.5 MB) takes **~1–3 seconds** to load on a typical broadband connection. Subsequent loads from IndexedDB take < 100ms.

### Service Worker HTTPS Requirement
The service worker requires **HTTPS** (or localhost for development). On production, deploy via a secure host (e.g., Vercel, Netlify, GitHub Pages with SSL).

### Dictionary Size vs Workbox Limit
The dictionary exceeds Workbox's default 1 MB per-file precache limit. We deliberately load it at runtime and store in IndexedDB instead to avoid this constraint.

---

## Project Structure Overview

```
pwa/
├── public/                          # Static assets (copied to dist/)
│   ├── icons/                       # PWA app icons (192x192, 512x512)
│   │   ├── icon-192x192.png
│   │   └── icon-512x512.png
│   ├── data/                        # Dictionary (copy of ../dictionary/slovar.txt)
│   │   └── slovar.txt               # 85,357 Slovenian words
│   └── site.webmanifest             # Web App manifest (auto-linked by plugin)
├── scripts/                         # Build utilities
│   ├── copy-dictionary.js           # Copy from ../dictionary/slovar.txt
│   └── generate-icons.js            # Generate PWA icons from SVG
├── src/
│   ├── game/                      # Game logic (portable, no browser deps)
│   │   ├── types.ts               # Shared TypeScript interfaces
│   │   ├── dictionary.ts          # Dictionary loading & storage
│   │   ├── puzzle.ts              # Puzzle generator (frequency-based sampling)
│   │   ├── validation.ts          # Word validation (parity with Python _validate)
│   │   ├── scoring.ts             # Score tracking, pangrams, summaries
│   │   └── hints.ts               # Hint system (target selection, patterns)
│   ├── storage/                   # Browser persistence
│   │   └── statistics.ts          # Game history in localStorage
│   ├── ui/                        # DOM rendering (browser-specific)
│   │   ├── game-view.ts           # Game screen: honeycomb, keyboard, found words
│   │   ├── statistics-view.ts     # Stats page with history
│   │   └── notifications.ts       # Toast message system
│   ├── styles/
│   │   └── main.css               # All styles (honeycomb layout, responsive)
│   └── main.ts                    # App entry: init, keyboard, routing
├── tests/                         # Vitest unit tests (130 passing)
│   ├── dictionary.test.ts         # Dictionary loading & Slovenian chars
│   ├── validation.test.ts         # Word validation parity with Python
│   ├── scoring.test.ts            # Scoring rules parity with Python
│   ├── puzzle.test.ts             # Puzzle generation constraints
│   ├── found-words.test.ts        # Found-word tracking parity
│   ├── hints.test.ts              # Hint system logic & persistence
│   └── game-resume.test.ts        # Resume, statistics, level distribution
├── index.html                     # Single-page app entry point
├── package.json                   # Dependencies & scripts
├── tsconfig.json                  # TypeScript configuration
├── vite.config.ts                 # Vite + PWA plugin config
├── vitest.config.ts               # Vitest test runner config
└── README.md                      # This file
```

---

*Built as a Progressive Web App version of the Slovenian Spelling Bee game. All game rules and scoring match the original Python implementation exactly.*
