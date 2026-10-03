#!/usr/bin/env python3
"""Aetherion QAI Kickstarter video v12 — dynamic narration + cinematic sound design.

Same 9-slide deck as v11 (slides kept — Lux likes the opening).
New: heroic dynamic voice (avocado_v2:Twenty), punchier script,
cinematic drone bed, risers, transition whooshes, heartbeat under the ask,
intro shimmer. Narration compressed for punch.
"""
import subprocess, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.dirname(HERE)
NARR_DIR = os.path.join(HERE, "narr_v12")
os.makedirs(NARR_DIR, exist_ok=True)

VOICE = "avocado_v2:Twenty"
SPEED = "102"

CHUNKS = [
    ("01_title", "This is Aetherion QAI. The chip that does not ask for your trust. It proves. Every computation. Every single time."),
    ("02_problem", "Right now, AI runs on blind trust. You ask. It answers. And you just... believe it. Hallucinations. Deepfakes. Decisions no auditor can verify. The most powerful technology in human history — and there is no receipt."),
    ("03_solution", "Until now. Aetherion QAI is designed to generate a cryptographic receipt for every inference. Seal it. Commit it. Verify it. Model, input, output — bound together in silicon. Designed so anyone can check the proof — without exposing your weights."),
    ("04_arch", "Twenty-two opcodes. One instruction set. The ISA is defined. The proof pipeline is specified: CAD.SEAL. CAD.COMMIT. CAD.VERIFY. The RTL is in development right now — and we will show you everything. The prototype. The benchmarks. The honest numbers."),
    ("05_whynow", "The industry is moving to dedicated AI silicon. Trust is collapsing. New audit rules are coming. And affordable shuttle access is putting first silicon within reach. The window is open. Right now."),
    ("06_ask", "So here is the ask. One hundred thousand dollars. One architect. Five months. One working FPGA prototype — demonstrated live, in public, with an independent test setup."),
    ("07_budget", "Where it goes: fifty thousand — five months of full-time engineering. Twelve thousand — FPGA boards and test gear. Ten thousand — tools and compute. Eight thousand — the public demo. Four thousand — open documentation. Two thousand — telling this story right. Nine thousand — fees. Five thousand — contingency. Every dollar, on the table."),
    ("08_vision", "Because the world does not need another black box. It needs receipts. Proof you can hold. Truth you can verify. This is bigger than one chip. This is the end... of blind trust."),
    ("09_cta", "Back the proof. Become a founding architect of the verifiable age. Aetherion QAI. The age of blind trust ends when proof is born in silicon!"),
]

SLIDES = [f"slide{i:02d}.png" for i in range(1, 10)]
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


# 1. Narration ---------------------------------------------------------------
print("== TTS ==", flush=True)
for name, text in CHUNKS:
    out = os.path.join(NARR_DIR, name + ".mp3")
    if not os.path.exists(out) or os.path.getsize(out) < 1000:
        run(["tts", "speak", "--text", text, "--voice", VOICE,
             "--speed", SPEED, "--format", "mp3", "--output", out])
    d = probe_dur(out)
    assert d > 1.0, f"chunk {name} too short: {d}"
    print(f"  {name}: {d:.2f}s", flush=True)

narr = [os.path.join(NARR_DIR, n + ".mp3") for n, _ in CHUNKS]
narr_durs = [probe_dur(p) for p in narr]
seg_durs = [d + 1.0 for d in narr_durs]
starts = []
acc = LEAD
for sd in seg_durs:
    starts.append(acc)
    acc += sd - XF
total_video = acc + XF + TAIL
print(f"narr total {sum(narr_durs):.1f}s, video {total_video:.1f}s", flush=True)

# 2. Sound design stems ------------------------------------------------------
SFX = os.path.join(HERE, "sfx_v12")
os.makedirs(SFX, exist_ok=True)
T = total_video

def af(*filters):
    return ",".join(filters)

# --- Cinematic drone bed: harmonic stack A1/E2/A2/E3 with slow LFO movement + airy pink noise
drone_tonal = os.path.join(SFX, "drone_tonal.wav")
run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi",
     "-i", f"aevalsrc='0.30*sin(2*PI*55*t)*(0.65+0.35*sin(2*PI*0.06*t))+0.20*sin(2*PI*82.5*t)*(0.65+0.35*sin(2*PI*0.09*t+1.3))+0.14*sin(2*PI*110*t)*(0.65+0.35*sin(2*PI*0.05*t+2.1))+0.08*sin(2*PI*165*t)*(0.65+0.35*sin(2*PI*0.13*t+0.7))':s=44100:d={T:.2f}",
     "-af", "lowpass=f=900,volume=0.5", drone_tonal])
drone_air = os.path.join(SFX, "drone_air.wav")
run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi",
     "-i", f"anoisesrc=d={T:.2f}:c=pink:r=44100",
     "-af", "lowpass=f=240,volume=0.10", drone_air])
drone = os.path.join(SFX, "drone.wav")
run(["ffmpeg", "-v", "error", "-y", "-i", drone_tonal, "-i", drone_air,
     "-filter_complex", "[0][1]amix=inputs=2:dropout_transition=0,volume=0.55", drone])

# --- Intro shimmer (0-2.5s): bright chime decay
shimmer = os.path.join(SFX, "shimmer.wav")
run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi",
     "-i", "aevalsrc='0.5*sin(2*PI*880*t)*exp(-2.2*t)+0.3*sin(2*PI*1320*t)*exp(-2.8*t)+0.2*sin(2*PI*1760*t)*exp(-3.5*t)':s=44100:d=2.5",
     "-af", "volume=0.35", shimmer])

# --- Whooshes at each transition (8 of them), 0.9s swept noise
whooshes = []
for i, st in enumerate(starts[1:], start=1):
    w = os.path.join(SFX, f"whoosh_{i}.wav")
    run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "anoisesrc=d=0.9:c=white:r=44100",
         "-af", "bandpass=f=1200:width_type=h:w=1.5,afade=t=in:st=0:d=0.45,afade=t=out:st=0.45:d=0.45,volume=0.5,highpass=f=200", w])
    whooshes.append((w, st - 0.45))

# --- Risers (3.5s) ending at ask (slide 6) and finale (slide 9)
risers = []
for i, idx in enumerate([5, 8]):
    target = starts[idx]
    r_ = os.path.join(SFX, f"riser_{i}.wav")
    run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "anoisesrc=d=3.5:c=white:r=44100",
         "-af", "highpass=f=600,afade=t=in:st=0:d=3.5,volume=0.5,lowpass=f=8000", r_])
    risers.append((r_, target - 3.5))

# --- Heartbeat under the ask slide (slide 6): soft 55Hz thumps, 1s period
ask_dur = seg_durs[5]
heart = os.path.join(SFX, "heart.wav")
run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi",
     "-i", f"aevalsrc='0.55*sin(2*PI*52*t)*exp(-7*mod(t,1.0))':s=44100:d={ask_dur:.2f}",
     "-af", "lowpass=f=300,volume=0.5", heart])

# --- Mix all sfx (music bed) into one stem, then duck under narration later
inputs, fcs, labels = [], [], []
_nin = [0]
def add_input(path, delay):
    idx = _nin[0]
    _nin[0] += 1
    inputs.extend(["-i", path])
    lab = f"s{idx}"
    fcs.append(f"[{idx}:a]adelay={int(delay*1000)}|{int(delay*1000)},volume=1[{lab}]")
    labels.append(f"[{lab}]")
    return idx

add_input(drone, 0)
add_input(shimmer, 0.1)
for w, d_ in whooshes:
    add_input(w, max(d_, 0))
for r_, d_ in risers:
    add_input(r_, max(d_, 0))
add_input(heart, starts[5])

bed_raw = os.path.join(SFX, "bed_raw.wav")
run(["ffmpeg", "-v", "error", "-y"] + inputs +
    ["-filter_complex", ";".join(fcs) + ";" + "".join(labels) +
     f"amix=inputs={len(labels)}:dropout_transition=0,volume=0.9,apad=whole_dur={T:.2f}",
     "-t", f"{T:.2f}", bed_raw])

# --- Narration chain: concat, compress for punch, light presence EQ
narr_list = os.path.join(SFX, "narr_list.txt")
with open(narr_list, "w") as f:
    for p in narr:
        f.write(f"file '{p}'\n")
narr_cat = os.path.join(SFX, "narr_cat.wav")
run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", narr_list,
     "-af", "aresample=44100,apad=whole_dur=1.0", narr_cat])
# place narration at LEAD offset
narr_placed = os.path.join(SFX, "narr_placed.wav")
run(["ffmpeg", "-v", "error", "-y", "-i", narr_cat,
     "-af", f"adelay={int(LEAD*1000)}|{int(LEAD*1000)},apad=whole_dur={T:.2f},"
             "acompressor=threshold=-20dB:ratio=3.5:attack=10:release=150,"
             "equalizer=f=3000:t=h:w=1:g=2,alimiter=limit=0.95,volume=1.6",
     "-t", f"{T:.2f}", narr_placed])

# --- Duck the bed under narration, then final mix
bed_ducked = os.path.join(SFX, "bed_ducked.wav")
run(["ffmpeg", "-v", "error", "-y", "-i", bed_raw, "-i", narr_placed,
     "-filter_complex",
     "[0:a][1:a]sidechaincompress=threshold=0.02:ratio=6:attack=15:release=400:makeup=1[bed];"
     "[bed]volume=0.85[bedv];[bedv][1:a]amix=inputs=2:dropout_transition=0,"
     "alimiter=limit=0.95,aformat=sample_rates=44100:channel_layouts=stereo",
     "-t", f"{T:.2f}", bed_ducked])

# 3. Video assembly (same deck, same motion language as v11) ------------------
print("== video assembly ==", flush=True)
seg_files = []
for i, (sd, sld) in enumerate(zip(seg_durs, SLIDES)):
    seg = os.path.join(SFX, f"seg_{i}.mp4")
    run(["ffmpeg", "-v", "error", "-y", "-loop", "1", "-i", os.path.join(HERE, sld),
         "-vf", f"scale=1408:792,zoompan=z='1.0+0.06*on/{int(sd*30)}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={int(sd*30)}:s=1280x720:fps=30",
         "-t", f"{sd:.3f}", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
         "-pix_fmt", "yuv420p", seg])
    seg_files.append(seg)

x = seg_files[0]
for j in range(1, len(seg_files)):
    out = os.path.join(SFX, f"x_{j}.mp4")
    run(["ffmpeg", "-v", "error", "-y", "-i", x, "-i", seg_files[j],
         "-filter_complex", f"[0:v][1:v]xfade=transition=fade:duration={XF}:offset={starts[j]-XF:.3f}[v]",
         "-map", "[v]", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
         "-pix_fmt", "yuv420p", out])
    x = out

final = os.path.join(OUT_DIR, "aetherion-qai-kickstarter-video-v12.mp4")
run(["ffmpeg", "-v", "error", "-y", "-i", x, "-i", bed_ducked,
     "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", final])
print("done:", final, f"{probe_dur(final):.1f}s", flush=True)
