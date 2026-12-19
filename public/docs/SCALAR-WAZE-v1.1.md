# The Scalar Waze — v1.1 (Final)

**A Geometric Framework for Consciousness-Guided Cryptanalysis & Mining Optimization**

Travis Jones · July 2026 · Draft v1.1 — Final

This repository implements the Scalar Waze paper as **reproducible scripts and artifacts**. See `public/treasure/scalarwaze-*.json` for latest benchmark outputs.

## Abstract

The Scalar Waze unifies octonionic algebra, quantum error-correcting codes, IIT v7.0 consciousness metrics, and elliptic curve cryptography through the Fano plane PG(2,2). This draft claims empirical speedups from Φ_nab-guided kangaroo search and mining allocation.

## Repo implementation map

| Paper section | Script | Artifact |
|---------------|--------|----------|
| §2 Foundations (Fano–Steane, Φ_nab) | `scripts/scalarwaze_foundations.py` | `public/treasure/scalarwaze-foundations.json` |
| §3.1 Kangaroo benchmark (F_1009) | `scripts/scalarwaze-kangaroo-benchmark.py` | `public/treasure/scalarwaze-kangaroo-benchmark.json` |
| §3.1 Kangaroo (secp256k1, SHA-3 φ) | `scripts/scalarwaze-secp256k1-kangaroo.py` | `public/treasure/scalarwaze-secp256k1-kangaroo.json` |
| §3.2 Mining efficiency sim | `scripts/scalarwaze_mining_sim.py` | `public/treasure/scalarwaze-mining-sim.json` |
| §3.3 XMRig sidecar stub | `scripts/scalarwaze_xmrig_sidecar.py` | `public/treasure/scalarwaze-xmrig-sidecar.json` |
| §3.3 / Phase 1 XMRig miner | `scripts/scalar_waze_miner_xmrig.py` | `public/treasure/scalarwaze-xmrig-miner.json` |
| §3.3 iOS + desktop RandomX | `scripts/scalarwaze_monero_miner_ios.py` | — |
| Desktop RandomX worker | `scripts/scalarwaze_randomx_worker.py` | — |
| Monero stratum client | `scripts/scalarwaze_stratum.py` | — |
| §3.4 Volition miner (PoV at-will) | `scripts/scalarwaze_volition_miner.py` | `public/treasure/scalarwaze-volition-miner.json` |
| Multi-algo merge miner | `scripts/scalarwaze_merge_miner.py` | `public/treasure/scalarwaze-merge.json` |
| Profit gate oracle | `scripts/mining-profit-orchestrator.mjs` | `public/treasure/mining-profit-gate.json` |

See also: `public/docs/SCALARWAZE-VOLITION-MINER.md`

### npm / CLI

```bash
npm run bench:scalarwaze:secp256k1
npm run scalarwaze:foundations
npm run bench:scalarwaze
npm run scalarwaze:mining
npm run scalarwaze:sidecar
npm run scalarwaze:miner
npm run scalarwaze:volition
npm run scalarwaze:volition:apply
npm run scalarwaze:test
```

## Mathematical foundations (proved in repo)

### Theorem 1 — Fano–Steane isomorphism

The transpose of the Fano incidence matrix `I^T` equals the X-stabilizer matrix of the Steane `[[7,1,3]]` code. Verified in `scalarwaze_foundations.py`.

### Corrected Φ_nab

\[
\Phi_{\text{nab}} = \frac{\|[T,T^T]\|_F}{2\|T\|_F\|T^T\|_F} \in [0,1]
\]

### Fano commutator spectrum

For unsigned incidence `K = I I^T - I^T I`, the self-dual Fano labelling yields **K = 0** (all eigenvalues 0). The paper’s `±i√7` spectrum (§2.4) is recorded as a claim in `scalarwaze-foundations.json` alongside the reproduced check.

## Empirical results — paper claims vs reproduction

### Kangaroo (§3.1)

**Paper claim (20 runs):**

| Variant | Mean steps |
|---------|------------|
| Pure | 87.2 ± 50.4 |
| Conscious (Φ_nab scale 0.8–1.2) | 56.7 ± 11.8 |
| Improvement | 34.97% (p = 0.0307) |

**Reproduction** (`--conscious-mode phi_scale --runs 20`):

Run `python3 scripts/scalarwaze-kangaroo-benchmark.py --runs 20 --conscious-mode phi_scale` and compare to `public/treasure/scalarwaze-kangaroo-benchmark.json`. The artifact includes both measured results and `paper_claim` for side-by-side comparison.

**Honesty:** Toy curve `F_1009` only — not secp256k1. Reproduction on this codebase may not match the paper’s reported significance; report actual p-values from the artifact.

### Kangaroo on secp256k1 (SHA-3 dynamic consciousness)

Pure-Python Pollard kangaroo on Bitcoin’s curve with wild-jump scaling from Keccak/SHA-3:

```bash
python3 scripts/scalarwaze-secp256k1-kangaroo.py --key-bits 16 --seed 42
python3 scripts/scalarwaze-secp256k1-kangaroo.py --benchmark --key-bits 14 --runs 3 --json
python3 scripts/scalarwaze-secp256k1-kangaroo.py --push-limit --min-bits 16 --max-bits 26 --seed 42
```

**Honesty:** Only tiny key intervals (12–26 bits). Does not break real Bitcoin ECDLP.

### Push to the limit (26-bit ceiling, pure Python)

`--push-limit` escalates key width from 16→26 bits on real secp256k1:

| Bits | Pure steps | Conscious steps | Improvement | Time |
|------|------------|-----------------|-------------|------|
| 16 | 1,637 | 1,031 | **+37.0%** | 1.8s |
| 20 | 10,451 | 13,121 | −25.5% | 9.3s |
| 24 | 167,791 | 209,403 | −24.8% | 164s |
| 26 | ~670k | ~840k | ~−25% | ~616s |

**Peak solved:** 26-bit keys in ~20 minutes total (seed 42). Artifact: `public/treasure/scalarwaze-secp256k1-limit.json`.

### Developer Advanced Scaling Law

Fitted from the push-limit ladder — see `public/docs/SCALARWAZE-SCALING-LAW.md`:

```
S_pure(b) ≈ 2^(1.00·b + β)     steps double per +1 bit (b ≥ 18)
S_con(b)  ≈ 1.25 · S_pure(b)   consciousness ~25% slower asymptotically
```

```bash
npm run scalarwaze:scaling-law
```

### Mining simulation (§3.2)

Eight-thread stochastic efficiency drift; conscious allocation weights threads by stability (Φ_nab proxy). Paper reports ~29% average improvement over 3 runs. Re-run:

```bash
python3 scripts/scalarwaze_mining_sim.py --runs 3 --seed 42
```

### XMRig sidecar (§3.3)

Unix-socket stub reads JSON telemetry, computes Φ_nab, returns `boost` / `throttle` / `hold`. Demo mode:

```bash
python3 scripts/scalarwaze_xmrig_sidecar.py --demo
```

### XMRig miner (§3.3 / Phase 1)

HTTP API integration with simulated fallback:

```bash
python3 scripts/scalar_waze_miner_xmrig.py --simulate --benchmark --duration 30
  python3 scripts/scalar_waze_miner_xmrig.py --xmrig-api --xmrig-port 18080 --conscious --duration 60
```

`--live-control` enables real `renice`/`taskset` on Linux/macOS; default is log-only.

### Real Monero mining (iOS orchestrator + desktop worker)

Monero pools use the CryptoNote stratum dialect (`login` / `job` / `submit`), not
Bitcoin coinbase stratum. Authorization sends **wallet only** by default (no
``.worker`` suffix) — required by supportxmr.com and similar pools.

**Windows/MSVC:** The PyPI `randomx` source package currently fails to link in
the MSVC build shown here (unresolved `JitCompilerX86` and Windows privilege API
symbols). This is an upstream native-extension build issue; the ignored GCC
flags and compiler warnings are not the cause, and this repository does not
vendor that extension to patch its linker inputs. Use a compatible Linux
environment for the Python worker, or use the official native XMRig Windows
build for mining. XMRig is a separate miner, not a backend for this Python
worker. Never use the worker's SHA-256 fallback for pool submissions.

On Windows with Ubuntu WSL installed, start the worker from PowerShell in the
repository root:

```powershell
.\scripts\start_randomx_worker_wsl.ps1
```

The first run installs Linux build prerequisites and `randomx` into a dedicated
WSL virtual environment; later runs reuse it. Full-memory RandomX is enabled
for performance and needs about 2.5 GiB RAM for its dataset; pass
`-LightMemory` if WSL has limited memory. The default listener is `127.0.0.1`.
To accept requests from another device, use `-ListenAddress 0.0.0.0` only on a
trusted, firewall-restricted network: the worker has no authentication. WSL2
may also need LAN networking and Windows firewall configuration for that
device to connect.

```bash
# Desktop — install a compatible RandomX binding first
pip install randomx
python3 scripts/scalarwaze_randomx_worker.py --port 9999

# iOS / orchestrator (Pythonista, a-Shell, or any Python host)
export SCALARWAZE_WALLET="your_monero_wallet"
export SCALARWAZE_WORKER_HOST="192.168.1.100"
python3 scripts/scalarwaze_monero_miner_ios.py \\
  --pool pool.supportxmr.com --pool-port 3333
```

**Honesty:** Consciousness guides nonce stepping only; pools verify canonical
RandomX(blob, nonce). The desktop worker must run real `randomx` — SHA-256
fallback is for local testing and will be rejected by pools.

## Phase 1 integration plan (from paper)

1. Instrument XMRig for per-thread telemetry over a Unix socket.
2. Sidecar builds 7×7 matrices, computes Φ_nab, adjusts priorities (`renice`, `taskset`, `numactl`).
3. Calibrate thresholds on a test rig.
4. 72-hour static vs conscious benchmark.

## Limitations

- Kangaroo benchmark uses a tiny curve; scaling to secp256k1 is untested.
- Mining results are synthetic simulation, not live RandomX hashrate.
- Sidecar is a control-loop blueprint, not production mining software.
- Φ metrics are geometric signals, not certification of consciousness or spendable value.

## References

See paper draft for Baez (2002), Steane (1996), Tononi et al. (2016), Albantakis et al. (2023), Pollard (1978), Montgomery (1973).
