#!/usr/bin/env python3
"""Render professional pitch-deck slides for the Aetherion QAI Kickstarter video."""
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

BASE = os.path.dirname(os.path.abspath(__file__))
VID = os.path.join(BASE, "..")
W, H = 1280, 720

SERIF_B = "/usr/share/fonts/truetype/noto/NotoSerif-Bold.ttf"
SERIF_R = "/usr/share/fonts/truetype/noto/NotoSerif-Regular.ttf"
SANS_B = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
SANS_R = "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"
SANS_I = "/usr/share/fonts/truetype/noto/NotoSans-Italic.ttf"

GOLD = (216, 180, 90)
GOLD_DIM = (150, 120, 60)
WHITE = (242, 243, 245)
MUTED = (160, 170, 185)
FAINT = (110, 120, 135)

def font(path, size):
    return ImageFont.truetype(path, size)

def bg_gradient():
    img = Image.new("RGB", (W, H))
    d = ImageDraw.Draw(img)
    top = (6, 9, 19)
    bot = (13, 20, 40)
    for y in range(H):
        t = y / H
        d.line([(0, y), (W, y)], fill=tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)))
    return img

def cover_crop(img, w=W, h=H):
    sw, sh = img.size
    scale = max(w / sw, h / sh)
    img = img.resize((int(sw * scale) + 1, int(sh * scale) + 1), Image.LANCZOS)
    x = (img.width - w) // 2
    y = (img.height - h) // 2
    return img.crop((x, y, x + w, y + h))

def tracked_text(draw, xy, text, fnt, fill, tracking=6):
    x, y = xy
    for ch in text:
        draw.text((x, y), ch, font=fnt, fill=fill)
        bb = draw.textbbox((0, 0), ch, font=fnt)
        x += (bb[2] - bb[0]) + tracking
    return x

def frame(kicker, number):
    img = bg_gradient()
    d = ImageDraw.Draw(img)
    d.line([(90, 46), (W - 90, 46)], fill=GOLD_DIM, width=2)
    tracked_text(d, (90, 66), kicker.upper(), font(SANS_B, 24), GOLD, tracking=8)
    d.text((W - 90, H - 60), f"{number:02d} / 09", font=font(SANS_R, 20), fill=FAINT, anchor="ra")
    d.text((90, H - 60), "AETHERION QAI", font=font(SANS_B, 20), fill=FAINT)
    return img, d

def headline(d, lines, y, size=66, fill=WHITE, line_gap=14, x=90, fnt_path=SERIF_B):
    f = font(fnt_path, size)
    for line in lines:
        d.text((x, y), line, font=f, fill=fill)
        bb = d.textbbox((0, 0), line, font=f)
        y += (bb[3] - bb[1]) + line_gap
    return y

def body(d, lines, y, size=29, fill=MUTED, line_gap=12, x=90):
    f = font(fnt_path := SANS_R, size)
    for line in lines:
        d.text((x, y), line, font=f, fill=fill)
        bb = d.textbbox((0, 0), line, font=f)
        y += (bb[3] - bb[1]) + line_gap
    return y

def gold_rule(d, y, x=90, w=120):
    d.line([(x, y), (x + w, y)], fill=GOLD, width=4)
    return y + 28

# ---------- Slide 1: title with caduceus emblem (cropped above baked-in title) ----------
def slide1():
    art = Image.open(os.path.join(VID, "media-generation-aetherion-codex-caduceus-intro-0-3f297b42-7d61-4b5b-8e64-4c935b583198.webp")).convert("RGB")
    sw, sh = art.size
    crop = art.crop((0, 0, sw, int(sh * 0.52)))
    w_target = 540
    h_target = int(crop.height * w_target / crop.width)
    emblem = crop.resize((w_target, h_target), Image.LANCZOS)
    img = bg_gradient()
    img.paste(emblem, ((W - w_target) // 2, 30))
    # fade emblem bottom edge into background
    d = ImageDraw.Draw(img)
    d.line([(90, 46), (W - 90, 46)], fill=GOLD_DIM, width=2)
    tracked_text(d, (90, 440), "CODEX AETHERION PRESENTS", font(SANS_B, 24), GOLD, tracking=8)
    y = headline(d, ["AETHERION QAI"], 470, size=88)
    d.text((90, y + 8), "The Chip That Proves What AI Computed", font=font(SERIF_R, 34), fill=MUTED)
    return img

# ---------- Slide 2: problem ----------
def slide2():
    img, d = frame("The problem", 2)
    y = headline(d, ["AI runs on trust."], 170, size=84)
    y = gold_rule(d, y + 10)
    y = body(d, [
        "Every answer is a black box.",
        "No GPU, no TPU, no cloud on Earth produces",
        "cryptographic proof of what it computed.",
    ], y, size=32)
    y = body(d, ['"Trust us" is not an engineering strategy.'], y + 18, size=32, fill=GOLD)
    return img

# ---------- Slide 3: solution ----------
def slide3():
    img, d = frame("The solution", 3)
    y = headline(d, ["Proof, in silicon."], 170, size=84)
    y = gold_rule(d, y + 10)
    y = body(d, [
        "Every computation carries a cryptographic receipt —",
        "a seal any party can independently verify.",
    ], y, size=32)
    y += 26
    d.text((90, y), "CAD.SEAL", font=font(SANS_B, 34), fill=GOLD)
    d.text((330, y), "→", font=font(SANS_B, 34), fill=FAINT)
    d.text((390, y), "CAD.COMMIT", font=font(SANS_B, 34), fill=GOLD)
    d.text((700, y), "→", font=font(SANS_B, 34), fill=FAINT)
    d.text((760, y), "CAD.VERIFY", font=font(SANS_B, 34), fill=GOLD)
    y += 60
    body(d, ["Verification as a first-class hardware primitive —", "not a feature bolted on."], y, size=29)
    return img

# ---------- Slide 4: architecture ----------
def slide4():
    img, d = frame("The architecture  ·  design stage", 4)
    y = headline(d, ["22 opcodes. One ISA."], 160, size=80)
    y = gold_rule(d, y + 10)
    y = body(d, [
        "A defined instruction set purpose-built for verifiable compute:",
        "sealed-compute, spectral, and control operations.",
    ], y, size=30)
    y = body(d, [
        "RTL in development  ·  FPGA prototype path  ·  130 nm MPW route evaluated",
    ], y + 14, size=28, fill=WHITE)
    y = body(d, [
        "",
        "No fairy tales: we publish the prototype and the benchmarks —",
        "whatever they show. Honest numbers, or nothing.",
    ], y + 10, size=28, fill=GOLD)
    return img

# ---------- Slide 5: why now ----------
def slide5():
    img, d = frame("Why now", 5)
    y = headline(d, ["The world started", "demanding receipts."], 150, size=76)
    y = gold_rule(d, y + 10)
    items = [
        ("AUDIT LAWS", "New AI regulation requires verifiable systems."),
        ("AGENT ECONOMIES", "Autonomous agents need trusted compute."),
        ("FIRST SILICON", "Affordable MPW shuttles put tapeout within reach."),
    ]
    for k, v in items:
        tracked_text(d, (90, y), k, font(SANS_B, 24), GOLD, tracking=6)
        d.text((90, y + 36), v, font=font(SANS_R, 29), fill=MUTED)
        y += 104
    return img

# ---------- Slide 6: the ask ----------
def slide6():
    img, d = frame("The ask", 6)
    d.text((90, 150), "$100,000", font=font(SERIF_B, 130), fill=GOLD)
    y = headline(d, ["One architect. Five months."], 340, size=64)
    y = gold_rule(d, y + 22, w=220)
    body(d, [
        "A working FPGA prototype —",
        "demonstrated in public, with an independent test setup.",
    ], y, size=32)
    return img

# ---------- Slide 7: budget ----------
def slide7():
    img, d = frame("Where it goes  ·  $100,000", 7)
    items = [
        ("Engineering — 5 months full-time", 50000),
        ("FPGA boards + test equipment", 12000),
        ("EDA tools / cloud compute", 10000),
        ("Independent public demo", 8000),
        ("ISA publication + docs", 4000),
        ("Video + page assets", 2000),
        ("Kickstarter fees + processing", 9000),
        ("Contingency", 5000),
    ]
    y = 150
    maxw = 560
    for label, amt in items:
        d.text((90, y), label, font=font(SANS_R, 26), fill=MUTED)
        d.text((W - 90, y), f"${amt:,}", font=font(SANS_B, 26), fill=WHITE, anchor="ra")
        y += 38
        bw = int(maxw * amt / 50000)
        d.rectangle([(90, y), (90 + bw, y + 12)], fill=GOLD)
        d.rectangle([(90, y), (90 + maxw, y + 12)], outline=GOLD_DIM, width=1)
        y += 30
    return img

# ---------- Slide 8: vision ----------
def slide8():
    img, d = frame("The stakes", 8)
    y = headline(d, ["If AI is going to run", "the world,"], 150, size=72)
    y = headline(d, ["the world deserves receipts."], y + 6, size=72, fill=GOLD)
    y = gold_rule(d, y + 10)
    body(d, [
        "Trust doesn't scale. Proof does.",
        "",
        'The end of "trust us" — the beginning of "verify it yourself."',
    ], y, size=32)
    return img

# ---------- Slide 9: CTA over guardians ----------
def slide9():
    import subprocess
    gpath = os.path.join(VID, "media-generation-aetherion-mythic-guardians-0-474d939e-ee02-469b-b394-6107ac99274c.mp4")
    fpath = os.path.join(BASE, "guardians-frame.png")
    if not os.path.exists(fpath):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "2", "-i", gpath,
                        "-frames:v", "1", fpath], check=True)
    art = Image.open(fpath).convert("RGB")
    img = cover_crop(art)
    ov = Image.new("L", (W, H), 0)
    od = ImageDraw.Draw(ov)
    for y in range(H):
        t = y / H
        od.line([(0, y), (W, y)], fill=int(30 + 160 * t * t))
    black = Image.new("RGB", (W, H), (4, 6, 12))
    img = Image.composite(black, img, ov)
    d = ImageDraw.Draw(img)
    y = headline(d, ["BACK THE PROOF."], 400, size=96, fill=GOLD)
    d.text((90, y + 10), "Aetherion QAI — now on Kickstarter", font=font(SERIF_R, 34), fill=WHITE)
    d.text((90, y + 62), "#ShowMeTheReceipt", font=font(SANS_B, 30), fill=MUTED)
    d.line([(90, 46), (W - 90, 46)], fill=GOLD_DIM, width=2)
    return img

if __name__ == "__main__":
    makers = [slide1, slide2, slide3, slide4, slide5, slide6, slide7, slide8, slide9]
    for i, mk in enumerate(makers, 1):
        p = os.path.join(BASE, f"slide{i:02d}.png")
        mk().save(p)
        print("wrote", p)
