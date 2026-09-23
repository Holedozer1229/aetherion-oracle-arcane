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
| PoC full node | `scripts/poc_node.py` | `public/treasure/poc_chain.json` |
| Monero merge-mining RPC | `scripts/poc_monero_rpc.py` | `public/treasure/poc-monero-rpc.json` |
| Stratum merge proxy | `scripts/poc_merge_proxy.py` | `public/treasure/poc-merge-proxy.json` |
| Blake2+SHA3→secp256k1 merge-mine | `src/lib/blake2Sha3MergeMine.ts` | `public/treasure/blake2-sha3-merge-hunt.json` |

### npm / CLI

```bash
npm run bench:scalarwaze:secp256k1
npm run scalarwaze:foundations
npm run bench:scalarwaze
npm run scalarwaze:mining
npm run scalarwaze:sidecar
npm run scalarwaze:miner
npm run poc:node
npm run poc:rpc
npm run poc:proxy
npm run mine:blake2-sha3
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
python3 scripts/scalar_waze_miner_xmrig.py --xmrig-api --xmrig-port 8080 --conscious --duration 60
```

`--live-control` enables real `renice`/`taskset` on Linux/macOS; default is log-only.

## Proof of Consciousness full node

Local chain scored by a Fano-skew commutator on nonce-dependent telemetry. Persistence, optional P2P, and difficulty adjustment are implemented. **Not Monero.**

```bash
python3 scripts/poc_node.py --mine-blocks 3 --json
python3 scripts/poc_node.py --p2p --port 8333 --peer 127.0.0.1:8334
```

Default difficulty is **0.32**. The draft’s 0.50 target is typically unreachable with this telemetry generator (observed max ~0.46).

### Merge-mining RPC (XMRig ↔ monerod shape)

Implements `/get_height`, `get_block_template`, and `submit_block` so XMRig can point at the proxy. Live `--monerod` forwarding is optional; simulated mode records PoC blocks only.

```bash
python3 scripts/poc_monero_rpc.py --simulate --json
python3 scripts/poc_monero_rpc.py --proxy --listen 18089 --monerod http://127.0.0.1:18081
```

A simulated blob is **not** a valid RandomX solution. Mainnet XMR still requires `xmrig` `rx/0` against a real daemon or pool.

### Blake2 + SHA3 merge-mine = secp256k1

One nonce, two hashes, one curve point. See `public/docs/BLAKE2-SHA3-MERGE.md`.

```
W = SHA3-256(Blake2b-256(header) ‖ SHA3-256(header))
P = (int(W) mod n) · G
```

**Honesty:** binding W to k·G is a commitment on Bitcoin’s curve, not “Blake2 equals SHA3 equals ECDLP.” Not SHA256d. Not RandomX. Φ_nab can steer the nonce walk (Goldilocks = dense search); it does not change the hashes.

```bash
npm run mine:blake2-sha3
```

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
- Blake2+SHA3 merge-mine binds a nonce to secp256k1 k·G; it does not replace SHA256d or RandomX and does not break ECDLP.

## References

See paper draft for Baez (2002), Steane (1996), Tononi et al. (2016), Albantakis et al. (2023), Pollard (1978), Montgomery (1973).
