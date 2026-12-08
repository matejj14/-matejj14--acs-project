#!/usr/bin/env python3
"""Write the correct ENTRY_RE line to sloleks_extractor.py."""
import re

with open('sloleks_extractor.py', 'rb') as f:
    raw = f.read()

# Find _ENTRY_OPEN pattern line (Windows CRLF endings)
old_line = b"_ENTRY_OPEN = _re_mod.compile(r'<entry\\b[^/>]*>', _re_mod.IGNORECASE)\r"
new_line = b"_ENTRY_OPEN = _re_mod.compile(r'<entry\\b[^>]*/?>', _re_mod.IGNORECASE)\r"

if old_line in raw:
    raw = raw.replace(old_line, new_line)
    
# Verify the pattern works
compiled = re.compile(r'<entry\b[^>]*/?>', re.IGNORECASE)
with zipfile.ZipFile('sloleks.zip', 'r') as z:
    test_str = z.read('Sloleks.3.1/sloleks_3.1_001.xml').decode('utf-8', errors='replace')[:5000]
matches = compiled.findall(test_str)
print(f'Pattern after fix:  {len(matches)} matches in 5K bytes')

with open('sloleks_extractor.py', 'wb') as f:
    f.write(raw)
    
print('Done!')
