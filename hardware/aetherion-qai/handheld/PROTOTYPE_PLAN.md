# APO-01 Prototype Plan
**Status:** Proposed plan; no parts purchased or prototype validated by this document.

## Phase 0 — Resolve requirements
- Reconcile conflicting specifications across repository documents.
- Choose display, compute module, memory, storage, battery, secure element, enclosure and radios based on availability, Linux support, power, thermals and cost.
- Define privacy/security threat model, user scenarios, accessibility and measurable acceptance criteria.
- Remove unsupported simulated telemetry and marketing claims from prototype UX.

## Phase 1 — Bench proof of concept
- ARM64 Linux development board/module and display, keyboard/USB peripherals as needed.
- Run SphinxOS image, AetherCheck verifier and a small local model runtime independently.
- Test signed updates, offline operation, encrypted storage, receipt import/export and recovery.
- Instrument power, heat, throughput, storage and battery runtime; record raw results.

## Phase 2 — Electronics integration
- Carrier board and modules: compute, secure element/TPM, storage, display interface, audio, USB-C PD/BMS and radio.
- Engineer switch circuits for radio and microphone/sensor rails. Confirm polarity, fault handling, power isolation, ESD, emissions and safe operation.
- Bench tests and schematic/PCB review before enclosure integration.

## Phase 3 — Industrial prototype
- CNC or printed enclosure mockup; validate ergonomics, rotary encoder, button, switch guarding, serviceability, thermal paths and antenna constraints.
- Integrate display, battery, carrier board and shield design as appropriate.
- Evaluate safety and regulatory requirements; do not advertise shielding/air-gap performance without test.

## Phase 4 — EVT-style engineering validation
- Small engineering batch; test boot/update/recovery, software compatibility, battery/thermal, drop/handling, radio performance, switch behavior and failure modes.
- Security review: boot chain, storage, application permissions, key custody, network interfaces, update process and receipts.
- Fix and retest defects; maintain test evidence and version traceability.

## Phase 5 — Pilot readiness (conditional)
- Vendor quotes, BOM revisions, yield assumptions, assembly/test fixtures, documentation, support, regulatory certifications and supply-chain risk.
- Pilot batch only after engineering, safety and security acceptance; manufacturing costs and dates remain unknown.

## Prototype acceptance checklist
- [ ] Boots signed SphinxOS image and rejects untrusted update
- [ ] Recovery documented and exercised
- [ ] Encrypted storage and key lifecycle tested
- [ ] AetherCheck verifies known-good and rejects tampered vectors
- [ ] Offline workflow works without network dependencies
- [ ] RF and mic switches electrically validated, measured and independently reported
- [ ] Power, thermal and battery runtime measured
- [ ] Local inference benchmarked with reproducible conditions
- [ ] UI labels simulations and uncertainty accurately
- [ ] Threat model, SBOM, test reports and known limitations published
