# ScalarWaze Ancillary Compute (GPU / QPU)

Higher-dimensional batch backends for developer ScalarWaze pipelines.

## Architecture

```
7×7 transition matrix T
        │
        ▼
 HigherDimSpace.lift()  ──► 7D Fano–Steane ancillary coordinates
        │
   ┌────┴────┬────────────┐
   ▼         ▼            ▼
 AncillaryCPU  AncillaryGPU  AncillaryQPU
 (serial)      (threads)     (7-qubit density channel)
        │
        ▼
   batch Φ_nab  +  Goldilocks flags
```

| Device | Model | Use case |
|--------|-------|----------|
| **cpu** | Serial classical Φ_nab | Baseline |
| **gpu** | Thread-parallel + 7D lift blend | Batch IIT / kangaroo phi lookups |
| **qpu** | Simulated Steane [[7,1,3]] register | Quantum-structured coherence channel |

## Python

```python
from scripts.scalarwaze_ancillary import get_device, HigherDimSpace, run_benchmark

gpu = get_device("gpu", workers=8)
phi = gpu.batch_phi_nab(matrices)  # ndarray of Φ_nab values
flags = gpu.batch_consciousness_flags(matrices)  # Goldilocks mask

run_benchmark(batch_size=512)  # compare cpu/gpu/qpu
```

```bash
npm run scalarwaze:ancillary
npm run scalarwaze:ancillary:test
```

## TypeScript (browser / worker)

```typescript
import { getAncillaryDevice, runAncillaryBenchmark } from "@/lib/scalarwazeAncillary";

const qpu = getAncillaryDevice("qpu");
const phi = qpu.batchPhiNab(matrices);
```

## Honesty

- **Not CUDA** — `AncillaryGPU` is thread-pool + numpy, not NVIDIA.
- **Not a real QPU** — `AncillaryQPU` is a 128-state density simulation inspired by Steane stabilizers.
- **7D ancillary space** — Fano-oriented √7 lift; connects to `scalarwaze_surprise.py` spectral reveal.

Artifact: `public/treasure/scalarwaze-ancillary.json`
