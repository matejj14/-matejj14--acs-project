"""Audit the Spelling Bee dictionary extracted from Sloleks."""

import csv
from collections import Counter, defaultdict


def load_entries():
    with open("slovar.csv", "r", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    return {r["lemma"]: r for r in rows}


# ---- Task 2: STATUS ----

statuses = defaultdict(lambda: Counter())
for i, lemma, row in enumerate(entries.items()):
    stat_upper = row["status"].upper() if row.get("status") else "UNKNOWN"
    statuses[stat_upper][row["kategorija"]] += 1
    
    # Print summary for each status
    print(f"\nStatus {s}: {sum(cats.values())} beseda")  
    for cat, cnt in sorted(cats.items()):
        pct = cnt / sum(cats values) * 100 if cats else 0
        print(f"    {cat:>13}={cnt}")

