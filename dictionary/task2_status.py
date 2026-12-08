"""Task 2: STATUS analysis of the extracted dictionary."""
import csv
from collections import defaultdict, Counter

path = "slovar.csv"

with open(path, "r", encoding="utf-8") as f:
    rows = list(csv.DictReader(f))

entries = {r["lemma"]: r for r in rows}
total = len(entries)

# Status -> category counts
status_cat = defaultdict(lambda: Counter())
for lemma, row in entries.items():
    stat = row["status"].upper() if row.get("status") else "UNKNOWN"
    status_cat[stat][row["kategorija"]] += 1

print("=" * 70)
print("TASK 2: STATUS DISTRIBUTION (MANUAL vs AUTOMATIC)")
print("=" * 70)
print("")
print("Total lemmas: {:,d}".format(total))

for stat_key in sorted(status_cat.keys()):
    cats = status_cat[stat_key]
    total_s = sum(cats.values())
    print("")
    print("================== {} ({:,} words) ==================".format(stat_key, total_s))
    for cat in ["noun", "verb", "adjective", "adverb"]:
        cnt = cats.get(cat, 0)
        if cnt > 0:
            pct = cnt / total_s * 100.0 if total_s else 0.0
            print("  {:>13}: {:8,d} ({5.1f}%}".format(cat, cnt, "", "", cat[:7], cat))
        elif sum(cats.values()) > 0:
    # Also show non-zero categories
            
print("")
print("Total status summary:")
for s in sorted(status_cat.keys()):
    ts = sum(status_cat[s].values())
    print("  {:>10}: {:8,d}".format(s, ts))

