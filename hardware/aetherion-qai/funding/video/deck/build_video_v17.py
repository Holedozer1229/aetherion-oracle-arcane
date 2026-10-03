#!/usr/bin/env python3
"""Aetherion QAI Kickstarter video v17 — PROFESSIONAL PROMO CUT.

- Narration: Twenty (American, Heroic, Bold), punchy American-English script,
  per-chunk speed variation for animated delivery.
- Music: original "Aetherion Theme" (heroic D-minor cinematic composition).
- Visuals: dynamic Ken Burns (zoom+pan combos), varied transitions, original
  branding (logo, mythic emblem, key visual, pitch chip renders, caduceus
  intro, movie poster), CONCEPT VISUALIZATION lower-thirds on AI clips.
- Truth standard: design-stage language, no working-hardware claims.
"""
import subprocess, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.dirname(HERE)
FUND = os.path.dirname(OUT_DIR)
NARR_DIR = os.path.join(HERE, "narr_v17")
SFX = os.path.join(HERE, "sfx_v17")
os.makedirs(NARR_DIR, exist_ok=True)
os.makedirs(SFX, exist_ok=True)

VOICE = "avocado_v2:Twenty"  # Bold Flag — American, Heroic, Bold

# (name, text, speed, caption-lines)
CHUNKS = [
    ("01_cold_open", "In a world run by machines... no one can verify.", 100,
     "In a world run by machines...\nno one can verify."),
    ("02_hero", "Every answer you get... is a leap of faith.", 102,
     "Every answer you get...\nis a leap of faith."),
    ("03_title", "This is Aetherion QAI! The chip that doesn't ask for your trust \u2014 it proves.", 104,
     "This is Aetherion QAI!\nThe chip that doesn't ask for your trust \u2014 it proves."),
    ("04_problem", "Deepfakes! Hallucinations! Million-dollar decisions... with no receipt. The most powerful technology in human history \u2014 and nothing to prove what it did.", 103,
     "Deepfakes! Hallucinations!\nMillion-dollar decisions... with no receipt.\nThe most powerful technology in human history \u2014\nand nothing to prove what it did."),
    ("05_turn", "Until one engineer said: no more.", 99,
     "Until one engineer said:\nno more."),
    ("06_solution", "Aetherion QAI is designed to generate a cryptographic receipt for every inference \u2014 through the Caduceus pipeline. Seal it! Commit it! Verify it!", 103,
     "Aetherion QAI is designed to generate\na cryptographic receipt for every inference \u2014\nthrough the Caduceus pipeline.\nSeal it! Commit it! Verify it!"),
    ("07_arch", "Twenty-two CAD opcodes. Eight axioms. One braid. Specified, documented, and being built... block by block.", 101,
     "Twenty-two CAD opcodes. Eight axioms. One braid.\nSpecified, documented, and being built...\nblock by block."),
    ("08_forge", "Designed in the open. Built to be proven in public. No fairy tales.", 100,
     "Designed in the open.\nBuilt to be proven in public. No fairy tales."),
    ("09_whynow", "Trust is collapsing! Audit rules are arriving! The window is open \u2014 right now!", 104,
     "Trust is collapsing! Audit rules are arriving!\nThe window is open \u2014 right now!"),
    ("10_ask", "One hundred thousand dollars! One architect! Five months! One working prototype \u2014 demonstrated live, in public!", 105,
     "One hundred thousand dollars! One architect! Five months!\nOne working prototype \u2014 demonstrated live, in public!"),
    ("11_budget", "Fifty thousand funds one engineer, full-time, for five months. The rest: hardware, tools, and the public demo. Every dollar... on the table.", 102,
     "Fifty thousand funds one engineer,\nfull-time, for five months.\nThe rest: hardware, tools, and the public demo.\nEvery dollar... on the table."),
    ("12_logo", "Aetherion QAI.", 98,
     "Aetherion QAI."),
    ("cta_a", "Back the proof! Become a founding architect of a verifiable future.", 103,
     "Back the proof!\nBecome a founding architect of a verifiable future."),
    ("cta_b", "The age of blind trust... ends now!", 99,
     "The age of blind trust...\nends now!"),
]

LOGO = "/home/hatch/workspace/aetherion-oracle-arcane/public/brand/aetherion-logo.webp"
EMBLEM = os.path.join(FUND, "aetherion-mythic-emblem.jpg")
KEYVIS = os.path.join(FUND, "aetherion-key-visual.jpg")
CHIP_HERO = "/home/hatch/workspace/aetherion-oracle-arcane/public/chipset/aqai-chip-hero.png"
CADUCEUS_INTRO = os.path.join(OUT_DIR, "media-generation-aetherion-codex-caduceus-intro-0-3f297b42-7d61-4b5b-8e64-4c935b583198.webp")
POSTER = os.path.join(OUT_DIR, "media-generation-aetherion-qai-movie-poster-0-a64a6270-62a3-4e7c-b366-2fd85ca33c7a.webp")

CLIP_FILES = {
    "mythic-serpents": "media-generation-aetherion-mythic-serpents-0-a5c9770f-32af-426b-9ad9-ed339f1af31f.mp4",
    "mythic-guardians": "media-generation-aetherion-mythic-guardians-0-474d939e-ee02-469b-b394-6107ac99274c.mp4",
    "chip-edge-anim": "media-generation-aqai-chip-edge-anim-0-a4360f29-8356-46bd-b482-bc8704a134b6.mp4",
}

# (visual kind, source, chunk, motion, transition-into-this-seg)
SEGMENTS = [
    ("img", LOGO, "01_cold_open", "zin", "fade"),
    ("clip", "mythic-serpents", "02_hero", "panR", "fadeblack"),
    ("img", EMBLEM, "03_title", "zout", "smoothleft"),
    ("img", KEYVIS, "04_problem", "panR", "smoothright"),
    ("clip", "mythic-guardians", "05_turn", "panL", "fade"),
    ("slide", "web_slide_03.png", "06_solution", "zinR", "dissolve"),
    ("img", CHIP_HERO, "07_arch", "zin", "fadeblack"),
    ("clip", "chip-edge-anim", "08_forge", "panR", "smoothleft"),
    ("slide", "web_slide_11.png", "09_whynow", "zoutL", "smoothright"),
    ("slide", "slide06.png", "10_ask", "zin", "fade"),
    ("slide", "slide07.png", "11_budget", "panL", "dissolve"),
    ("img", CADUCEUS_INTRO, "12_logo", "zin", "fadeblack"),
    ("img", POSTER, "13_cta", "zinSlow", "fade"),
]

LEAD, TAIL, XF = 0.5, 1.2, 0.6


def run(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if r.returncode != 0:
        print("CMD FAILED:", " ".join(cmd[:6]), file=sys.stderr)
        print(r.stderr[-3000:], file=sys.stderr)
        sys.exit(1)
    return r


def probe_dur(path):
    r = run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
             "-of", "default=noprint_wrappers=1:nokey=1", path])
    return float(r.stdout.strip())


def fontfile():
    r = run(["fc-match", "-f", "%{file}\n", "DejaVu Sans"])
    return r.stdout.strip()


FONT = fontfile()
LABEL = (f"drawtext=fontfile={FONT}:text='CONCEPT VISUALIZATION':fontsize=20:"
         f"fontcolor=white@0.8:x=(w-text_w)/2:y=h-64:box=1:boxcolor=black@0.45:boxborderw=14")

# ---- 1. narration -----------------------------------------------------------
print("== TTS ==", flush=True)
for name, text, speed, _cap in CHUNKS:
    if name.startswith("cta_"):
        continue
    out = os.path.join(NARR_DIR, name + ".mp3")
    if not os.path.exists(out) or os.path.getsize(out) < 1000:
        run(["tts", "speak", "--text", text, "--voice", VOICE,
             "--speed", str(speed), "--format", "mp3", "--output", out])
    print(f"  {name}: {probe_dur(out):.2f}s", flush=True)

cta_full = os.path.join(NARR_DIR, "13_cta.mp3")
if not os.path.exists(cta_full) or os.path.getsize(cta_full) < 1000 or probe_dur(cta_full) > 25:
    for part in ("cta_a", "cta_b"):
        text = next(c[1] for c in CHUNKS if c[0] == part)
        speed = next(c[2] for c in CHUNKS if c[0] == part)
        out = os.path.join(NARR_DIR, part + ".mp3")
        if not os.path.exists(out) or os.path.getsize(out) < 1000:
            run(["tts", "speak", "--text", text, "--voice", VOICE,
                 "--speed", str(speed), "--format", "mp3", "--output", out])
    run(["ffmpeg", "-v", "error", "-y",
         "-i", os.path.join(NARR_DIR, "cta_a.mp3"),
         "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo:d=0.7",
         "-i", os.path.join(NARR_DIR, "cta_b.mp3"),
         "-filter_complex", "[0:a][1:a][2:a]concat=n=3:v=0:a=1", cta_full])
print(f"  13_cta: {probe_dur(cta_full):.2f}s", flush=True)

CHUNK_FILES = [c[0] for c in CHUNKS if not c[0].startswith("cta_")] + ["13_cta"]
chunk_dur = {n: probe_dur(os.path.join(NARR_DIR, n + ".mp3")) for n in CHUNK_FILES}
seg_names = [s[2] for s in SEGMENTS]
seg_durs = [chunk_dur[n] + 1.0 for n in seg_names]
starts, acc = [], LEAD
for sd in seg_durs:
    starts.append(acc)
    acc += sd - XF
T = acc + XF + TAIL
print(f"narr total {sum(chunk_dur.values()):.1f}s, video {T:.1f}s", flush=True)

# ---- 2. theme song ----------------------------------------------------------
print("== theme song ==", flush=True)
sys.path.insert(0, HERE)
theme_wav = os.path.join(SFX, "aetherion-theme.wav")
if not os.path.exists(theme_wav):
    import aetherion_theme  # noqa
    # render via subprocess to keep numpy mem isolated
    run([sys.executable, os.path.join(HERE, "aetherion_theme.py"), theme_wav, f"{T:.2f}"])
print("theme:", probe_dur(theme_wav), flush=True)

# ---- 3. segments ------------------------------------------------------------
print("== segments ==", flush=True)

def zoompan_expr(motion, frames):
    F = frames
    if motion == "zin":
        return (f"scale=1408:792,zoompan=z='min(1.0+0.12*on/{F},1.12)':x='iw/2-(iw/zoom/2)'"
                f":y='ih/2-(ih/zoom/2)':d={F}:s=1280x720:fps=30")
    if motion == "zinSlow":
        return (f"scale=1408:792,zoompan=z='min(1.0+0.06*on/{F},1.06)':x='iw/2-(iw/zoom/2)'"
                f":y='ih/2-(ih/zoom/2)':d={F}:s=1280x720:fps=30")
    if motion == "zout":
        return (f"scale=1408:792,zoompan=z='max(1.12-0.12*on/{F},1.0)':x='iw/2-(iw/zoom/2)'"
                f":y='ih/2-(ih/zoom/2)':d={F}:s=1280x720:fps=30")
    if motion == "panR":
        return (f"scale=1408:792,zoompan=z='1.15':x='(iw-iw/zoom)*on/{F}'"
                f":y='ih/2-(ih/zoom/2)':d={F}:s=1280x720:fps=30")
    if motion == "panL":
        return (f"scale=1408:792,zoompan=z='1.15':x='(iw-iw/zoom)*(1-on/{F})'"
                f":y='ih/2-(ih/zoom/2)':d={F}:s=1280x720:fps=30")
    if motion == "zinR":
        return (f"scale=1408:792,zoompan=z='min(1.0+0.12*on/{F},1.12)':x='(iw-iw/zoom)*on/{F}'"
                f":y='ih/2-(ih/zoom/2)':d={F}:s=1280x720:fps=30")
    if motion == "zoutL":
        return (f"scale=1408:792,zoompan=z='max(1.12-0.12*on/{F},1.0)':x='(iw-iw/zoom)*(1-on/{F})'"
                f":y='ih/2-(ih/zoom/2)':d={F}:s=1280x720:fps=30")
    raise ValueError(motion)

seg_files = []
for i, ((kind, src, cn, motion, _tr), sd) in enumerate(zip(SEGMENTS, seg_durs)):
    seg = os.path.join(SFX, f"seg_{i}.mp4")
    frames = int(sd * 30)
    if kind in ("img", "slide"):
        path = src if kind == "img" else os.path.join(HERE, src)
        vf = zoompan_expr(SEGMENTS[i][3], frames)
        run(["ffmpeg", "-v", "error", "-y", "-loop", "1", "-i", path,
             "-vf", vf,
             "-t", f"{sd:.3f}", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
             "-pix_fmt", "yuv420p", seg])
    else:
        clip = os.path.join(OUT_DIR, CLIP_FILES[src])
        direction = 1 if SEGMENTS[i][3] == "panR" else -1
        x_expr = f"(in_w-1280)*t/{sd:.3f}" if direction == 1 else f"(in_w-1280)*(1-t/{sd:.3f})"
        vf = (f"scale=1472:828:force_original_aspect_ratio=increase,"
              f"crop=1280:720:x='{x_expr}':y='(in_h-720)/2',"
              f"fps=30,format=yuv420p,{LABEL}")
        run(["ffmpeg", "-v", "error", "-y", "-stream_loop", "3", "-i", clip,
             "-vf", vf, "-r", "30", "-t", f"{sd:.3f}",
             "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-an", seg])
    seg_files.append(seg)
    print(f"  seg {i} {cn} {sd:.1f}s", flush=True)

# ---- 4. transitions ---------------------------------------------------------
print("== transitions ==", flush=True)
TRANS = {"fade": "fade", "fadeblack": "fadeblack", "smoothleft": "smoothleft",
         "smoothright": "smoothright", "dissolve": "dissolve"}
x = seg_files[0]
for j in range(1, len(seg_files)):
    out = os.path.join(SFX, f"x_{j}.mp4")
    tr = TRANS[SEGMENTS[j][4]]
    run(["ffmpeg", "-v", "error", "-y", "-i", x, "-i", seg_files[j],
         "-filter_complex",
         f"[0:v][1:v]xfade=transition={tr}:duration={XF}:offset={starts[j]-XF:.3f}[v]",
         "-map", "[v]", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
         "-pix_fmt", "yuv420p", out])
    x = out

# ---- 5. audio ---------------------------------------------------------------
print("== audio ==", flush=True)
def maxvol(path, ss=5, t=10):
    r = run(["ffmpeg", "-v", "info", "-ss", str(ss), "-t", str(t), "-i", path,
             "-af", "volumedetect", "-vn", "-f", "null", "/dev/null"])
    for line in r.stderr.splitlines():
        if "max_volume" in line:
            return float(line.split("max_volume:")[1].split("dB")[0].strip())
    raise RuntimeError("no max_volume for " + path)

theme_lv = os.path.join(SFX, "theme_lv.wav")
peak = maxvol(theme_wav, 30, 10)
gain = 10 ** ((-21 - peak) / 20)
run(["ffmpeg", "-v", "error", "-y", "-i", theme_wav, "-af",
     f"volume={gain:.3f},apad=whole_dur={T:.2f}", "-t", f"{T:.2f}", theme_lv])
print(f"theme peak {peak:.1f}dB -> gain {gain:.3f}", flush=True)

narr_list = os.path.join(SFX, "narr_list.txt")
with open(narr_list, "w") as f:
    for n in CHUNK_FILES:
        f.write(f"file '{os.path.join(NARR_DIR, n + '.mp3')}'\n")
narr_norm = os.path.join(SFX, "narr_norm.wav")
run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", narr_list,
     "-af", f"aresample=44100,adelay={int(LEAD*1000)}|{int(LEAD*1000)},apad=whole_dur={T:.2f},"
             "acompressor=threshold=-20dB:ratio=3:attack=10:release=150,"
             "loudnorm=I=-16:TP=-1.5:LRA=11",
     "-t", f"{T:.2f}", narr_norm])

mix = os.path.join(SFX, "mix.wav")
run(["ffmpeg", "-v", "error", "-y", "-i", theme_lv, "-i", narr_norm,
     "-filter_complex",
     "[0:a][1:a]sidechaincompress=threshold=0.03:ratio=5:attack=20:release=500[duck];"
     "[duck][1:a]amix=inputs=2:normalize=0,alimiter=limit=0.95,"
     "aformat=sample_rates=44100:channel_layouts=stereo",
     "-t", f"{T:.2f}", mix])
r = run(["ffmpeg", "-v", "info", "-i", mix, "-af", "volumedetect", "-vn", "-f", "null", "/dev/null"])
for line in r.stderr.splitlines():
    if "mean_volume" in line or "max_volume" in line:
        print("  mix " + line.split("] ")[-1], flush=True)

# ---- 6. final mux + captions -----------------------------------------------
print("== mux ==", flush=True)
final = os.path.join(OUT_DIR, "aetherion-qai-kickstarter-video-v17.mp4")
run(["ffmpeg", "-v", "error", "-y", "-i", x, "-i", mix,
     "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", final])

# SRT from narration timeline (concatenated, LEAD delay, back-to-back)
def ts(sec):
    ms = int(round(sec * 1000))
    h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"

cta_durs = [probe_dur(os.path.join(NARR_DIR, "cta_a.mp3")), 0.7,
            probe_dur(os.path.join(NARR_DIR, "cta_b.mp3"))]
cap_texts = [c[3] for c in CHUNKS]
cap_durs = [chunk_dur[c[0]] for c in CHUNKS if not c[0].startswith("cta_")] + cta_durs
t, entries, n = LEAD, [], 1
for text, d in zip(cap_texts, cap_durs):
    if d == 0.7:
        t += d; continue
    entries.append(f"{n}\n{ts(t+0.12)} --> {ts(t+d-0.06)}\n{text}\n")
    n += 1; t += d
srt = os.path.join(OUT_DIR, "aetherion-qai-kickstarter-video-v17.srt")
with open(srt, "w") as f:
    f.write("\n".join(entries))

final_sub = os.path.join(OUT_DIR, "aetherion-qai-kickstarter-video-v17-sub.mp4")
run(["ffmpeg", "-v", "error", "-y", "-i", final, "-i", srt,
     "-map", "0:v", "-map", "0:a", "-map", "1",
     "-c:v", "copy", "-c:a", "copy", "-c:s", "mov_text",
     "-metadata:s:s:0", "language=eng",
     "-metadata", "title=Aetherion QAI: The Chip That Proves What AI Computed (v17 promo)",
     final_sub])
os.replace(final_sub, final)
run(["cp", final, os.path.join(OUT_DIR, "aetherion-qai-kickstarter-video.mp4")])

# thumbnail: finale poster +1.5s
thumb_t = starts[12] + 1.5
thumb = os.path.join(OUT_DIR, "aetherion-qai-kickstarter-video-v17-thumbnail.jpg")
run(["ffmpeg", "-v", "error", "-y", "-ss", f"{thumb_t:.2f}", "-i", final,
     "-frames:v", "1", "-q:v", "3", thumb])
qa_dir = os.path.join(OUT_DIR, "qa_v17")
os.makedirs(qa_dir, exist_ok=True)
for q in [4, 25, 55, 80, 97]:
    run(["ffmpeg", "-v", "error", "-y", "-ss", str(q), "-i", final,
         "-frames:v", "1", "-q:v", "4", os.path.join(qa_dir, f"qa_{q}s.jpg")])
print("done:", final, f"{probe_dur(final):.1f}s", os.path.getsize(final), "bytes", flush=True)
