# Caduceus Verifiable Harmonic Adapter v1

This adapter composes existing project modules; it does not fork or replace the Caduceus engine.

## Existing engines reused
- `src/lib/quantumCaduceus.ts`: deterministic twin-staff `reflect()` and `RIEMANN_ZEROS_128`.
- `src/lib/caduceusLexicon.ts`: Sphinx synonym pillar and Anubis antonym pillar.
- `src/lib/iChingEngine.ts`: canonical 64-hexagram data (`HEXAGRAMS_MAP`).
- Existing Riemann ordinate table is referenced as data, not treated as a proof of RH.

## Four-symbol kernel semantics
The grammar is exactly `{-1, 0, +1, 3}`.
- `-1, 0, +1` are scalar trit values.
- `3` is a macro token that expands to the ordered vector `[-1, 0, +1]`.
- The macro is not numeric three and must never be passed to balanced-ternary arithmetic as a scalar.

The existing hardware balanced ternary core remains {-1,0,+1}; this adapter adds a higher-level macro grammar without changing hardware semantics.

## Phonetic harmonic transform
The adapter combines phoneme tokens from both lexicons into eight deterministic bins and applies an 8-point fixed-point DFT with a versioned integer twiddle table. This is a reproducible harmonic feature transform inspired by Fourier/QFT notation. It is **not** a physical quantum Fourier transform, quantum hardware execution, or evidence of a physical phenomenon.

## I Ching determinism
The adapter derives six coin-equivalent values (6/7/8/9) from SHA-256 bytes of normalized input, expanded kernel, and Caduceus reflection axis. This avoids `Math.random()` and makes the output replayable. It is a deterministic computational mapping, not a claim of supernatural prediction.

## Riemann-zero boundary
The result includes the selected index and integer-scaled ordinate from the existing `RIEMANN_ZEROS_128` table. The table is a spectral reference. It does not establish a new zero, operator identity, or the Riemann Hypothesis.

## Output and verification
`computeCaduceusHarmonic({ text, kernel, higherSeed, lowerSeed })` returns:
- both lexicon pillar phoneme outputs and synonym/antonym rings,
- the existing Caduceus twin-staff reflection summary,
- deterministic I Ching primary/transformed hexagrams,
- fixed-point 8-bin harmonic spectrum,
- explicit kernel expansion,
- Riemann reference index/ordinate,
- SHA-256 commitment of the canonical result.

Non-integer measurements are quantized to millionths before commitment. The result is suitable for an AVTA evidence envelope, but this module itself does not sign, anchor, or write to EXCAL.

## Example
```ts
import { computeCaduceusHarmonic } from "./caduceusVerifiableHarmonic";

const result = computeCaduceusHarmonic({
  text: "Aetherion truth",
  kernel: [-1, 0, 1, 3],
});
console.log(result.resultSha256, result.iching, result.phoneticHarmonic.spectrum);
```
