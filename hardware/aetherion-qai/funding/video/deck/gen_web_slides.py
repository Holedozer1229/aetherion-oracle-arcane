#!/usr/bin/env python3
"""Render the original caduceus-theme website slides (faithful recreations at
1280x720) for the v13 trailer cut. Copy is taken verbatim from the website's
investor deck (public/chipset/pitch-deck.html); styling follows the site's
caduceus brand: near-black, gold serif, twin-serpent motif."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os, math, random

HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 1280, 720
GOLD = (216, 171, 74)
GOLD_DIM = (150, 115, 50)
WHITE = (235, 232, 225)
GRAY = (160, 158, 150)
BG = (4, 6, 12)

SERIF_B = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
SANS_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

random.seed(7)


def bg_base():
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img, "RGBA")
    # faint gold circuit traces
    for _ in range(26):
        x0, y0 = random.randint(0, W), random.randint(0, H)
        x1, y1 = x0 + random.randint(-260, 260), y0 + random.randint(-140, 140)
        d.line([x0, y0, x1, y1], fill=(216, 171, 74, 14), width=1)
        d.ellipse([x1 - 3, y1 - 3, x1 + 3, y1 + 3], outline=(216, 171, 74, 22), width=1)
    # vignette
    vig = Image.new("L", (W, H), 0)
    vd = ImageDraw.Draw(vig)
    for r in range(0, 700, 8):
        a = int(150 * (r / 700) ** 2)
        vd.ellipse([W/2 - r*1.4, H/2 - r, W/2 + r*1.4, H/2 + r], outline=a)
    vig = vig.filter(ImageFilter.GaussianBlur(40))
    black = Image.new("RGB", (W, H), (0, 0, 0))
    img = Image.composite(black, img, vig)
    return img


def gold_frame(img):
    d = ImageDraw.Draw(img, "RGBA")
    m = 26
    d.rectangle([m, m, W - m, H - m], outline=(216, 171, 74, 110), width=2)
    d.rectangle([m + 8, m + 8, W - m - 8, H - m - 8], outline=(216, 171, 74, 45), width=1)
    # art-deco corner ticks
    L = 46
    for x0, y0, sx, sy in [(m, m, 1, 1), (W - m, m, -1, 1), (m, H - m, 1, -1), (W - m, H - m, -1, -1)]:
        d.line([x0, y0, x0 + sx * L, y0], fill=(216, 171, 74, 200), width=3)
        d.line([x0, y0, x0, y0 + sy * L], fill=(216, 171, 74, 200), width=3)
    return img


def centered(draw, y, text, font, fill):
    bb = draw.textbbox((0, 0), text, font=font)
    tw = bb[2] - bb[0]
    draw.text(((W - tw) / 2 - bb[0], y), text, font=font, fill=fill)


def render(kicker, title, body, out_name, title_size=64):
    img = bg_base()
    img = gold_frame(img)
    d = ImageDraw.Draw(img)
    fk = ImageFont.truetype(SANS_B, 30)
    ft = ImageFont.truetype(SERIF_B, title_size)
    fb = ImageFont.truetype(SANS, 32)
    # kicker with flanking rules
    centered(d, 120, kicker, fk, GOLD)
    kb = d.textbbox((0, 0), kicker, font=fk)
    kw = kb[2] - kb[0]
    cx = W / 2
    for side in (-1, 1):
        x0 = cx + side * (kw / 2 + 30)
        x1 = cx + side * (kw / 2 + 190)
        d.line([x0, 138, x1, 138], fill=(*GOLD_DIM, 255), width=2)
    # title (may wrap to two lines)
    words, lines, cur = title.split(), [], ""
    for w_ in words:
        t = (cur + " " + w_).strip()
        if d.textbbox((0, 0), t, font=ft)[2] > 1050:
            lines.append(cur); cur = w_
        else:
            cur = t
    lines.append(cur)
    y = 250
    for ln in lines:
        centered(d, y, ln, ft, GOLD)
        y += title_size + 22
    # body
    centered(d, y + 30, body, fb, WHITE)
    img.save(os.path.join(HERE, out_name))
    print("wrote", out_name)


SLIDES = [
    ("02 · THE GAP", "AI won speed. It lost truth.",
     "GPUs and TPUs — trillions of FLOPs, zero semantic receipts.", "web_slide_02.png", 64),
    ("03 · SOLUTION", "Eight axioms. One braid.",
     "Seal-native: every CAD.* commits a SHA-256 receipt in-pipeline.", "web_slide_03.png", 64),
    ("05 · ARCHITECTURE", "Twin-staff Caduceus pipeline",
     "SPHINX ∥ ANUBIS — braided every cycle.", "web_slide_05.png", 60),
    ("11 · WHY NOW", "Regulation · agents · audit",
     "Compliance demands traceable inference.", "web_slide_11.png", 60),
]

for kicker, title, body, out, ts in SLIDES:
    render(kicker, title, body, out, ts)

# Title slide: the golden caduceus intro art, converted to PNG (used nearly as-is)
src = os.path.join(os.path.dirname(HERE),
                    "media-generation-aetherion-codex-caduceus-intro-0-3f297b42-7d61-4b5b-8e64-4c935b583198.webp")
im = Image.open(src).convert("RGB")
im.save(os.path.join(HERE, "web_slide_01.png"))
print("wrote web_slide_01.png from caduceus intro art")
