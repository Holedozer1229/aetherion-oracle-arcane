# Aetherion Chat Work — prototype integration

Status: experimental scaffolding; not consensus, not a miner, and not a reward ledger.

## Goal

Let a chat session optionally contribute bounded, independently verifiable computation without charging the user per token. Keep the existing chat transport and model routing intact. Chat remains usable when work is disabled, unavailable, or cancelled.

## What this change adds

`src/lib/mining/chatWorkProtocol.ts` defines a versioned challenge/proof envelope and fail-closed validation. The executor and verifier are injected interfaces so the application cannot silently substitute a different algorithm. This is an integration seam, not a claim that the ergotropic computation is already implemented.

## Intended request flow

1. The authenticated client asks the server for a short-lived challenge.
2. The server returns a challenge bound to network, height/parent, algorithm version, canonical parameter-set hash, task commitment, expiry, and work limit.
3. The browser worker receives only the committed task payload. Do not send raw private conversation history to miners by default.
4. A versioned engine executes the challenge and returns a trace commitment, result commitment, and bounded work-unit count.
5. The client submits the proof envelope.
6. A server-side verifier independently recomputes/checks the transcript. Client-reported scores, elapsed time, heartbeats, and hashes alone are not proof.
7. Only independently verified results may be considered by a separately specified reward policy.

## Critical boundaries

- No change to `Chat.tsx`, `chat-stream`, subscription rules, or existing paywall behavior in this scaffold.
- No automatic reward, wallet credit, EXCAL issuance, or database status transition is authorized by this module.
- Existing consultation attestations and auto-mine heartbeats are not computational proof and must never be upgraded to mining rewards merely because they exist.
- The existing Tetra four-lane SHA-256 routine is hash-based nonce work, not the Aetherion ergotropic algorithm.
- Do not label a proof ergotropic until the exact state transition, observable, integer/fixed-point rules, parameter set, and independent verifier are specified and tested.
- Do not put AI prompt contents, private conversation text, API keys, or user secrets into public challenge data.
- Mainnet EXCAL consensus remains unchanged. This must first run in a sandbox/test mode with no monetary value.

## Required next implementation gates

1. Identify the exact Aetherion ergotropic source implementation and freeze its equations/parameters.
2. Port it to deterministic integer or fixed-point arithmetic with canonical serialization and versioned parameter hashes.
3. Add known-answer vectors and negative tests, including altered parent, task, parameter hash, trace, expiry, and work-limit cases.
4. Build a Web Worker executor and a separate server verifier from the same written specification; ideally use two independent implementations.
5. Add rate limits, per-user concurrency limits, cancellation, memory/CPU caps, replay protection, and abuse monitoring.
6. Benchmark the verifier. A proof that costs the verifier as much as the miner is not automatically useful PoW.
7. Only after review, define a transparent reward budget. No user-facing balance until issuance and accounting are separately approved.

## Acceptance criteria for the first chat integration

- Existing chat works with mining disabled and when the worker crashes.
- Work is opt-in, visible, cancellable, and resource-limited.
- The server—not the browser—decides verification status.
- Replays and expired challenges are rejected.
- A valid proof is reproducible from public challenge data without revealing private chat content.
- No EXCAL is minted by this prototype.
