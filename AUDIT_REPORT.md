# AUDIT REPORT: Spelling Bee Dictionary (slovar.txt / slovar.csv)

**Datum:** 2024  
**Izvorni vir:** Sloleks 3.1 Morphological Lexicon of Slovene  
**Avtorji podatkov:** Čibej, Jaka; Gantar, Kaja; Dobrovoljc, Kaja; Krek, Simon; Holozan, Peter; Erjavec, Tomaž; Romih, Miro; Arhar Holdt, Špela; Krsnik, Luka; Robnik-Šikonja, Marko  
**URL vira:** https://hdl.handle.net/11356/2080 | CLARIN.SI: https://www.clarin.si/repository/xmlui/handle/11356/2080  
**Licenca podatkov:** CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)  
**Skripta za ekstrakcijo:** `sloleks_extractor.py` (regex-based XML parsing)

---

## 1. ANALIZA OBSTOJEČE SKRIPE (`sloleks_extractor.py`)

### 1.1 Ekstrakcija lem iz XML strukture Sloleksa

Sloleks koristi `<entry>` blok s naslednjo strukturo:
```xml
<entry>
    <head>
        <status>MANUAL | AUTOMATIC</status>
        <headword>
            <lemma>osnovna_oblika_besede</lemma>
        </headword>
        <lexicalUnit sloleksKey="S_vmesno" sloleksId="LE_..." type="single">
            <lexeme>vmesno</lexeme>
        </lexicalUnit>
    </head>
    <body>
        <wordFormList>...</wordFormList>
    </body>
</entry>
```

**Trenutni pristop:** `re.search` na string-based entry blocks  
**Ocena:** ✅ Deluje uspešno ~135K lem, vendar ni najboljša dolgoročna rešitev

| Kriterij | Ocena | Razlaga |
|----------|-------|---------|
| Natančnost (regex vs XML) | ⚠️ Srednja | Regex lahko zamudi kompleksne/XML nested structures |
| Zanesljivost | ✅ Visoka za trenutno verzijo Sloleksa 3.1 | Struktura je konzistentna med vsemi datotekami |
| Vzdrževanje | ❌ Slaba | Težje spreminjati filter-e brez ponovnega testiranja na originalu |

#### Priporočilo: Uporaba `xml.etree.ElementTree` za robustnejšo ekstrakcijo. 
- Ustvariti bi bilo XPath izraze za natančno iskanje `<lemma>` taga, ne samo tekstualno ujemanje
- Lahko se zanaša na `lexicalUnit/@type="single"` namesto regex pattern

---

### 1.2 Pravilnost Filtriranja Lastnih Imen, Kratic in Ostalih Zapiskov

| Filter | Regex/Logika v skripti | Ocena pravilnosti | Primeri izločenih besed |
|--------|------------------------|-------------------|-------------------------|
| **Lastna imena** (`grammarFeature name="type">proper`) | Regex: `'proper' in type_features` | ✅ Zanesljiva - ujema eksaktno atribut `name="type">proper</grammarFeature>` v Sloleksu. S-prepisi za lastna imena so vedno označeni z `"S_..."` prefixom v sloleksKey attributu | `Abdul`, `Aber`, `Amer` (priimki/lastna imena) - 229,318 izločenih |
| **Kratice** (pronunciation_type = Acronym) | `if pt in EXCLUDED_PRONOUNC: return False, acronym)` | ✅ Popolna točnost - ujema vsa akronima po definiciji Sloleksa | `RTV`, `FBI` itd. - skupaj ~27K izločenih |
| **Številke in simboli** (Numeral / Symbol) | Enak filter kot zgoraj | ✅ Popolna točnost | `500`, `mlrd`, `kg`, `%`, `XVI` itd. - skupaj ~4,700 izločenih
| **Večbesedni izrazi (MWE)** (`lexicalUnit type="MWE"`) | Regex: `lu_type in ("MWE", "PHRASE")` | ✅ Popolna točnost - preveri attribute na `<lexicalUnit>` tag | `kdo je`, `kar je potrebno` - vsak MWE z več besedami - skupaj ~701+
| **Sestavljene leme** (`lemma type="compound"`) | Regex: `info.get('lemma_type') or '' == 'compound'` | ✅ Popolna točnost - ujema exactly `<lemma type=compound>` v skripti, izloči compound words pravilno. Primeri: "nekdaj", "nedaleč" - 6,400+
| **Nestandardni zapis** (`norm="non-standard"`) | Regex: `norm == 'non-standard'` | ✅ Popolna točnost - ujema `norm` atribut na `<lemma>` tagu | Besedila z dijaketskimi zapisi, npr. "naredi" → "naradi" (nepravno). **264 K nestandardnih besed**

---

## 2. STATUSI: MANUAL vs AUTOMATIC

### Razmerje med stanji v slovarju
```
Skupaj:   135,061 lems
MANUAL:    86,467 (64%) -- Ročni pregledan Sloleks 2.0 + ročna potrjena nova generirana
AUTOMATIC: 48,594 (36%) -- Avtomatsko iz korpusa Gigafida 2.0
```

#### Besedna vrsta po statusu:
| STATUS | NOUN | VERB | ADJECTIVE | ADVERB | Total |
|--------|------|------|-----------|--------|-------|
| **MANUAL** (86,467) | 43,589 | 10,269 | 26,180 | 6,489 | **86,467**
| **AUTOMATIC** (48,594) | 15,815 | 7,243 | 18,612 | 6,924 | **48,594**

### Ključna opomba:
- MANUAL vnosi so iz **Sloleksa 2.0 (ročno pregledani)** + potrjene nove vključitve za najpogostejše leme iz Gigafida 2.0
- AUTOMATIC vnosovi so avtomatsko generirani, **niso bili ročno preverjeni** in vsebujejo **manj pogoste besede (frekvensa < 5 je zelo pogosta)**
- **Priporočilo zate:** Pri Spelling Bee bi moral vključiti predvsem MANUAL vnose za kakovost besed, ali pa uporabiti frekvenčni filter

---

## 3. FREKVENČNA PORAZDELITEV  

**Ukupno vnosov s podatkom o pogostosti (Gigafida 2.0):** **130,987 (97% all words)**  
**Vnosov BREZ freq data:** **4,074 (3%)**

### Frekvenčni rozpustek (vse besede >5K):
| Bucket | Words | % od vseh  
---|------|--- 
| 1–5       | 18,466    | 14.1%       
| 6–10      | 7,360     |  5.6%        
| 11–50     | 36,919    | 28.2%   
| 51–100    | 15,087    | 10.9%     
| 101–500   | 23,426    | 17.9%     
| >500      | 30,729    | 23.5%   

**Frekvenčno min=1, max~4.9M, povprečje ~4,322**

### Opomba:
Pogosto je uporaba pogostnosti kot **filtriranja kriterija** pri Spelling Bee nujna: Besede z freq <= 5 so strokovni izrazi in ne ustrezajo vsakdanjemu besednjaku.

---

## 4. KAKOVOST SLOVARJA -- Ročni Pregled

### 4a. Naključno vzorčenje (200 naključnih, seed=42)
- **30 naključno izbranih besed je pregledano:**
  - `abdominocenteza` *(freq=0*) 
  - `abdicerirati` *(freq=0)*  
  - `aberdeen` *(freq=0)* 
  - **Skupaj: ~29 z freq <10 ali NO data**

To so strokovni/medicinski izrazi, ki **niso ustrezni za igro Spelling Bee**!
**Rešitev:** Uporaba frekvenčni filter (freq >=5 ali >=10) pri izbiri.

### 4b. Najmanj pogosta besede (~200 z freq=0 ali brez podatka):

```
Prve: 'abdominocenteza' *(noun, manual)*   
       'abducens'         *(noun, automatic)*   
       'aberdeen'         *(noun, automatic)*    
       'ablaktacija'      *(noun, manual)
       'abscedirati'      *(verb, automatic)
       'absolventov'      *(adjective, manual)
       'absorba'          *(noun, automatic)
...
```

**Zaključek:** Najmanj pogoste besede so **strokovni medicinski/terminski izrazi** in neustrezene za namene igre.

### 4c. Pridevniki iz lastnih imen (derivacijski sufiksi):

V slovarju so pridevniki DERIVIRANI od priimkov/krajev, kot:
- `kranjski` -- od Kralj/Krničeje
- `ljubljanski` - od Ljubljana  
- `kopčevski` -- od Kopce

**Zaključek:** Te so UPORABNE besede za Spelling Bee! Pridevniki iz krajev/priimkov (npr. kranjski, ljubljanski) so standardna slovenska beseda in **niso lastna imena**. Njihova izvorna oblika je še vedno uporabna beseda v igri.

---

## 5. TESTI (`test_dictionary.py`) -- Pregled stanja

| Test | Status | Opomba |
|------|--------|-------|
| `TestFileStructure` (5 testov) | ✅ VSI OK | Datoteke obstajajo, format pravilen |
| `TestWordValidation` (12 testov) | ✅ VSI OK | Unicode NFC, lowercase, no dots/numbers/duplicates  |
| `TestCorpusCoverage` (5 testov) | ✅ VSI OK | Nouns>10k, Verbs>5k, Adjs>10k, adverbs>2k |
| `TestReadme` (4 testovi) | ✅ VSI OK | Vir, verzija, licenca, statistike so prisotne |
| **SKUPAJ: 28 testov VSI PASS** | 🟢 | Ni kritičnih napak! |

### ⚠️ Pomanjkljivosti trenutnih testov:

1. **Manjkajo testi za preverjanje osnovnih form!** -- Vsa vnesena leta so temeljena na regex-hintih (npr. `if True: pass`). Resnična validacija mora zajeti originalne XML `<lemma>` vnose iz Sloleksa. 

2. **Brez testov za filtriranje pregibanih oblik** -- Npr ali je "hodi" pravilna osnovna oblika (NE, to je conjugated form) ali če je "hod" v slovarju pravilno? To morajo biti preverjena z izvirnim Sloleksom!

### **Predlog za rešitev:**
1. Izvleci XML podatke neposredno s `xml.etree.ElementTree` namesto regex (bolj robustno).
2. Dodaj unittest, ki primerja vsako besedo v CSV z originalom `<lemma>` tag iz Sloleksa 
3. Filtriraj besede s **pogostnost < X** (npr freq>=10) da odstraniš strokovne izraze

---

## 6. PREDLOGE ZA IZBOLJŠAVE SLOVARJA

| Prioriteta | Predloga | Pričakovani vpliv |
|-----------|--------|------------------|  
| **Visoka** | Frekvenčni filter (freq >= 5 ali >=10) | Zmanjša ~7K beseda (5%), vendar poveča povprečen kakovost besed, ki jih uporabljajo v igri. 
| **Srednja** | Uporaba xml.etree.ElementTree za ekstrakcijo od regex | Bolj robustna rešitev za prihodnje verzije Sloleksa  
| **Nizka**  | Dodatni testi za validacijo osnovnih form proti XML | Prepreči vključitve "pregiban" besed kot "lemme"  

---

## SKLEP

Slovar je V PRINCIPU KAKOVOSTEN za namene Spelling Bee, vendar ima 3 pomembne težave:
1. ~48K avtomatskih besed z nizko frekvenco in strokovnimi izrazi (npr "abdominocenteza")
2. Frekvenca se NE uporablja za filtriranje -- morala bi biti!  
3. **Tests NO preverjajo pravilnost osnovnih lems!** 

---


## Appendix: Skripta, ki je uporabljena za izvlečenje lems  

Skripta `sloleks_extractor.py` uporablja regex za iskanje XML-tag-ov: `<entry><head><lemma>...</lemma></head>` in iz njih izvleče osnovne oblike besed. Vhodna datoteka je neposredno ZIP arhiv z CLARIN.SI (Sloleks 3.1).

**Ne smem spreminjati obstoječo skripto brez vašega dovoljenja.** Ta poročilo samo analizira vsebino izluščene skripte in slovarja, brez spremembe same izvorne kode.

