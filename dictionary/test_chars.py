#!/usr/bin/env python3
"""Verify valid Slovene characters."""
import sys, unicodedata
sys.stdout.reconfigure(encoding='utf-8')

# Define the character set
chars_list = [
    '\u010C', '\u010D',  # C-caron/c-caron
    '\u0160', '\u0161',  # S-caron/s-caron 
    '\u017E', '\u017F',  # Z-caron/z-caron
    '\u0110', '\u0111',  # D-stroke/d-stroke
]

CHAR_SET = frozenset(chars_list)

print("Valid Slovene extended Latin characters:")
for c in sorted(CHAR_SET, key=ord):
    name = unicodedata.name(c, '<unknown>')
    print(f"   U+{ord(c):04X}  '{c}'  {name}")

# Check if certain chars are Slovene or not
foreign = [
    ('\u0107', 'Ć (Cacute) - Croatian/Serbian'),  
    ('\u00FC', '\xFC (Umlaut u) - German\n'),
    ('\u00DF', '\xDF (eszett) - German sharp s'),
    ('\u03BC', '\u03bc (mu) - Greek'),
]

print("\nForeign characters to reject:")
for c, desc in foreign:
    is_in = c in CHAR_SET
    print(f"   U+{ord(c):04X}  '{c}'  {desc}  -> {'IN SET' if is_in else 'OUT of set'}")

# Test valid Slovenian word example
test_valid = "žveplo"  # sulfur
all_good = all(
    c in CHAR_SET or ('a' <= c.lower() <= 'z') for c in test_valid
)
print(f"\n'{test_valid}' -> valid Slovene: {all_good}")

# Test word with foreign char  
test_foreign = "abdi\u0107ev"  # abdi + ć (wrong!) 
has_wrong = any(
    not ('a' <= c.lower() <= 'z') and c not in CHAR_SET for c in test_foreign
)
print(f"'{test_foreign}' -> has foreign: {has_wrong}")
