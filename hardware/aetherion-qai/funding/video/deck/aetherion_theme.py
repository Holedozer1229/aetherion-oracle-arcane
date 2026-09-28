#!/usr/bin/env python3
"""Aetherion Theme — original heroic cinematic composition (D minor, 96 BPM).

Sections: intro (0-10) -> theme A (10-42) -> theme B driving (42-74)
-> breakdown (74-90) -> finale (90-104).
Rendered with numpy to 16-bit WAV.
"""
import numpy as np, wave, os, sys

SR = 44100
BEAT = 0.625  # 96 BPM
OUT = sys.argv[1] if len(sys.argv) > 1 else "aetherion-theme.wav"
DUR = float(sys.argv[2]) if len(sys.argv) > 2 else 105.0

N = int(DUR * SR)
mix = np.zeros(N, dtype=np.float64)

def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12.0)

def _slice(t0, dur):
    i0 = int(t0 * SR)
    i1 = min(N, i0 + int(dur * SR))
    return i0, i1

def add_tone(t0, dur, freq, gain=0.2, attack=0.03, release=0.1,
             harmonics=(1.0, 0.35, 0.18, 0.09, 0.05), vibrato=0.0, vib_rate=5.5):
    i0, i1 = _slice(t0, dur)
    if i1 <= i0:
        return
    n = i1 - i0
    t = np.arange(n) / SR
    vib = 1.0 + vibrato * np.sin(2 * np.pi * vib_rate * t) * np.minimum(1, t / 0.3)
    sig = np.zeros(n)
    for k, h in enumerate(harmonics, start=1):
        if h == 0:
            continue
        sig += h * np.sin(2 * np.pi * k * freq * vib * t)
    a = min(int(attack * SR), n // 3)
    r = min(int(release * SR), n // 3)
    env = np.ones(n)
    if a > 0:
        env[:a] = np.linspace(0, 1, a)
    if r > 0:
        env[-r:] *= np.linspace(1, 0, r)
    mix[i0:i1] += gain * sig * env

def add_pad(t0, dur, midis, gain=0.10):
    for m in midis:
        add_tone(t0, dur, midi(m), gain=gain, attack=dur * 0.35, release=dur * 0.4,
                 harmonics=(1.0, 0.25, 0.1), vibrato=0.0015)

def add_bass(t0, dur, m, gain=0.22, pulse=0.3125):
    # pulsing 8th-note bass
    t = t0
    while t < t0 + dur - 0.05:
        add_tone(t, min(pulse * 0.95, t0 + dur - t), midi(m), gain=gain,
                 attack=0.01, release=0.05, harmonics=(1.0, 0.4, 0.15))
        t += pulse

def _noise(n):
    return np.random.default_rng(7).standard_normal(n)

def add_taiko(t0, gain=0.5):
    dur = 0.4
    i0, i1 = _slice(t0, dur)
    n = i1 - i0
    if n <= 0:
        return
    t = np.arange(n) / SR
    f = 75 - 35 * (t / dur)
    sig = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-9 * t)
    sig += 0.3 * _noise(n) * np.exp(-30 * t)
    mix[i0:i1] += gain * sig

def add_kick(t0, gain=0.35):
    dur = 0.16
    i0, i1 = _slice(t0, dur)
    n = i1 - i0
    if n <= 0:
        return
    t = np.arange(n) / SR
    f = 110 - 70 * (t / dur)
    mix[i0:i1] += gain * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-28 * t)

def add_snare(t0, gain=0.22):
    dur = 0.18
    i0, i1 = _slice(t0, dur)
    n = i1 - i0
    if n <= 0:
        return
    t = np.arange(n) / SR
    nz = _noise(n)
    # crude bandpass via diff of cumulative sums
    bp = np.convolve(nz, np.ones(24) / 24, mode="same") - np.convolve(nz, np.ones(4) / 4, mode="same")
    mix[i0:i1] += gain * bp * np.exp(-22 * t)

def add_boom(t0, gain=0.6, dur=1.6):
    i0, i1 = _slice(t0, dur)
    n = i1 - i0
    if n <= 0:
        return
    t = np.arange(n) / SR
    f = 58 - 30 * (t / dur)
    mix[i0:i1] += gain * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-3.2 * t)

def add_riser(t0, dur, gain=0.25):
    i0, i1 = _slice(t0, dur)
    n = i1 - i0
    if n <= 0:
        return
    t = np.arange(n) / SR
    nz = _noise(n)
    # rising amplitude + brightening via cumulative highpass-ish trick
    env = (t / dur) ** 2
    hp = nz - np.convolve(nz, np.ones(64) / 64, mode="same")
    mix[i0:i1] += gain * hp * env

def add_heartbeat(t0, dur, gain=0.4):
    t = t0
    while t < t0 + dur:
        add_tone(t, 0.22, 52, gain=gain, attack=0.005, release=0.12, harmonics=(1.0, 0.3))
        t += 1.0

def add_melody(t0, notes, gain=0.16, soft=False):
    harms = (1.0, 0.2, 0.08) if soft else (1.0, 0.45, 0.22, 0.1, 0.05)
    vib = 0.0 if soft else 0.003
    for off_b, dur_b, m in notes:
        add_tone(t0 + off_b * BEAT, dur_b * BEAT * 0.96, midi(m),
                 gain=gain, attack=0.04, release=0.12,
                 harmonics=harms, vibrato=vib)

# ---- harmony: Dm | Bb | F | C ----
CHORDS = {
    "Dm": ([62, 65, 69, 74], 38),
    "Bb": ([58, 62, 65, 70], 34),
    "F":  ([53, 57, 60, 65], 41),
    "C":  ([48, 55, 60, 64], 36),
    "Gm": ([55, 58, 62, 67], 43),
    "A":  ([57, 61, 64, 69], 45),
}
motifA = [(0,1,74),(1,1,77),(2,1,81),(3,1,79),(4,1,77),(5,1,76),(6,2,74)]
motifB = [(0,1,79),(1,1,81),(2,1,82),(3,1,81),(4,1,79),(5,1,77),(6,1,76),(7,1,74)]

# INTRO 0-10: Dm pad swell + soft motif
pad, bass = CHORDS["Dm"]
add_pad(0, 11, pad, gain=0.09)
add_melody(2.0, motifA, gain=0.07, soft=True)

# THEME A 10-42: Dm Bb F C, 8s each
t = 10.0
for ch in ["Dm", "Bb", "F", "C"]:
    pad, b = CHORDS[ch]
    add_pad(t, 8.5, pad, gain=0.10)
    add_bass(t, 8.0, b, gain=0.20)
    for k in range(8):
        add_taiko(t + k * 2 * BEAT, gain=0.30)
    t += 8.0
add_melody(10.0, motifA, gain=0.15)
add_melody(18.0, motifB, gain=0.15)
add_melody(27.0, motifA, gain=0.13)
add_boom(10.0, gain=0.35)

# THEME B 42-74: driving, add kick/snare
t = 42.0
for ch in ["Dm", "Bb", "Gm", "A"]:
    pad, b = CHORDS[ch]
    add_pad(t, 8.5, pad, gain=0.11)
    add_bass(t, 8.0, b, gain=0.24)
    for k in range(16):
        add_kick(t + k * BEAT, gain=0.22)
    for k in range(8):
        add_snare(t + (2 * k + 1) * BEAT, gain=0.13)
        add_taiko(t + k * 2 * BEAT, gain=0.28)
    t += 8.0
add_melody(42.0, motifA, gain=0.16)
add_melody(50.0, motifB, gain=0.16)
add_melody(58.5, motifA, gain=0.14)
add_boom(42.0, gain=0.35)

# BREAKDOWN 74-90: heartbeat + soft pad + sparse motif
pad, _ = CHORDS["Dm"]
add_pad(74, 17, pad, gain=0.08)
add_heartbeat(74, 15, gain=0.30)
add_melody(77.0, motifA[:4], gain=0.07, soft=True)

# FINALE 90-103: Dm Bb F C compressed, riser, final hit
add_riser(85.5, 4.5, gain=0.22)
t = 90.0
for ch in ["Dm", "Bb", "F", "C"]:
    pad, b = CHORDS[ch]
    add_pad(t, 3.6, pad, gain=0.12)
    add_bass(t, 3.25, b, gain=0.26)
    for k in range(6):
        add_kick(t + k * BEAT, gain=0.26)
        add_taiko(t + k * BEAT, gain=0.30)
    t += 3.25
add_melody(90.0, motifA, gain=0.17)
add_melody(95.0, motifB, gain=0.17)
add_boom(90.0, gain=0.4)
add_boom(101.0, gain=0.65, dur=2.5)
add_taiko(101.0, gain=0.5)

# master: gentle fade + normalize
fade = int(2.5 * SR)
mix[-fade:] *= np.linspace(1, 0, fade)
peak = np.max(np.abs(mix))
mix = mix / peak * 0.89
pcm = (mix * 32767).astype(np.int16)
stereo = np.stack([pcm, pcm], axis=1)
with wave.open(OUT, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(stereo.tobytes())
print(f"theme -> {OUT} ({DUR:.0f}s, peak {peak:.2f})")
