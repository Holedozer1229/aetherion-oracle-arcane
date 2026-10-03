#!/usr/bin/env python3
"""Aetherion QAI Kickstarter video v13 — EPIC THRILLER TRAILER CUT.

Cold-open cinematic clips (from v1/v3: mythic serpent + chip motion clips,
labeled CONCEPT VISUALIZATION) intercut with the v12 9-slide deck.
Trailer-style narration: deep booming voice, short punchy lines, dramatic pauses.
Sound: deep drone, sub-bass booms on title cards, whooshes, risers, heartbeat.
Truth standard: design-stage language throughout (designed to / being built /
to be proven), no working-hardware claims.
"""
import subprocess, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.dirname(HERE)
NARR_DIR = os.path.join(HERE, "narr_v13")
SFX = os.path.join(HERE, "sfx_v15")
SFX12 = os.path.join(HERE, "sfx_v12")
os.makedirs(NARR_DIR, exist_ok=True)
os.makedirs(SFX, exist_ok=True)

VOICE = "avocado_v2:magnus"   # Boomy Mountain — deep, regal trailer voice
SPEED = "96"

CHUNKS = [
    ("01_cold_open", "In a world... run by machines... no one can verify."),
    ("02_hero", "Every answer you get... is a leap of faith."),
    ("03_title", "This is Aetherion QAI. The chip that does not ask for your trust. It proves."),
    ("04_problem", "Deepfakes. Hallucinations. Million-dollar decisions... with no receipt. The most powerful technology in human history — and nothing to prove what it did."),
    ("05_turn", "Until one engineer... said: no more."),
    ("06_solution", "Aetherion QAI is designed to generate a cryptographic receipt for every inference — through the Caduceus pipeline. Seal it. Commit it. Verify it."),
    ("07_arch", "Twenty-two CAD opcodes. Eight axioms. One braid. Specified, documented, and being built... block by block."),
    ("08_forge", "Designed in the open. Built to be proven in public. No fairy tales."),
    ("09_whynow", "Trust is collapsing. Audit rules are arriving. The window is open... right now."),
    ("10_ask", "One hundred thousand dollars. One architect. Five months. One working prototype — demonstrated live, in public."),
    ("11_budget", "One hundred thousand dollars. Fifty thousand funds one engineer, full-time, for five months. The rest: hardware, tools, and the public demo. Every dollar... on the table."),
    ("12_logo", "Aetherion QAI."),
    ("13_cta", None),  # built from two halves below (full-text synth loops with magnus)
]

CLIP_FILES = {
    "mythic-serpents": "media-generation-aetherion-mythic-serpents-0-a5c9770f-32af-426b-9ad9-ed339f1af31f.mp4",
    "chip-hero-anim": "media-generation-aqai-chip-hero-anim-0-41b7fd9c-22b5-40bd-8cb0-a2ba39bc9c0e.mp4",
    "mythic-guardians": "media-generation-aetherion-mythic-guardians-0-474d939e-ee02-469b-b394-6107ac99274c.mp4",
    "chip-edge-anim": "media-generation-aqai-chip-edge-anim-0-a4360f29-8356-46bd-b482-bc8704a134b6.mp4",
    "logo-reveal": "media-generation-aqai-logo-reveal-0-4fc41784-c8c5-40f4-9d57-5f81ed0ecaa1.mp4",
}

# (visual kind, visual source, chunk name)
# Story beats use the original caduceus-theme website slides (web_slide_*);
# ask/budget/CTA keep the v12 Kickstarter-correct cards (never mix the $1.5M
# investor ask into the $100K rewards campaign).
SEGMENTS = [
    ("clip", "mythic-serpents", "01_cold_open"),
    ("clip", "chip-hero-anim", "02_hero"),
    ("slide", "web_slide_01.png", "03_title"),
    ("slide", "web_slide_02.png", "04_problem"),
    ("clip", "mythic-guardians", "05_turn"),
    ("slide", "web_slide_03.png", "06_solution"),
    ("slide", "web_slide_05.png", "07_arch"),
    ("clip", "chip-edge-anim", "08_forge"),
    ("slide", "web_slide_11.png", "09_whynow"),
    ("slide", "slide06.png", "10_ask"),
    ("slide", "slide07.png", "11_budget"),
    ("clip", "logo-reveal", "12_logo"),
    ("slide", "slide09.png", "13_cta"),
]

LEAD, TAIL, XF = 0.5, 1.0, 0.6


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


def maxvol(path, ss=5, t=10):
    r = run(["ffmpeg", "-v", "info", "-ss", str(ss), "-t", str(t), "-i", path,
             "-af", "volumedetect", "-vn", "-f", "null", "/dev/null"])
    for line in r.stderr.splitlines():
        if "max_volume" in line:
            return float(line.split("max_volume:")[1].split("dB")[0].strip())
    raise RuntimeError("no max_volume for " + path)


# 1. Trailer narration ---------------------------------------------------------
print("== TTS (trailer voice) ==", flush=True)
for name, text in CHUNKS:
    out = os.path.join(NARR_DIR, name + ".mp3")
    if text is None:
        continue
    if not os.path.exists(out) or os.path.getsize(out) < 1000:
        run(["tts", "speak", "--text", text, "--voice", VOICE,
             "--speed", SPEED, "--format", "mp3", "--output", out])
    d = probe_dur(out)
    assert d > 1.0, f"chunk {name} too short: {d}"
    print(f"  {name}: {d:.2f}s", flush=True)

# 13_cta: assembled from two halves + dramatic pause (single synth loops)
cta_full = os.path.join(NARR_DIR, "13_cta.mp3")
cta_a = os.path.join(NARR_DIR, "cta_a.mp3")
cta_b = os.path.join(NARR_DIR, "cta_b.mp3")
if not os.path.exists(cta_full) or probe_dur(cta_full) > 20:
    for part, text in (("cta_a", "Back the proof. Become a founding architect of a verifiable future."),
                       ("cta_b", "The age of blind trust... ends now.")):
        out = os.path.join(NARR_DIR, part + ".mp3")
        if not os.path.exists(out) or os.path.getsize(out) < 1000:
            run(["tts", "speak", "--text", text, "--voice", VOICE,
                 "--speed", SPEED, "--format", "mp3", "--output", out])
    run(["ffmpeg", "-v", "error", "-y",
         "-i", cta_a, "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo:d=0.7",
         "-i", cta_b,
         "-filter_complex", "[0:a][1:a][2:a]concat=n=3:v=0:a=1", cta_full])
print(f"  13_cta: {probe_dur(cta_full):.2f}s", flush=True)

chunk_dur = {n: probe_dur(os.path.join(NARR_DIR, n + ".mp3")) for n, _ in CHUNKS}
seg_durs = []
for kind, src, cn in SEGMENTS:
    seg_durs.append(chunk_dur[cn] + 1.0)
starts, acc = [], LEAD
for sd in seg_durs:
    starts.append(acc)
    acc += sd - XF
T = acc + XF + TAIL
print(f"narr total {sum(chunk_dur.values()):.1f}s, video {T:.1f}s", flush=True)

# 2. Sound design --------------------------------------------------------------
# Deep drone bed — PRIME RESONANCES: partials at 55*p/2 Hz for primes
# p in {2,3,5,7,11,13} (55, 82.5, 137.5, 192.5, 302.5, 357.5 Hz).
# Inharmonic prime ratios: the bed never repeats, it shimmers.
drone_tonal = os.path.join(SFX, "drone_tonal.wav")
run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi",
     "-i", f"aevalsrc='0.30*sin(2*PI*55*t)*(0.65+0.35*sin(2*PI*0.050*t))"
            f"+0.22*sin(2*PI*82.5*t)*(0.65+0.35*sin(2*PI*0.073*t+1.0))"
            f"+0.16*sin(2*PI*137.5*t)*(0.65+0.35*sin(2*PI*0.091*t+2.0))"
            f"+0.12*sin(2*PI*192.5*t)*(0.65+0.35*sin(2*PI*0.062*t+3.0))"
            f"+0.09*sin(2*PI*302.5*t)*(0.65+0.35*sin(2*PI*0.113*t+4.0))"
            f"+0.07*sin(2*PI*357.5*t)*(0.65+0.35*sin(2*PI*0.084*t+5.0))':s=44100:d={T:.2f}",
     "-af", "lowpass=f=900,volume=0.6", drone_tonal])
drone_air = os.path.join(SFX, "drone_air.wav")
run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi",
     "-i", f"anoisesrc=d={T:.2f}:c=pink:r=44100",
     "-af", "lowpass=f=200,volume=0.09", drone_air])
drone = os.path.join(SFX, "drone.wav")
run(["ffmpeg", "-v", "error", "-y", "-i", drone_tonal, "-i", drone_air,
     "-filter_complex", "[0][1]amix=inputs=2:normalize=0,volume=0.55", drone])

shimmer = os.path.join(SFX12, "shimmer.wav")  # reuse

# Sub-bass boom hits for title cards (trailer beats)
boom = os.path.join(SFX, "boom.wav")
run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi",
     "-i", "aevalsrc='sin(2*PI*(62-38*t/1.6)*t)*exp(-2.6*t)+0.4*sin(2*PI*31*t)*exp(-3.5*t)':s=44100:d=1.6",
     "-af", "lowpass=f=220,volume=0.9", boom])

# Heartbeat under the ask (regenerated at ask seg duration)
ask_dur = seg_durs[9]
heart = os.path.join(SFX, "heart.wav")
run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi",
     "-i", f"aevalsrc='0.6*sin(2*PI*50*t)*exp(-7*mod(t,1.0))':s=44100:d={ask_dur:.2f}",
     "-af", "lowpass=f=280,volume=0.55", heart])

stems = [("drone", drone, 0), ("shimmer", shimmer, 0.1)]
for i in range(1, len(SEGMENTS)):
    stems.append((f"whoosh", os.path.join(SFX12, f"whoosh_{((i-1) % 8)+1}.wav"), starts[i] - 0.45))
stems.append(("riser_ask", os.path.join(SFX12, "riser_0.wav"), starts[9] - 3.5))
stems.append(("riser_fin", os.path.join(SFX12, "riser_1.wav"), starts[12] - 3.5))
stems.append(("heart", heart, starts[9]))
for bi, si in enumerate([2, 9, 12]):  # booms on title, ask, finale cards
    stems.append((f"boom{bi}", boom, starts[si] + 0.05))

inputs, fcs, labs = [], [], []
for k, (tag, path, d_) in enumerate(stems):
    inputs += ["-i", path]
    fcs.append(f"[{k}:a]adelay={int(max(d_,0)*1000)}|{int(max(d_,0)*1000)}[b{k}]")
    labs.append(f"[b{k}]")
bed = os.path.join(SFX, "bed.wav")
run(["ffmpeg", "-v", "error", "-y"] + inputs +
    ["-filter_complex",
     ";".join(fcs) + ";" + "".join(labs) +
     f"amix=inputs={len(labs)}:normalize=0,"
     f"volume='0.82+0.30*t/{T:.1f}':eval=frame,"  # slow crescendo into the finale
     f"alimiter=limit=0.9,apad=whole_dur={T:.2f}",
     "-t", f"{T:.2f}", bed])
drone_peak = maxvol(bed, 30, 10)
bed_gain = 10 ** ((-20 - drone_peak) / 20)
bed_lv = os.path.join(SFX, "bed_lv.wav")
run(["ffmpeg", "-v", "error", "-y", "-i", bed, "-af", f"volume={bed_gain:.3f}",
     "-t", f"{T:.2f}", bed_lv])
print(f"bed drone zone {drone_peak:.1f}dB -> gain {bed_gain:.3f}", flush=True)

# Narration -> broadcast level
narr_list = os.path.join(SFX, "narr_list.txt")
with open(narr_list, "w") as f:
    for n, _ in CHUNKS:
        f.write(f"file '{os.path.join(NARR_DIR, n + '.mp3')}'\n")
narr_cat = os.path.join(SFX, "narr_cat.wav")
run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", narr_list,
     "-af", "aresample=44100,apad=whole_dur=1.0", narr_cat])
narr_norm = os.path.join(SFX, "narr_norm.wav")
run(["ffmpeg", "-v", "error", "-y", "-i", narr_cat,
     "-af", f"aresample=44100,adelay={int(LEAD*1000)}|{int(LEAD*1000)},apad=whole_dur={T:.2f},"
             "acompressor=threshold=-20dB:ratio=3:attack=10:release=150,"
             "equalizer=f=200:t=q:w=1:g=3,"  # extra low-end weight for trailer voice
             "loudnorm=I=-16:TP=-1.5:LRA=11",
     "-t", f"{T:.2f}", narr_norm])
print("narr_norm max:", maxvol(narr_norm, 8, 8), flush=True)

# Duck + final mix
mix = os.path.join(SFX, "mix.wav")
run(["ffmpeg", "-v", "error", "-y", "-i", bed_lv, "-i", narr_norm,
     "-filter_complex",
     "[0:a][1:a]sidechaincompress=threshold=0.03:ratio=5:attack=20:release=500[duck];"
     "[duck][1:a]amix=inputs=2:normalize=0,alimiter=limit=0.95,"
     "aformat=sample_rates=44100:channel_layouts=stereo",
     "-t", f"{T:.2f}", mix])
r = run(["ffmpeg", "-v", "info", "-i", mix, "-af", "volumedetect",
         "-vn", "-f", "null", "/dev/null"])
for line in r.stderr.splitlines():
    if "mean_volume" in line or "max_volume" in line:
        print("  mix " + line.split("] ")[-1], flush=True)

# 3. Video assembly ------------------------------------------------------------
print("== video assembly ==", flush=True)
seg_files = []
for i, ((kind, src, cn), sd) in enumerate(zip(SEGMENTS, seg_durs)):
    seg = os.path.join(SFX, f"seg_{i}.mp4")
    if kind == "slide":
        run(["ffmpeg", "-v", "error", "-y", "-loop", "1", "-i", os.path.join(HERE, src),
             "-vf", f"scale=1408:792,zoompan=z='1.0+0.08*on/{int(sd*30)}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={int(sd*30)}:s=1280x720:fps=30",
             "-t", f"{sd:.3f}", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
             "-pix_fmt", "yuv420p", seg])
    else:
        clip = os.path.join(OUT_DIR, CLIP_FILES[src])
        run(["ffmpeg", "-v", "error", "-y",
             "-stream_loop", "3", "-i", clip,
             "-vf", f"scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,"
                    f"fade=t=in:st=0:d=0.5,fade=t=out:st={sd-0.5:.3f}:d=0.5,"
                    f"fps=30,format=yuv420p",
             "-r", "30",
             "-t", f"{sd:.3f}", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
             "-an", seg])
    seg_files.append(seg)

x = seg_files[0]
for j in range(1, len(seg_files)):
    out = os.path.join(SFX, f"x_{j}.mp4")
    run(["ffmpeg", "-v", "error", "-y", "-i", x, "-i", seg_files[j],
         "-filter_complex", f"[0:v][1:v]xfade=transition=fade:duration={XF}:offset={starts[j]-XF:.3f}[v]",
         "-map", "[v]", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
         "-pix_fmt", "yuv420p", out])
    x = out

final = os.path.join(OUT_DIR, "aetherion-qai-kickstarter-video-v15.mp4")
run(["ffmpeg", "-v", "error", "-y", "-i", x, "-i", mix,
     "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", final])
run(["cp", final, os.path.join(OUT_DIR, "aetherion-qai-kickstarter-video.mp4")])
print("done:", final, f"{probe_dur(final):.1f}s", flush=True)
