# APO-01 Repository Implementation Roadmap
**SphinxOS Linux handheld project plan.** This roadmap is not a declaration that tasks are implemented.

## Workstream A — SphinxOS image
- Establish a supported ARM64 base image and pinned build environment.
- Build minimal image, service policy, users/groups and app sandbox.
- Enable signed image/update validation, rollback/recovery and integrity checks.
- Configure encryption, secure-element/TPM integration and reproducible build metadata.
- Produce SBOM and image build/release workflow.

## Workstream B — AetherCheck native UX
- Reuse the existing AetherCheck verification core; avoid duplicating verification logic.
- Implement handheld responsive UI: Verify, Create/Export, Evidence, Receipt History, Settings.
- Offline-first local data; explicit permissions; no server-side evidence/key storage by default.
- Status classifications remain bounded to cryptographic integrity/provenance and evidence status; no universal truth assertion.
- Add tests, vector fixtures, accessibility and UI automation.

## Workstream C — Hardware abstraction
- Define interfaces for secure-element operations, device identity, entropy source, battery/thermal status, radio switch state, microphone isolation state, and display/control inputs.
- Physical switch state is independently sensed; software-only state is never presented as physical verification.
- Mock interfaces clearly labeled and separated from hardware-backed drivers.

## Workstream D — Local inference
- Select a supported inference runtime/model only after benchmarking target hardware.
- Model assets and licensing reviewed; signed package and integrity checks.
- Clearly mark outputs as generated and non-authoritative.
- Optional cryptographic receipt binds model/version, input/output digests, configuration and sequence metadata only where privacy consent permits; disclose limitations.

## Workstream E — Sphinx Link (later)
- Peer identity, encrypted transport, mutual authentication, revocation, rate limits and replay protection.
- Offline queue and explicit user consent for data sharing.
- Avoid mesh consensus or quorum security claims until designed, implemented and audited.

## Suggested directory structure
```
hardware/aetherion-qai/handheld/
  docs/                 # architecture, threat model, hardware decisions
  sphinxos/             # image configuration and build tooling
  device-services/       # hardware abstractions and secure service APIs
  ui/                   # handheld shell / UI
  tests/                # unit, integration and hardware-in-loop tests
  sbom/                 # generated release manifests
  prototype/             # CAD, schematics, BOM, revisioned test notes
```

## Milestones
1. **M0 design freeze:** spec conflicts resolved, threat model and acceptance criteria.
2. **M1 dev-board image:** signed boot/update, recovery, encryption, basic UI.
3. **M2 verifier integration:** AetherCheck offline verification, receipts, known-answer tests.
4. **M3 hardware bring-up:** display, controls, battery, secure element, switch sensing.
5. **M4 validation:** measured power/thermal/radio, security review, documented limitations.
6. **M5 pilot package:** manufacturing and regulatory planning, support docs, release artifacts.

## Definition of done for each milestone
- Code and configuration committed with versioned tests.
- CI logs and reproducible instructions available.
- Security-sensitive claims supported by test evidence.
- Hardware tests identify board/revision, firmware, test equipment, procedure and results.
- No secrets, private keys, credentials or personal evidence committed.
