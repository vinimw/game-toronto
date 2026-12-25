"""Spec 0123: the Korean handwriting of the memories, with only the letters they use.

    python3 tools/art/build_memory_font.py GamjaFlower-Regular.ttf

The whole font is 12 MB, too much for a phone; without hinting the letters take half the space and keep their shape. Source (OFL): https://github.com/google/fonts/tree/main/ofl/gamjaflower
Needs fonttools and brotli. Run it again whenever Korean text changes in assets/memory-uploads/memory-texts.json; tests/memories.test.js
compares the texts with the list of letters written here.
"""
import json
import os
import subprocess
import sys
from pathlib import Path
from fontTools import subset

ROOT = Path(__file__).resolve().parents[2]
# The owner's folder in the main checkout (git ignores it), as in tools/memory-art.mjs.
MAIN = Path(subprocess.check_output(['git', 'rev-parse', '--path-format=absolute', '--git-common-dir'], cwd=ROOT, text=True).strip()).parent
OWNER = Path(os.environ.get('MEMORY_ART_DIR') or MAIN / 'assets/memory-uploads')
texts = ''.join(json.dumps(memory.get('ko'), ensure_ascii=False) for memory in json.loads((OWNER / 'memory-texts.json').read_text('utf-8')).values())
letters = ''.join(sorted({c for c in texts if '\u3130' <= c <= '\u318f' or '\uac00' <= c <= '\ud7a3'}))
out = ROOT / 'public/assets/memories/fonts/gamja-flower-ko.woff2'
subset.main([sys.argv[1], '--text=' + letters, '--flavor=woff2', '--no-hinting', f'--output-file={out}'])
(ROOT / 'tools/art/memory-font-letters.txt').write_text(letters + '\n', encoding='utf-8')
print(len(letters), 'letters,', out.stat().st_size, 'bytes')
