"""Draws the cover of every surah: the sky and hills of the app icon, the eight-pointed star, and the name in the
surah typeface that ships with the app. The covers show on the lock screen while a surah is heard.
Run from the root of the project: python scripts/art/covers.py  (needs Pillow, fonttools and brotli)
"""
import io
import math
import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SIZE = 800
S = SIZE * 2  # drawn at twice the size, then reduced
OUT = Path('static/art')
STOPS = [(0, '0b1440'), (0.38, '252c72'), (0.62, '4a4796'), (0.78, 'b86f86'), (0.9, 'f0a07a')]


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def background():
    im = Image.new('RGB', (S, S))
    d = ImageDraw.Draw(im)
    for y in range(S):
        v = y / S
        a, b = STOPS[0], STOPS[-1]
        for p, q in zip(STOPS, STOPS[1:]):
            if p[0] <= v <= q[0]:
                a, b = p, q
                break
        else:
            a = b
        k = 0 if a is b else (v - a[0]) / (b[0] - a[0])
        d.line([(0, y), (S, y)], fill=tuple(round(m + (n - m) * k) for m, n in zip(rgb(a[1]), rgb(b[1]))))
    # The light around the star.
    glow = Image.new('L', (S, S))
    ImageDraw.Draw(glow).ellipse([S * 0.14, S * 0.08, S * 0.86, S * 0.8], fill=95)
    im.paste(Image.new('RGB', (S, S), rgb('ffe2b0')), mask=glow.filter(ImageFilter.GaussianBlur(S * 0.09)))
    d = ImageDraw.Draw(im)
    for base, rise, shift, colour in ((0.87, 0.028, 0.5, '2b1c3c'), (0.93, 0.02, 2.4, '140d22')):
        hill = [(x, S * (base - rise * math.sin(x / S * 3.6 + shift))) for x in range(0, S + 1, 8)]
        d.polygon([*hill, (S, S), (0, S)], fill=rgb(colour))
    # Eight points: a square and the same square turned.
    c, r = (S / 2, S * 0.44), S * 0.375
    points = []
    for i in range(16):
        a = math.pi / 8 * i
        k = r if i % 2 == 0 else r * math.cos(math.pi / 4) / math.cos(math.pi / 8)
        points.append((c[0] + k * math.sin(a), c[1] - k * math.cos(a)))
    d.polygon(points, fill=rgb('fff6e4'))
    inner = [(c[0] + (x - c[0]) * 0.93, c[1] + (y - c[1]) * 0.93) for x, y in points]
    d.line([*inner, inner[0], inner[1]], fill=rgb('d9b77c'), width=round(S * 0.0045), joint='curve')
    return im, c


def main():
    font = TTFont('static/fonts/surah-names.woff2')
    font.flavor = None
    raw = io.BytesIO()
    font.save(raw)
    OUT.mkdir(exist_ok=True)
    base, c = background()
    only = [int(a) for a in sys.argv[1:]] or range(1, 115)
    for n in only:
        glyph = chr(int(f'E{n:03}', 16))
        im = base.copy()
        # Measured by its ink, so that the name sits in the middle whatever its margins are in the font.
        raw.seek(0)
        ink = Image.new('L', (2400, 1400))
        ImageDraw.Draw(ink).text((700, 400), glyph, font=ImageFont.truetype(raw, 600), fill=255)
        ink = ink.crop(ink.getbbox())
        k = min(S * 0.5 / ink.width, S * 0.23 / ink.height)
        ink = ink.resize((round(ink.width * k), round(ink.height * k)), Image.LANCZOS)
        im.paste(Image.new('RGB', ink.size, rgb('232a6b')), (round(c[0] - ink.width / 2), round(c[1] - ink.height / 2)), ink)
        im.resize((SIZE, SIZE), Image.LANCZOS).save(OUT / f'{n:03}.jpg', quality=84, optimize=True, progressive=True)


main()
