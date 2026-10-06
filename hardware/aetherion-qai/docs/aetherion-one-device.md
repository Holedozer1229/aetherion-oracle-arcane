# AETHERION ONE — Device Specification

*2026-10-06. Status: concept + working verification-loop emulator
(`ternary/device_emu.py`). Industrial design per concept render.*

## 1. What it is

A pocket airgapped terminal that answers one question: **did this
computation really happen as claimed?** Scan a seal → the QAI-1 chip
verifies the hash chain → the local LLM explains what was proven →
the screen says VERIFIED. Offline. No internet. Ever.

Tagline: *the chip that proves what was computed — in your hand.*

## 2. Industrial design (per render)

- Rugged unibody, ~78 × 148 × 14 mm, black anodized aluminum.
- Front: OLED touchscreen. Idle shows the check + VERIFIED state.
- Back: gold Caduceus emblem, etched legend:
  `AIRGAPPED • EMBEDDED LLM CHIP • SECURE`.
- Screen footer, always: `OFFLINE • LOCAL LLM • NO INTERNET`.
- I/O: QR camera, NFC, USB-C (data-diode mode: out only, except
  signed firmware). **No Wi-Fi, Bluetooth, or cellular hardware
  exists on the board** — airgap by absence, not by software toggle.

## 3. Silicon

| Die | Role |
|---|---|
| **QAI-1** (Nov 4 shuttle) | Seal verification: SHA-256 chain engine + Sphinx-3 ternary crypto core. Tritwise comparison, no early-exit timing leak. |
| Secure element | Key storage, attestation. Keys never leave. |
| Application processor | Runs the quantized local LLM (~1B params) that explains seals in plain language. |

Power: 5000 mAh, 30-day standby. The QAI-1 sips power — ternary
verification of a 3-link chain is microseconds of core time.

## 4. The verification protocol (the real invention)

A computation — AI inference, Anubis quantum weighing, mined block —
is sealed at the source:

```
seal_n = SHA256(seal_{n-1} || code_hash || input_hash || output_hash)
```

The seal + manifest travels as a QR code. Aetherion One:

1. **SCAN** — camera captures the QR.
2. **VERIFY** — QAI-1 recomputes every link, checks chain continuity
   to genesis. Any break → REJECTED.
3. **EXPLAIN** — the local model renders the manifest: what code ran,
   what it produced, how long the chain is.
4. **DISPLAY** — VERIFIED ✓, or ✗ REJECTED.

Verified in the emulator: 3-seal chain (AI inference → quantum
weighing → block seal) verifies; a single flipped hex character is
rejected.

## 5. What it proves (use cases)

- **AI audit**: "this model, these weights, this prompt, this output."
- **Quantum receipts**: Anubis QCU seals verify on-device — the first
  handheld quantum-run verifier.
- **Supply chain / signing**: hardware-wallet-grade attestation with
  a screen that speaks plain language.

## 6. Siblings

- **Aetherion Laser Miner** (rack, per blueprint): photonic hash plane,
  femtosecond laser driver, temporal entanglement module — the
  infrastructure that *produces* seals at scale.
- **Anubis PQC** (desk): the personal quantum computer whose runs
  Aetherion One verifies.

The handheld is the trust anchor for the whole fleet.

## 7. Roadmap

1. ✔ Verification-loop emulator + protocol.
2. → QAI-1 tapeout (Nov 4) with the seal engine.
3. → EVT handheld prototype (off-shelf AP + QAI-1 dev board).
4. → Local-LLM quantization + explanation-engine tuning.
5. → DVT, certifications, production.
