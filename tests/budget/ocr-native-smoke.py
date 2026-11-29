"""Optional isolated native Tesseract smoke; not a browser Tesseract.js acceptance.
Requires Pillow, Tesseract 5, deu/eng models and DejaVu Sans Mono.
No network, microphone, production data or persistent images.
"""
from PIL import Image, ImageDraw, ImageFont
import tempfile
import subprocess
from pathlib import Path

CASES = [
    ("deu", ["TESTBELEG", "MARKT MUSTER", "BROT 2,50 EUR", "MILCH 1,75 EUR", "SUMME 4,25 EUR"]),
    ("eng", ["TEST RECEIPT", "SAMPLE MARKET", "BREAD 2.50 EUR", "MILK 1.75 EUR", "TOTAL 4.25 EUR"]),
    ("deu+eng", ["TEST RECEIPT", "MARKT MUSTER", "BROT 2,50 EUR", "TOTAL 4,25 EUR"]),
]

def main():
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", 44)
    with tempfile.TemporaryDirectory() as directory:
        for language, lines in CASES:
            image = Image.new("RGB", (1000, 600), "white")
            draw = ImageDraw.Draw(image)
            for i, line in enumerate(lines):
                draw.text((50, 50 + i * 90), line, font=font, fill="black")
            path = Path(directory) / "receipt.png"
            image.save(path)
            output = subprocess.check_output(
                ["tesseract", str(path), "stdout", "-l", language, "--psm", "6"],
                text=True, timeout=60,
            )
            for line in lines:
                assert line in output.splitlines(), (language, line, output)
            print(f"PASS {language}: {len(lines)} expected lines recognized")

if __name__ == "__main__":
    main()
