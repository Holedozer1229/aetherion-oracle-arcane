/** EPR pair hash for extradimensional mining channel — shared with main module. */
import { sha256 } from "@noble/hashes/sha2.js";

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function computeEprPairHash(
  foldDigestHex: string,
  merkabaDigestHex: string,
  geometryDigestHex: string,
): string {
  return toHex(
    sha256(
      utf8(
        `extradim-epr|fold=${foldDigestHex}|merkaba=${merkabaDigestHex}|geometry=${geometryDigestHex}`,
      ),
    ),
  );
}
