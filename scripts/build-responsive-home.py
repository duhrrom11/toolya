#!/usr/bin/env python3
"""Build smaller responsive public WebPs without weakening the visual or alpha gates."""
import base64
import hashlib
import io
import json
import math
import pathlib
import sys
from PIL import Image, ImageChops, ImageStat

root = pathlib.Path(sys.argv[1]).resolve()
assert root != pathlib.Path.cwd() and (root / '.toolya-perf-candidate').is_file()
results = []

def psnr(a, b):
    scores = []
    for bg in [(255, 255, 255, 255), (32, 35, 45, 255)]:
        aa = Image.alpha_composite(Image.new('RGBA', a.size, bg), a).convert('RGB')
        bb = Image.alpha_composite(Image.new('RGBA', b.size, bg), b).convert('RGB')
        mse = sum(x*x for x in ImageStat.Stat(ImageChops.difference(aa, bb)).rms) / 3
        scores.append(99 if mse == 0 else 10 * math.log10(255**2 / mse))
    return min(scores)

for name, source, widths in [
    ('hero', 'assets/toolya/home/hero-adventure-20261130.webp', [360, 480, 720, 957]),
    ('inside', 'assets/toolya/inside/romi-toolya-toolina.webp', [320, 480, 640, 960]),
]:
    raw = (root / source).read_bytes()
    with Image.open(io.BytesIO(raw)) as im:
        original = im.convert('RGBA')
    widths = sorted(set(w for w in widths if w < original.width))
    for width in widths:
        height = round(original.height * width / original.width)
        resized = original.resize((width, height), Image.Resampling.LANCZOS)
        candidates = []
        # WebP's lossy chroma subsampling can cap PSNR even at high quality.
        # Try lossless as well, but never promote a derivative that is larger.
        def evaluate(image, mode, quality, lossless):
            buf = io.BytesIO()
            image.save(buf, 'WEBP', quality=100 if lossless else quality,
                       method=6, exact=True, lossless=lossless)
            data = buf.getvalue()
            with Image.open(io.BytesIO(data)) as opened:
                check = opened.convert('RGBA')
            assert check.size == resized.size
            alpha_exact = ImageChops.difference(resized.getchannel('A'), check.getchannel('A')).getbbox() is None
            score = psnr(resized, check)
            print('RESPONSIVE_TRIAL', name, width, mode, quality, len(data), round(score, 4), alpha_exact)
            if score >= 35 and alpha_exact and len(data) < len(raw):
                candidates.append((len(data), data, score, mode, quality))

        for mode, quality in [('lossy', q) for q in (78, 82, 86, 90, 94, 97, 100)] + [('lossless', 100)]:
            evaluate(resized, mode, quality, mode == 'lossless')
        # Avoid chroma subsampling by reducing only RGB precision before lossless
        # encoding. Measure against the unchanged resized reference, not the
        # quantized intermediate; alpha is copied exactly.
        if not candidates:
            rgb = resized.convert('RGB')
            alpha = resized.getchannel('A')
            for step in (4, 6, 8, 10, 12, 14):
                lut = [min(255, ((i + step // 2) // step) * step) for i in range(256)]
                variant = rgb.point(lut * 3).convert('RGBA')
                variant.putalpha(alpha)
                evaluate(variant, 'rgb-rounding-lossless', step, True)
            for colors in (256, 192, 128, 96, 64):
                variant = rgb.quantize(colors=colors, method=Image.Quantize.MEDIANCUT,
                                       dither=Image.Dither.NONE).convert('RGBA')
                variant.putalpha(alpha)
                evaluate(variant, 'palette-lossless', colors, True)
        if not candidates:
            print('RESPONSIVE_SKIP', name, width, 'no smaller candidate passed the quality and alpha gates')
            continue
        _, data, score, mode, quality = min(candidates, key=lambda x: x[0])
        digest = hashlib.sha256(data).hexdigest()
        dest = f'assets/toolya/optimized/home-{name}-{width}.{digest}.webp'
        target = root / dest
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        assert hashlib.sha256(target.read_bytes()).hexdigest() == digest
        results.append(dict(name=name, source=source, sourceSHA256=hashlib.sha256(raw).hexdigest(),
                            sourceBytes=len(raw), sourceWidth=original.width, sourceHeight=original.height,
                            path=dest, width=width, height=height, bytes=len(data), sha256=digest,
                            psnr=round(score, 4), alphaExact=True, mode=mode, quality=quality))
    assert (root / source).read_bytes() == raw
    assert any(item['name'] == name for item in results), (name, 'no smaller responsive variant passed quality gates')

print('RESPONSIVE_MANIFEST ' + json.dumps(results, separators=(',', ':')))
for item in results:
    data = base64.b64encode((root / item['path']).read_bytes()).decode('ascii')
    for i in range(0, len(data), 4096):
        print('RESPONSIVE_BLOB', item['sha256'], i // 4096, data[i:i+4096])
