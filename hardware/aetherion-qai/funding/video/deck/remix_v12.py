#!/usr/bin/env python3
"""Remix v12 audio with correct gains.

Timing is derived from the actual narration mp3s (same math as build_video_v12.py),
so this stays correct across narration re-renders.
"""
import subprocess, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SFX = os.path.join(HERE, "sfx_v12")
NARR = os.path.join(HERE, "narr_v12")
OUT_DIR = os.path.dirname(HERE)
LEAD, TAIL, XF = 0.5, 1.0, 0.6
NAMES = ["01_title", "02_problem", "03_solution", "04_arch", "05_whynow",
         "06_ask", "07_budget", "08_vision", "09_cta"]


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        print("CMD FAILED:", " ".join(cmd[:5]), file=sys.stderr)
        print(r.stderr[-2000:], file=sys.stderr)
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


narr_durs = [probe_dur(os.path.join(NARR, n + ".mp3")) for n in NAMES]
seg_durs = [d + 1.0 for d in narr_durs]
starts, acc = [], LEAD
for sd in seg_durs:
    starts.append(acc)
    acc += sd - XF
T = acc + XF + TAIL
print(f"narr total {sum(narr_durs):.1f}s, T={T:.2f}s", flush=True)

# 1. Narration -> broadcast level ------------------------------------------------
narr_list = os.path.join(SFX, "narr_list.txt")
with open(narr_list, "w") as f:
    for n in NAMES:
        f.write(f"file '{os.path.join(NARR, n + '.mp3')}'\n")
narr_cat = os.path.join(SFX, "narr_cat.wav")
run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", narr_list,
     "-af", "aresample=44100,apad=whole_dur=1.0", narr_cat])
narr_norm = os.path.join(SFX, "narr_norm.wav")
run(["ffmpeg", "-v", "error", "-y", "-i", narr_cat,
     "-af", f"aresample=44100,adelay={int(LEAD*1000)}|{int(LEAD*1000)},apad=whole_dur={T:.2f},"
             "acompressor=threshold=-20dB:ratio=3:attack=10:release=150,"
             "loudnorm=I=-16:TP=-1.5:LRA=11",
     "-t", f"{T:.2f}", narr_norm])
print("narr_norm max:", maxvol(narr_norm, 8, 8), flush=True)

# 2. Bed: sum stems WITHOUT amix normalize, then set level ----------------------
drone_peak = maxvol(os.path.join(SFX, "drone.wav"), 10, 20)
bed_gain = 10 ** ((-21 - drone_peak) / 20)
print(f"drone peak {drone_peak:.1f} dB -> bed gain {bed_gain:.3f}", flush=True)

stems = [("drone.wav", 0), ("shimmer.wav", 0.1)]
for i in range(1, 9):
    stems.append((f"whoosh_{i}.wav", starts[i] - 0.45))
stems.append(("riser_0.wav", starts[5] - 3.5))
stems.append(("riser_1.wav", starts[8] - 3.5))
stems.append(("heart.wav", starts[5]))

inputs, fcs, labs = [], [], []
for k, (name, d_) in enumerate(stems):
    inputs += ["-i", os.path.join(SFX, name)]
    fcs.append(f"[{k}:a]adelay={int(max(d_,0)*1000)}|{int(max(d_,0)*1000)}[b{k}]")
    labs.append(f"[b{k}]")
bed = os.path.join(SFX, "bed2.wav")
run(["ffmpeg", "-v", "error", "-y"] + inputs +
    ["-filter_complex",
     ";".join(fcs) + ";" + "".join(labs) +
     f"amix=inputs={len(labs)}:normalize=0,volume={bed_gain:.3f},"
     f"alimiter=limit=0.9,apad=whole_dur={T:.2f}",
     "-t", f"{T:.2f}", bed])
print("bed max (drone zone):", maxvol(bed, 30, 10), flush=True)

# 3. Duck bed under narration ----------------------------------------------------
bed_duck = os.path.join(SFX, "bed_duck.wav")
run(["ffmpeg", "-v", "error", "-y", "-i", bed, "-i", narr_norm,
     "-filter_complex",
     "[0:a][1:a]sidechaincompress=threshold=0.03:ratio=5:attack=20:release=500[duck];"
     "[duck][1:a]amix=inputs=2:normalize=0,alimiter=limit=0.95,"
     "aformat=sample_rates=44100:channel_layouts=stereo",
     "-t", f"{T:.2f}", bed_duck])
print("final mix max (narration zone):", maxvol(bed_duck, 8, 8), flush=True)
print("final mix full:", flush=True)
r = run(["ffmpeg", "-v", "info", "-i", bed_duck, "-af", "volumedetect",
         "-vn", "-f", "null", "/dev/null"])
for line in r.stderr.splitlines():
    if "volume" in line:
        print("  " + line.split("] ")[-1], flush=True)

# 4. Mux with the assembled video -----------------------------------------------
final = os.path.join(OUT_DIR, "aetherion-qai-kickstarter-video-v12.mp4")
run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(SFX, "x_8.mp4"), "-i", bed_duck,
     "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", final])
run(["cp", final, os.path.join(OUT_DIR, "aetherion-qai-kickstarter-video.mp4")])
print("done:", final, f"{probe_dur(final):.1f}s", flush=True)
