#!/usr/bin/env python3
"""Assemble the pitch-deck video: slides + per-slide narration + music bed."""
import os, subprocess, json

BASE = os.path.dirname(os.path.abspath(__file__))
VID = os.path.join(BASE, "..")
N = 9
PAD = 1.0          # breathing room per slide
XFADE = 0.6        # crossfade duration
LEAD = 0.5         # narration starts 0.5s into each slide

def dur(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                        "-of", "csv=p=0", path], capture_output=True, text=True, check=True)
    return float(r.stdout.strip())

narr_durs = [dur(os.path.join(BASE, f"narr{i:02d}.mp3")) for i in range(1, N + 1)]
seg_durs = [d + PAD for d in narr_durs]
print("narr:", [round(d, 2) for d in narr_durs], "total", round(sum(narr_durs), 1))

# 1) per-slide segments with subtle push-in
seg_files = []
for i in range(1, N + 1):
    seg = os.path.join(BASE, f"dseg{i:02d}.mp4")
    frames = int(seg_durs[i - 1] * 30)
    subprocess.run([
        "ffmpeg", "-v", "error", "-y", "-loop", "1", "-i", os.path.join(BASE, f"slide{i:02d}.png"),
        "-vf", f"zoompan=z='min(1+0.0009*on,1.07)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s=1280x720:fps=30",
        "-t", f"{seg_durs[i-1]:.3f}", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "medium", seg],
        check=True)
    seg_files.append(seg)

# 2) xfade chain
inputs = []
for s in seg_files:
    inputs += ["-i", s]
fc = ""
# offsets: O_k = sum(seg_durs[:k+1]) - XFADE*(k+1)
off = 0.0
prev = "[0:v]"
for k in range(1, N):
    off = off + seg_durs[k - 1] - XFADE
    out = f"[x{k}]" if k < N - 1 else "[vout]"
    fc += f"{prev}[{k}:v]xfade=transition=fade:duration={XFADE}:offset={off:.3f}{out};"
    prev = out
total_vid = off + seg_durs[-1]
print("total video: %.2fs" % total_vid)
subprocess.run(["ffmpeg", "-v", "error", "-y", *inputs,
                "-filter_complex", fc.rstrip(";"),
                "-map", "[vout]", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "medium",
                os.path.join(BASE, "deck_video_only.mp4")], check=True)

# 3) narration track: chunks placed at slide starts + LEAD
starts = []
acc = 0.0
for k in range(N):
    starts.append(acc + LEAD)
    acc += seg_durs[k] - (XFADE if k < N - 1 else 0)
ainputs = []
afc = ""
for i in range(1, N + 1):
    ainputs += ["-i", os.path.join(BASE, f"narr{i:02d}.mp3")]
    ms = int(starts[i - 1] * 1000)
    afc += f"[{i-1}:a]adelay={ms}|{ms},apad=whole_dur={total_vid:.3f}[a{i-1}];"
afc += "".join(f"[a{i}]" for i in range(N)) + f"amix=inputs={N}:normalize=0[narr]"
subprocess.run(["ffmpeg", "-v", "error", "-y", *ainputs,
                "-filter_complex", afc,
                "-map", "[narr]", "-c:a", "aac", "-b:a", "160k",
                os.path.join(BASE, "deck_narr.m4a")], check=True)

# 4) final: video + narration + ducked music bed
subprocess.run([
    "ffmpeg", "-v", "error", "-y",
    "-i", os.path.join(BASE, "deck_video_only.mp4"),
    "-i", os.path.join(BASE, "deck_narr.m4a"),
    "-stream_loop", "-1", "-i", os.path.join(VID, "music-bed.wav"),
    "-filter_complex",
    f"[2:a]atrim=0:{total_vid:.3f},volume=0.32[bed];[1:a][bed]amix=inputs=2:normalize=0[mix]",
    "-map", "0:v", "-map", "[mix]",
    "-c:v", "copy", "-c:a", "aac", "-b:a", "160k",
    "-movflags", "+faststart", "-t", f"{total_vid:.3f}",
    os.path.join(VID, "aetherion-qai-kickstarter-video-v11.mp4")], check=True)
print("done")
