/**
 * Where 137, 9, and φ touch (or do not touch) the Bitcoin stack.
 *
 * Separates **standard secp256k1** (SEC 2) from **Aetherion project coupling**.
 */

import {
  SECP256K1_P,
  SECP256K1_N,
  SECP256K1_GX,
  SECP256K1_GY,
  SECP256K1_PRIME_TAIL,
} from "./btcSecp256k1";
import { FINE_STRUCTURE_COUPLING } from "../qai/outerRealm137Collateral";
import { PHI, PHI_DRIVE_HZ, SCHUMANN_MODES_HZ } from "../schumannCaduceus";

export type ParameterEntry = {
  symbol: string;
  value: string | number;
  layer: "secp256k1_field" | "secp256k1_group" | "bitcoin_protocol" | "aetherion_project";
  entersCurveEquation: boolean;
  detail: string;
};

/** Canonical map — honest about what is physics/math vs project rhyme. */
export const BTC_PARAMETER_MAP: ParameterEntry[] = [
  {
    symbol: "p",
    value: SECP256K1_P.toString(),
    layer: "secp256k1_field",
    entersCurveEquation: true,
    detail: "Field 𝔽_p for x, y coordinates. p = 2²⁵⁶ − 2³² − 977.",
  },
  {
    symbol: "977",
    value: "977",
    layer: "secp256k1_field",
    entersCurveEquation: true,
    detail: `Prime tail = 2⁹+2⁸+2⁷+2⁶+2⁴+1 = ${SECP256K1_PRIME_TAIL.toString()}. Exponent 9 is bit position in 977, not zkURRU module count.`,
  },
  {
    symbol: "n",
    value: SECP256K1_N.toString(),
    layer: "secp256k1_group",
    entersCurveEquation: true,
    detail: "Order of generator G; all private keys live in ℤ/nℤ.",
  },
  {
    symbol: "G",
    value: `(${SECP256K1_GX.toString(16).slice(0, 16)}…, ${SECP256K1_GY.toString(16).slice(0, 16)}…)`,
    layer: "secp256k1_group",
    entersCurveEquation: true,
    detail: "Fixed base point; scalar mult k·G yields pubkey.",
  },
  {
    symbol: "a,b",
    value: "a=0, b=7",
    layer: "secp256k1_field",
    entersCurveEquation: true,
    detail: "Short Weierstrass y² = x³ + 7. No 137 or φ in coefficients.",
  },
  {
    symbol: "9 (modules)",
    value: 9,
    layer: "aetherion_project",
    entersCurveEquation: false,
    detail: "zkURRU treasure map has 9 equation/intent modules — Merkle helix strand count, unrelated to 2⁹ in p.",
  },
  {
    symbol: "137",
    value: FINE_STRUCTURE_COUPLING,
    layer: "aetherion_project",
    entersCurveEquation: false,
    detail: "Fine-structure coupling: chronoloan LTV 1/137, 137 micro-draws/day, mod-137 map trail, spectral echo. NOT in p,n,G.",
  },
  {
    symbol: "φ",
    value: PHI,
    layer: "aetherion_project",
    entersCurveEquation: false,
    detail: `Golden ratio in Schumann φ-drive [${PHI_DRIVE_HZ.join(", ")}] Hz and Caduceus reflection — above EC layer.`,
  },
  {
    symbol: "7.83",
    value: SCHUMANN_MODES_HZ[0]!,
    layer: "aetherion_project",
    entersCurveEquation: false,
    detail: "Schumann fundamental — temporal seed for Caduceus, not curve parameter.",
  },
];

export function btcParameterMapTrace(): string[] {
  return [
    "BTC CURVE vs 137 / 9 / φ",
    "═".repeat(60),
    ...BTC_PARAMETER_MAP.map(
      (e) =>
        `[${e.layer}] ${e.symbol} = ${String(e.value).slice(0, 48)}${String(e.value).length > 48 ? "…" : ""}\n    curve eq: ${e.entersCurveEquation} · ${e.detail}`,
    ),
  ];
}
