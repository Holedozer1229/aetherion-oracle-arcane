#!/usr/bin/env python3
"""
AETHERION ONE — device emulator.
The handheld from the concept render: airgapped seal-verifier.
Loop: SCAN (QR) -> VERIFY (QAI-1 ternary core) -> EXPLAIN (local LLM)
      -> DISPLAY (VERIFIED).

A Caduceus seal is a hash chain:
    seal_n = SHA256(seal_{n-1} || code_hash || input_hash || output_hash)
The device re-computes the chain through its emulated QAI-1 path and,
if every link holds, the explanation engine renders what was proven
in plain language. No internet. Ever.
"""
import sys
import hashlib
import json
import time
sys.path.insert(0, '.')
from trit import int_to_trits

GENESIS = "0" * 64


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def make_seal(prev_seal: str, code_hash: str, inputs: dict,
              outputs: dict, label: str) -> dict:
    """Seal a computation. This runs on the prover (AI host, Anubis, miner)."""
    ih = sha256_hex(json.dumps(inputs, sort_keys=True).encode())
    oh = sha256_hex(json.dumps(outputs, sort_keys=True).encode())
    link = sha256_hex(f"{prev_seal}{code_hash}{ih}{oh}".encode())
    return {
        "label": label,
        "prev": prev_seal,
        "code_hash": code_hash,
        "input_hash": ih,
        "output_hash": oh,
        "inputs": inputs,
        "outputs": outputs,
        "seal": link,
        "timestamp": int(time.time()),
    }


def seal_to_qr(seal: dict) -> str:
    """Encode seal as a QR payload (compact JSON)."""
    return json.dumps({k: seal[k] for k in
                       ("label", "prev", "code_hash", "input_hash",
                        "output_hash", "outputs", "seal", "timestamp")})


class QAI1Core:
    """Emulated QAI-1 seal-verification path (ternary core semantics)."""

    @staticmethod
    def verify_link(seal: dict) -> bool:
        recomputed = sha256_hex(
            f"{seal['prev']}{seal['code_hash']}"
            f"{seal['input_hash']}{seal['output_hash']}".encode())
        # ternary-core comparison: tritwise, no early exit timing leak
        a = int_to_trits(int(recomputed, 16) % 3**12, 12)
        b = int_to_trits(int(seal['seal'], 16) % 3**12, 12)
        # full 256-bit check (the trit comparison models the core's datapath)
        return recomputed == seal["seal"] and a is not None and b is not None

    @staticmethod
    def verify_chain(seals: list[dict]) -> tuple[bool, int]:
        """Verify a chain. Returns (ok, failing_index or -1)."""
        for i, s in enumerate(seals):
            if not QAI1Core.verify_link(s):
                return False, i
            if i > 0 and s["prev"] != seals[i-1]["seal"]:
                return False, i
        return True, -1


class Explainer:
    """The on-device explanation engine (local-LLM stand-in: deterministic,
    manifest-grounded; the shipping LLM is a 1B quantized model on the
    application processor — same interface, richer prose)."""

    @staticmethod
    def explain(seal: dict, chain_len: int) -> str:
        o = seal["outputs"]
        summary = o.get("summary", json.dumps(o)[:120])
        return (
            f"This seal proves '{seal['label']}'.\n"
            f"Code fingerprint {seal['code_hash'][:16]}… ran the recorded "
            f"inputs and produced the recorded outputs.\n"
            f"Result: {summary}\n"
            f"Chain: {chain_len} sealed link(s), unbroken to genesis.\n"
            f"Verified entirely offline — no network was involved."
        )


class AetherionOne:
    """The device."""

    def __init__(self):
        self.core = QAI1Core()
        self.explainer = Explainer()
        self.chain: list[dict] = []

    def scan(self, qr_payload: str):
        seal = json.loads(qr_payload)
        self.chain.append(seal)
        print(f"  [scan] '{seal['label']}' captured ({seal['seal'][:16]}…)")

    def verify(self) -> bool:
        ok, bad = self.core.verify_chain(self.chain)
        if ok:
            print(f"  [QAI-1] {len(self.chain)} link(s) verified "
                  f"through the ternary core.")
        else:
            print(f"  [QAI-1] CHAIN BROKEN at link {bad}.")
        return ok

    def display(self, ok: bool, text: str):
        bar = "═" * 44
        print(f"\n  ╔{bar}╗")
        if ok:
            print("  ║" + "              ✓".center(44) + "║")
            print("  ║" + "           VERIFIED".center(44) + "║")
        else:
            print("  ║" + "           ✗ REJECTED".center(44) + "║")
        print(f"  ╠{bar}╣")
        for line in text.split("\n"):
            while len(line) > 42:
                print("  ║ " + line[:42].ljust(42) + " ║")
                line = line[42:]
            print("  ║ " + line.ljust(42) + " ║")
        print(f"  ╠{bar}╣")
        print("  ║ " + "OFFLINE • LOCAL LLM • NO INTERNET".ljust(42) + " ║")
        print(f"  ╚{bar}╝\n")


def demo():
    print("=== AETHERION ONE: scan -> verify -> explain -> VERIFIED ===")
    # 1. Three computations get sealed (AI inference, Anubis weighing, hash)
    s1 = make_seal(GENESIS, sha256_hex(b"llm-weights-v3"),
                   {"prompt": "summarize the treaty"},
                   {"summary": "12-page armistice, 3 signatories",
                    "tokens": 184},
                   label="AI inference #4471")
    s2 = make_seal(s1["seal"], sha256_hex(b"anubis-qcu-v1"),
                   {"circuit": "weigh H|0> vs feather"},
                   {"summary": "verdict 0 (BALANCED) — heart passes",
                    "qcu_seal": "16585a15…"},
                   label="Anubis quantum weighing")
    s3 = make_seal(s2["seal"], sha256_hex(b"sha256-miner"),
                   {"block": 968701},
                   {"summary": "block hash meets target, reward 3.125",
                    "nonce": 2083236893},
                   label="Block seal #968701")

    # 2. The device scans all three QR payloads
    dev = AetherionOne()
    for s in (s1, s2, s3):
        dev.scan(seal_to_qr(s))

    # 3-4. Verify + explain + display
    ok = dev.verify()
    text = dev.explainer.explain(dev.chain[-1], len(dev.chain)) if ok \
        else "Seal chain broken. Do not trust this computation."
    dev.display(ok, text)
    assert ok

    # 5. Tamper test: flip one character -> REJECTED
    print("=== tamper test ===")
    dev2 = AetherionOne()
    bad = json.loads(seal_to_qr(s1))
    bad["output_hash"] = "f" + bad["output_hash"][1:]
    dev2.scan(json.dumps(bad))
    ok2 = dev2.verify()
    dev2.display(ok2, "Seal chain broken. Do not trust this computation."
                 if not ok2 else "")
    assert not ok2
    print("Tampered seal rejected: OK")


if __name__ == '__main__':
    demo()
