#!/usr/bin/env python3
"""
AuxPoW header builder — parent SHA256d + child aux block (lab).

Honest AuxPoW lab model (Namecoin-style, simplified):
  - PARENT: Bitcoin/signet 80-byte header, PoW = SHA256(SHA256(header))
  - CHILD:  aux chain header (80-byte shape) committed in parent coinbase
  - Merkaba bitcoin-isomorph IS valid parent hash work

NOT RandomX merge. NOT mainnet profit on CPU.

Usage:
  from scripts.scalarwaze_auxpow_header import build_auxpow_lab_block, sha256d
"""

from __future__ import annotations

import hashlib
import struct
import time
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple

# Lab aux chain — not a live Namecoin deployment
AUX_CHAIN_ID = 0x53415741  # "SAWA" — ScalarWaze AuxPoW lab
AUX_CHAIN_NAME = "scalarwaze-aux-lab"
AUX_CHAIN_VERSION = 1

# Real Namecoin merged-mining (BTC parent)
NAMECOIN_CHAIN_ID = 0x0001
NAMECOIN_CHAIN_NAME = "namecoin"
MERGED_MINING_MAGIC = bytes([0xfa, 0xbe, 0x6d, 0x6d])  # "fabe mmed"

AUXPOW_HONESTY = (
    "AuxPoW lab: parent SHA256d work on Bitcoin/signet header may satisfy a child "
    "chain only when the aux commitment in coinbase is valid per that chain's rules. "
    "This module builds educational headers — not a production Namecoin pool client."
)


def sha256d(data: bytes) -> bytes:
    return hashlib.sha256(hashlib.sha256(data).digest()).digest()


def reverse_hex(h: str) -> bytes:
    return bytes.fromhex(h)[::-1]


def to_hex(b: bytes) -> str:
    return b.hex()


def bits_to_target(bits: int) -> bytes:
    """Compact bits → 32-byte big-endian target."""
    exp = bits >> 24
    mant = bits & 0x007fffff
    target = bytearray(32)
    if exp <= 3:
        shifted = mant >> (8 * (3 - exp))
        target[29] = (shifted >> 16) & 0xff
        target[30] = (shifted >> 8) & 0xff
        target[31] = shifted & 0xff
    else:
        i = 32 - exp
        if 0 <= i + 2 < 32:
            target[i] = (mant >> 16) & 0xff
            target[i + 1] = (mant >> 8) & 0xff
            target[i + 2] = mant & 0xff
    return bytes(target)


def hash_meets_target(hash_be: bytes, target_be: bytes) -> bool:
    for a, b in zip(hash_be, target_be):
        if a < b:
            return True
        if a > b:
            return False
    return True


def push_data(data: bytes) -> bytes:
    if len(data) < 0x4c:
        return bytes([len(data)]) + data
    if len(data) <= 0xff:
        return bytes([0x4c, len(data)]) + data
    raise ValueError("push_data too large")


def height_push(height: int) -> bytes:
    h = height
    raw: List[int] = []
    while True:
        raw.append(h & 0xff)
        h >>= 8
        if h == 0:
            break
    return push_data(bytes(raw))


def build_auxpow_commitment(aux_header_hash: bytes, chain_id: int = AUX_CHAIN_ID) -> bytes:
    """Lab merged-mining commitment blob embedded in parent coinbase scriptSig."""
    if len(aux_header_hash) != 32:
        raise ValueError("aux_header_hash must be 32 bytes")
    return b"auxpow" + struct.pack("<I", chain_id) + aux_header_hash


def build_namecoin_merged_commitment(aux_header_hash: bytes) -> bytes:
    """Namecoin mainnet merged-mining commitment (fabe6d6d + chain id 1)."""
    if len(aux_header_hash) != 32:
        raise ValueError("aux_header_hash must be 32 bytes")
    return MERGED_MINING_MAGIC + struct.pack("<I", NAMECOIN_CHAIN_ID) + aux_header_hash


@dataclass
class AuxBlockHeader:
    version: int
    prev_hash: str
    merkle_root: str
    timestamp: int
    bits: int
    nonce: int
    raw: bytes
    hash_hex: str


def build_aux_header(
    prev_hash: str,
    merkle_root: str,
    timestamp: int,
    bits: int,
    nonce: int = 0,
    version: int = AUX_CHAIN_VERSION,
) -> AuxBlockHeader:
    """Child aux chain 80-byte header (Bitcoin-shaped)."""
    raw = (
        struct.pack("<I", version)
        + reverse_hex(prev_hash)
        + reverse_hex(merkle_root)
        + struct.pack("<I", timestamp)
        + struct.pack("<I", bits)
        + struct.pack("<I", nonce)
    )
    if len(raw) != 80:
        raise ValueError("aux header must be 80 bytes")
    h = sha256d(raw)
    return AuxBlockHeader(
        version=version,
        prev_hash=prev_hash,
        merkle_root=merkle_root,
        timestamp=timestamp,
        bits=bits,
        nonce=nonce,
        raw=raw,
        hash_hex=to_hex(h[::-1]),  # display hash (reversed)
    )


@dataclass
class ParentBlockHeader:
    version: int
    prev_hash: str
    merkle_root: str
    timestamp: int
    bits: int
    nonce: int
    raw: bytes
    hash_hex: str


def build_parent_header(
    prev_hash: str,
    merkle_root: str,
    timestamp: int,
    bits: int,
    nonce: int = 0,
    version: int = 0x20000000,
) -> ParentBlockHeader:
    """Bitcoin/signet parent 80-byte header."""
    raw = (
        struct.pack("<I", version)
        + reverse_hex(prev_hash)
        + reverse_hex(merkle_root)
        + struct.pack("<I", timestamp)
        + struct.pack("<I", bits)
        + struct.pack("<I", nonce)
    )
    h = sha256d(raw)
    return ParentBlockHeader(
        version=version,
        prev_hash=prev_hash,
        merkle_root=merkle_root,
        timestamp=timestamp,
        bits=bits,
        nonce=nonce,
        raw=raw,
        hash_hex=to_hex(h[::-1]),
    )


def build_coinbase_tx(
    height: int,
    script_pubkey_hex: str,
    value_sats: int,
    aux_commitment: bytes,
    tag: str = "ScalarWaze-AuxPoW-Lab",
) -> Tuple[bytes, str]:
    """Minimal BIP34 coinbase with aux commitment in scriptSig."""
    script_sig = height_push(height) + push_data(aux_commitment) + push_data(tag.encode())
    script_pubkey = bytes.fromhex(script_pubkey_hex)
    tx = (
        struct.pack("<I", 1)  # version
        + bytes([1])  # vin count
        + bytes(32)  # null prevout
        + struct.pack("<I", 0xFFFFFFFF)
        + bytes([len(script_sig)])
        + script_sig
        + struct.pack("<I", 0xFFFFFFFF)  # sequence
        + bytes([1])  # vout count
        + struct.pack("<Q", value_sats)
        + bytes([len(script_pubkey)])
        + script_pubkey
        + struct.pack("<I", 0)  # locktime
    )
    txid = to_hex(sha256d(tx)[::-1])
    return tx, txid


def merkle_root_single_tx(coinbase_txid: str) -> str:
    """Merkle root for block with only coinbase (display order)."""
    return coinbase_txid


@dataclass
class AuxPowLabBlock:
    parent: ParentBlockHeader
    aux: AuxBlockHeader
    coinbase_txid: str
    merkle_root: str
    aux_commitment_hex: str
    parent_target_hex: str
    aux_target_hex: str
    parent_meets_target: bool
    aux_meets_target: bool
    chain_id: int
    chain_name: str


def build_auxpow_lab_block(
    parent_prev_hash: str,
    aux_prev_hash: str,
    parent_bits: int,
    aux_bits: int,
    height: int,
    script_pubkey_hex: str = "76a914" + "00" * 20 + "88ac",
    value_sats: int = 50_000_000,
    parent_nonce: int = 0,
    aux_nonce: int = 0,
    timestamp: Optional[int] = None,
) -> AuxPowLabBlock:
    """Assemble parent + aux headers with coinbase aux commitment."""
    ts = timestamp or int(time.time())
    aux_merkle = "0" * 64  # lab: empty aux tx tree
    aux = build_aux_header(aux_prev_hash, aux_merkle, ts, aux_bits, nonce=aux_nonce)
    aux_hash_be = sha256d(aux.raw)
    commitment = build_auxpow_commitment(aux_hash_be, AUX_CHAIN_ID)
    coinbase, txid = build_coinbase_tx(height, script_pubkey_hex, value_sats, commitment)
    merkle = merkle_root_single_tx(txid)
    parent = build_parent_header(parent_prev_hash, merkle, ts, parent_bits, nonce=parent_nonce)
    parent_hash_be = sha256d(parent.raw)
    parent_target = bits_to_target(parent_bits)
    aux_target = bits_to_target(aux_bits)
    return AuxPowLabBlock(
        parent=parent,
        aux=aux,
        coinbase_txid=txid,
        merkle_root=merkle,
        aux_commitment_hex=to_hex(commitment),
        parent_target_hex=to_hex(parent_target),
        aux_target_hex=to_hex(aux_target),
        parent_meets_target=hash_meets_target(parent_hash_be, parent_target),
        aux_meets_target=hash_meets_target(aux_hash_be, aux_target),
        chain_id=AUX_CHAIN_ID,
        chain_name=AUX_CHAIN_NAME,
    )


def patch_parent_nonce(block: AuxPowLabBlock, nonce: int) -> AuxPowLabBlock:
    """Recompute parent header hash for a new nonce (merkle/aux fixed)."""
    parent = build_parent_header(
        block.parent.prev_hash,
        block.merkle_root,
        block.parent.timestamp,
        block.parent.bits,
        nonce=nonce,
    )
    parent_hash_be = sha256d(parent.raw)
    parent_target = bytes.fromhex(block.parent_target_hex)
    aux_hash_be = bytes.fromhex(block.aux.hash_hex)[::-1]
    aux_target = bytes.fromhex(block.aux_target_hex)
    return AuxPowLabBlock(
        parent=parent,
        aux=block.aux,
        coinbase_txid=block.coinbase_txid,
        merkle_root=block.merkle_root,
        aux_commitment_hex=block.aux_commitment_hex,
        parent_target_hex=block.parent_target_hex,
        aux_target_hex=block.aux_target_hex,
        parent_meets_target=hash_meets_target(parent_hash_be, parent_target),
        aux_meets_target=hash_meets_target(aux_hash_be, aux_target),
        chain_id=block.chain_id,
        chain_name=block.chain_name,
    )


def lab_block_to_dict(block: AuxPowLabBlock) -> Dict[str, Any]:
    return {
        "chainId": block.chain_id,
        "chainName": block.chain_name,
        "parent": {
            "hash": block.parent.hash_hex,
            "nonce": block.parent.nonce,
            "bits": block.parent.bits,
            "meetsTarget": block.parent_meets_target,
        },
        "aux": {
            "hash": block.aux.hash_hex,
            "nonce": block.aux.nonce,
            "bits": block.aux.bits,
            "meetsTarget": block.aux_meets_target,
        },
        "coinbaseTxid": block.coinbase_txid,
        "merkleRoot": block.merkle_root,
        "auxCommitment": block.aux_commitment_hex,
    }
