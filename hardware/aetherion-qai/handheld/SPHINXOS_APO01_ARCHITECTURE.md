# Aetherion Handheld APO-01 — SphinxOS Architecture
**Status:** Engineering plan / unvalidated concept. **No production hardware or verified security implementation implied.**
**Design lineage:** Existing APO-01 / Pocket Oracle / Aetherion Lex concept documents in this repository.

## Product principles
- Premium, repair-aware industrial design; privacy-first; offline-capable.
- Use a Linux ARM64 platform; do not create a new kernel.
- Local AI, cryptographic evidence verification, and secure signing are separate modules and separately evaluated.
- Hardware switches must be verified electrically and by measurement; UI indicators alone never attest to physical isolation.
- A cryptographic receipt proves only its specified cryptographic statements—not the truth of model output or hardware claims.

## Industrial design direction
- Compact portrait device, rounded precision-machined dark titanium or prototype aluminum shell, replaceable glass, restrained cyan/violet light accents.
- 5–6 inch display, tactile brass rotary encoder, recessed deliberate action button, independently guarded RF switch.
- Audio/sensor isolation switch only if it physically interrupts the appropriate power rails and is validated; distinguish radio cutoff from mic/sensor cutoff.
- USB-C, accessible repair fasteners, thermal spreader, battery safety and antenna separation prioritized over speculative exotic materials.
- Design sketches, renders, dimensions, mass and ingress protection remain targets until CAD and prototype testing.

## Proposed baseline prototype
- ARM64 SBC/module with vendor-supported Linux, 8 GB RAM target minimum; evaluate 16 GB where local model size justifies it.
- 128–256 GB storage target; encrypted user-data partition.
- 5–6 inch display, USB-C power, battery subsystem with certified protection/BMS.
- Optional supported accelerator only after model/runtime compatibility benchmark.
- TPM 2.0 or suitable secure element for device identity and key protection; document limitations and threat model.
- Mechanical RF power disconnect with safe isolation design, plus optional physical mic power disconnect; no zeroization promises absent test evidence.

## SphinxOS software layers
1. **Boot trust:** firmware/bootloader verification, locked boot configuration, signed OS images, documented recovery.
2. **OS:** supported ARM64 Linux image; minimal services; read-only or integrity-protected system partitions; security updates.
3. **Device security:** encrypted storage, key derivation and sealing with hardware protection where available, explicit recovery UX.
4. **Applications:** AetherCheck; local inference interface; evidence import/export; audit viewer; settings.
5. **Connectivity:** offline-first. Wi-Fi/Bluetooth disabled by default or user-controlled; signed update path; no telemetry by default.
6. **Receipt service:** canonical format, cryptographic verification, signed claims with provenance and limitations; receipt integrity not AI truth.
7. **Mesh (later):** authenticated encrypted peer transport, threat-modelled and independently tested; no consensus or secure quorum claims by simulation.

## Security requirements
- Secure boot chain and update signing; anti-rollback strategy.
- App sandbox/least privilege, no remote code execution, strict IPC.
- Private keys never logged or uploaded; secure element APIs; test key lifecycle and recovery.
- Verify signatures and hashes with independent test vectors.
- Reproducible build work where feasible; SBOM, vulnerability scanning and dependency pinning.
- Physical RF switch implementation tested with instrumentation; disclose residual leakage and alternate paths.
- No claim of tamper-reactive wiping, Faraday attenuation, QRNG, NPU TOPS, or hardware attestation until measured and independently reviewed.

## UI
- Aetherion repository palette and logo: obsidian/dark slate, electric cyan, violet, restrained magenta, monospaced audit elements.
- Main home: Oracle, Verify, Vault, Receipts, Connections, Settings.
- Status shows measured/verified facts only; simulated telemetry must be labeled SIMULATED.
- Offline state visible; export evidence bundle; avoid AI result labels that imply truth.

## Validation gates
Prototype gate: boot/recovery/update; storage encryption; battery/thermal; switch continuity and radio tests; UI usability.
Security gate: threat model, penetration review, key lifecycle, signature vectors, supply-chain review.
Pilot gate: manufacturing quotes, regulatory assessment, accessibility, field reliability and independent review.
