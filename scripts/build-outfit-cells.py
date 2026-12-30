#!/usr/bin/env python3
"""Schneidet das unveränderte Outfit-Sammelbild in 32 einzelne Figuren (222 x 222 px).

Das Original assets/toolya/outfits.webp bleibt unangetastet. Reihenfolge: Rolle * 2 + Charakter
(0 = Toolya/türkis, 1 = Toolina/lila), wie in shared/toolya/platform.mjs.
"""
import hashlib, json, pathlib
from PIL import Image
root = pathlib.Path(__file__).resolve().parent.parent
source = root / 'assets/toolya/outfits.webp'
out = root / 'assets/toolya/outfits'
out.mkdir(exist_ok=True)
atlas = Image.open(source).convert('RGBA')
assert atlas.size == (1774, 887)
w, h = atlas.width / 8, atlas.height / 4
cells = []
for i in range(32):
    x, y = i % 8, i // 8
    cell = atlas.transform((222, 222), Image.Transform.EXTENT, (x * w, y * h, (x + 1) * w, (y + 1) * h), Image.Resampling.BICUBIC)
    path = out / f'{i:02d}.webp'
    cell.save(path, 'WEBP', quality=88, alpha_quality=100, method=6)
    cells.append({'index': i, 'role': i // 2, 'character': 'purple' if i % 2 else 'turquoise', 'bytes': path.stat().st_size, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()})
(out / 'manifest.json').write_text(json.dumps({'source': 'assets/toolya/outfits.webp', 'sourceSHA256': hashlib.sha256(source.read_bytes()).hexdigest(), 'size': 222, 'cells': cells}, indent=1) + '\n')
print(sum(c['bytes'] for c in cells), max(c['bytes'] for c in cells))
