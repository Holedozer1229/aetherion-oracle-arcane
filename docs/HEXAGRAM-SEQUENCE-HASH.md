# Hexagram Sequence Hash

**Caduceus attestation hash / Tetra seal** — a deterministic 256-bit digest pipeline that mirrors the sacred geometry construction sequence documented in [HEXAGRAM-TETRAHEDRON.md](./HEXAGRAM-TETRAHEDRON.md).

> **Honesty:** This is an attestation and ledger hash for the Aetherion stack. It is **not** analyzed for production cryptographic security and must **not** replace SHA-256 in security-critical contexts without formal review.

## Geometry → Algorithm Map

| Step | Geometry | Hash operation | Output state |
|------|----------|----------------|--------------|
| 0 | Hexagram — two overlapping triangles | **Hexagram fold:** SHA-256 preimage, then nibble XOR split into upper / lower triangle halves | 32 B fold mix |
| 1 | Triforce — three half-triangles | **Tri-fold:** 3-way XOR of upper, lower, and 120°-rotated upper → SHA-256 | 32 B triangle |
| 2 | Tetrahedron — four faces | **Tetrahedron faces:** four SHA-256 lanes (lane tag 0–3) XOR-mixed → SHA-256 | 32 B tetra |
| 3 | Six-fold — six rhombi | **Six-fold:** six vertex-indexed rhombi rounds with per-round XOR + SHA-256 | 32 B sixfold |
| 4 | Cube trace — eight corners | **Cube trace:** eight corner projections (4-byte slices XOR-mixed, expanded via SHA-256) | 8 × 32 B corners |
| 5 | Merkaba — dual tetrahedra | **Merkaba seal:** interlock tetrahedron A (corners 0–3) with inverted tetrahedron B (corners 4–7) → SHA-256 | **32 B digest** |

The hidden object — **Merkaba (stellated octahedron)** — is the final compression: two interlocking tetrahedra, one forward and one bit-inverted, XOR-folded into the seal.

## API

```typescript
import {
  hexagramSequenceHash,
  hexagramSequenceHashDetailed,
  merkabaDigest,
  merkabaHashTraceLines,
} from "@/lib/sacredGeometry/hexagramSequenceHash";

// Core digest (32 bytes)
const digest = hexagramSequenceHash("message");

// Full step trace
const { digestHex, steps } = hexagramSequenceHashDetailed("message");

// Tetra-PoW tip binding
const bound = merkabaDigest(tetraTipHash, "message");
// bound.digestHex — Merkaba digest
// bound.attestationRootHex — tetraHash lane attestation root
```

## Tetra-PoW Binding

`merkabaDigest(tetraTipHash, message)` concatenates the message with the 32-byte tip hash before running the sequence pipeline. A separate **attestation root** is computed via `tetraHash` over a canonical payload:

```
merkaba:v1|EXCAL Tetra-PoW|EXCAL|tip:<64-hex>|hidden:Merkaba (stellated octahedron)|msg:<message-hex>
```

This ties the geometric seal to the EXCAL Tetra-PoW ledger without claiming spendability or L1 equivalence.

## Primitives

- **@noble/hashes** `sha256` for expansion and compression rounds
- **tetraHash** (four-lane XOR mix) for attestation root only

## Known Test Vectors

| Input | Digest (hex) |
|-------|--------------|
| `""` (empty) | `b39cb92a7bd9e63e0f6240538a7b7b02315d1801e9eb4bf84004c22fb94851f7` |
| `"hello"` | `142b7306bbb9e09ef922882ee836514d701bdf6641f960377adce46d5fcb5542` |
| `merkabaDigest(0…0, "aqai-chipset-lab")` | `71261ce07499e6e195fcff8cda0fddec9ac3d54d648600f1c45982b6b6efc57b` |

Attestation root for lab vector: `1925ace1bb158e462f0d7115c53cd303f441d9670e4bd141d2b5fa67fc7c6baf`

## Lab Surfaces

- **Chipset lab** (`/chipset`) — *Run Merkaba hash* trace
- **Hexagram · Tetra** (`/caduceus/speculative/hexagram-tetra`) — live digest panel
- **Artifact** — `public/treasure/merkaba-hash-demo.json`

## Implementation

- `src/lib/sacredGeometry/hexagramSequenceHash.ts`
- `src/lib/sacredGeometry/hexagramSequenceHash.test.ts`

## Version

- **kind:** `hexagram-sequence-hash`
- **version:** `1.0.0`
