#!/usr/bin/env python3
"""v16 final polish: timed SRT captions + embedded mov_text track (no re-encode)."""
import subprocess, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)
V15 = os.path.join(OUT, "aetherion-qai-kickstarter-video-v15.mp4")
V16 = os.path.join(OUT, "aetherion-qai-kickstarter-video-v16.mp4")
SRT = os.path.join(OUT, "aetherion-qai-kickstarter-video-v16.srt")
THUMB = os.path.join(OUT, "aetherion-qai-kickstarter-video-v16-thumbnail.jpg")

NARR = os.path.join(HERE, "narr_v13")
CHUNKS = [
    ("01_cold_open", "In a world... run by machines...\nno one can verify."),
    ("02_hero", "Every answer you get...\nis a leap of faith."),
    ("03_title", "This is Aetherion QAI.\nThe chip that does not ask for your trust. It proves."),
    ("04_problem", "Deepfakes. Hallucinations.\nMillion-dollar decisions... with no receipt.\nThe most powerful technology in human history \u2014\nand nothing to prove what it did."),
    ("05_turn", "Until one engineer...\nsaid: no more."),
    ("06_solution", "Aetherion QAI is designed to generate\na cryptographic receipt for every inference \u2014\nthrough the Caduceus pipeline.\nSeal it. Commit it. Verify it."),
    ("07_arch", "Twenty-two CAD opcodes. Eight axioms. One braid.\nSpecified, documented, and being built...\nblock by block."),
    ("08_forge", "Designed in the open.\nBuilt to be proven in public. No fairy tales."),
    ("09_whynow", "Trust is collapsing. Audit rules are arriving.\nThe window is open... right now."),
    ("10_ask", "One hundred thousand dollars. One architect.\nFive months. One working prototype \u2014\ndemonstrated live, in public."),
    ("11_budget", "One hundred thousand dollars.\nFifty thousand funds one engineer,\nfull-time, for five months.\nThe rest: hardware, tools, and the public demo.\nEvery dollar... on the table."),
    ("12_logo", "Aetherion QAI."),
    ("cta_a", "Back the proof.\nBecome a founding architect of a verifiable future."),
    ("cta_b", "The age of blind trust... ends now."),
]
# durations in chunk order; cta has a 0.7s pause between halves
DURS = [5.376, 3.072, 5.664, 11.544, 3.384, 11.040, 13.080, 4.584,
        5.952, 7.176, 14.928, 1.968, 5.832, 0.7, 3.288]
NAMES = [c[0] for c in CHUNKS[:12]] + ["cta_a", "pause", "cta_b"]

def ts(sec):
    ms = int(round(sec * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"

def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        print("FAILED:", " ".join(cmd[:8])); print(r.stderr[-2000:]); sys.exit(1)
    return r

# build SRT: narration concatenated with 0.5s lead, back-to-back
t = 0.5
entries, n = [], 1
dur_iter = iter(DURS)
text_iter = iter(CHUNKS)
for name in NAMES:
    d = next(dur_iter)
    if name == "pause":
        t += d
        continue
    _, text = next(text_iter)
    # shave 120ms off each end to avoid edge clipping
    entries.append(f"{n}\n{ts(t+0.12)} --> {ts(t+d-0.06)}\n{text}\n")
    n += 1
    t += d
with open(SRT, "w") as f:
    f.write("\n".join(entries))
print(f"SRT: {len(entries)} entries, {t:.1f}s span -> {SRT}")

# mux v16: copy video+audio, add mov_text subtitles
run(["ffmpeg", "-v", "error", "-y", "-i", V15, "-i", SRT,
     "-map", "0:v", "-map", "0:a", "-map", "1",
     "-c:v", "copy", "-c:a", "copy", "-c:s", "mov_text",
     "-metadata:s:s:0", "language=eng",
     "-metadata", "title=Aetherion QAI: The Chip That Proves What AI Computed (v16 final)",
     V16])
print("v16 muxed:", V16, os.path.getsize(V16), "bytes")

# thumbnail: title card segment (seg index 2) + 1.5s
LEAD, XF = 0.5, 0.6
starts, acc = [], LEAD
for d in DURS[:12]:
    starts.append(acc); acc += d + 1.0 - XF
thumb_t = starts[2] + 1.5
run(["ffmpeg", "-v", "error", "-y", "-ss", f"{thumb_t:.2f}", "-i", V16,
     "-frames:v", "1", "-q:v", "3", THUMB])
print(f"thumbnail @ {thumb_t:.1f}s -> {THUMB}")

# QA frames
qa_dir = os.path.join(OUT, "qa_v16")
os.makedirs(qa_dir, exist_ok=True)
for q in [5, 30, 60, 90]:
    run(["ffmpeg", "-v", "error", "-y", "-ss", str(q), "-i", V16,
         "-frames:v", "1", "-q:v", "4", os.path.join(qa_dir, f"qa_{q}s.jpg")])
print("QA frames ->", qa_dir)

# verify streams
r = run(["ffprobe", "-v", "error", "-show_entries",
         "stream=index,codec_name,codec_type,width,height",
         "-of", "csv", V16])
print(r.stdout)
