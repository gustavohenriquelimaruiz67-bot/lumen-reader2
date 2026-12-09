#!/usr/bin/env python3
"""Generate the app icon, adaptive-icon foreground and splash glyph (original artwork).

Needs Pillow:  python3 scripts/make-icons.py
Output:        assets/images/{icon,adaptive-icon,splash-icon}.png
"""
import math
import pathlib
from PIL import Image, ImageChops, ImageDraw, ImageFilter

OUT = pathlib.Path(__file__).resolve().parent.parent / 'assets' / 'images'
OUT.mkdir(parents=True, exist_ok=True)
S = 2048  # work at 2x, then downsample


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def background(size):
    top, bottom = (11, 16, 32), (30, 42, 96)
    img = Image.new('RGB', (size, size))
    px = img.load()
    for y in range(size):
        c = lerp(top, bottom, y / (size - 1))
        for x in range(size):
            px[x, y] = c
    glow = Image.new('RGB', (size, size), (0, 0, 0))
    d = ImageDraw.Draw(glow)
    cx, cy, r = size * 0.5, size * 0.42, size * 0.42
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(60, 110, 255))
    glow = glow.filter(ImageFilter.GaussianBlur(size * 0.14))
    return ImageChops.add(img, glow.point(lambda v: int(v * 0.55)))


def page(points, size, fill_alpha=70):
    """A translucent glass page with a luminous border."""
    layer = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.polygon(points, fill=(255, 255, 255, fill_alpha))
    d.line(points + [points[0]], fill=(255, 255, 255, 190), width=int(size * 0.007), joint='curve')
    return layer


def star(size, cx, cy, arm, thick):
    layer = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    pts = []
    for i in range(8):
        a = math.pi / 4 * i - math.pi / 2
        rad = arm if i % 2 == 0 else thick
        pts.append((cx + math.cos(a) * rad, cy + math.sin(a) * rad))
    d.polygon(pts, fill=(255, 255, 255, 255))
    halo = layer.filter(ImageFilter.GaussianBlur(size * 0.03))
    return Image.alpha_composite(halo, layer)


def glyph(size, bright=False):
    """Open book made of two glass pages, with a spark of light above the spine."""
    g = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    w = size
    cx = w * 0.5
    top, bot = w * 0.40, w * 0.74
    spine_top, spine_bot = w * 0.45, w * 0.78
    left = [(cx - w * 0.015, spine_top), (cx - w * 0.30, top), (cx - w * 0.30, bot - w * 0.04), (cx - w * 0.015, spine_bot)]
    right = [(cx + w * 0.015, spine_top), (cx + w * 0.30, top), (cx + w * 0.30, bot - w * 0.04), (cx + w * 0.015, spine_bot)]
    shadow = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).polygon([(x, y + w * 0.02) for x, y in left + right], fill=(0, 0, 0, 0 if bright else 90))
    g = Image.alpha_composite(g, shadow.filter(ImageFilter.GaussianBlur(w * 0.02)))
    g = Image.alpha_composite(g, page(left, size, 150 if bright else 70))
    g = Image.alpha_composite(g, page(right, size, 175 if bright else 90))
    # text lines on the pages
    d = ImageDraw.Draw(g)
    for i in range(3):
        y = w * (0.50 + i * 0.065)
        d.line([(cx - w * 0.25, y - i * w * 0.004), (cx - w * 0.07, y + w * 0.012)], fill=(255, 255, 255, 120 if not bright else 215), width=int(w * 0.008))
        d.line([(cx + w * 0.07, y + w * 0.012), (cx + w * 0.25, y - i * w * 0.004)], fill=(255, 255, 255, 120 if not bright else 215), width=int(w * 0.008))
    g = Image.alpha_composite(g, star(size, cx, w * 0.28, w * 0.13, w * 0.022))
    return g


def finish(img, name, size=1024):
    img.resize((size, size), Image.LANCZOS).save(OUT / name, optimize=True)
    print('wrote', OUT / name)


def main():
    g = glyph(S)
    icon = background(S).convert('RGBA')
    icon = Image.alpha_composite(icon, g)
    finish(icon.convert('RGB'), 'icon.png')

    # Adaptive foreground: keep everything inside the central 66% safe zone.
    gb = glyph(S, bright=True)
    safe = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    scaled = gb.resize((int(S * 0.74), int(S * 0.74)), Image.LANCZOS)
    safe.paste(scaled, ((S - scaled.width) // 2, (S - scaled.height) // 2), scaled)
    finish(safe, 'adaptive-icon.png')

    splash = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    scaled = gb.resize((int(S * 0.9), int(S * 0.9)), Image.LANCZOS)
    splash.paste(scaled, ((S - scaled.width) // 2, (S - scaled.height) // 2), scaled)
    finish(splash, 'splash-icon.png')


if __name__ == '__main__':
    main()
