#!/usr/bin/env python3
"""
Proof of Consciousness (PoC) – Full Node

Persistence, optional P2P, PoC mining, and chain validation.
Runs on Python 3.8+ (stdlib only).

Honesty: this is a local PoC chain. It is not Monero, not RandomX, and not
a mainnet consensus substitute. Blocks are scored with a Fano-skew commutator
on synthetic telemetry — not spendable XMR.

Usage:
  python3 scripts/poc_node.py --mine-blocks 3 --json
  python3 scripts/poc_node.py --p2p --port 8333 --mine-blocks 1
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import socket
import sys
import threading
import time
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Set

ROOT = Path(__file__).resolve().parents[1]

MINER_ADDRESS = (
    "47CWEnVq9pXMVaeq2Hig8aTFhkwfKsQi3UsnoEA8g2TdTSgLovCG9PJF8bWmuyab8E321p8YjsUkFPYRN5SW6jiD54W6g6y"
)
BLOCK_REWARD = 1.0
# Spec draft used 0.50, which this telemetry generator never reaches (~0.46 max).
DIFFICULTY_INITIAL = 0.32
DIFFICULTY_SPEC_CLAIM = 0.50
TARGET_BLOCK_TIME = 10.0
ADJUSTMENT_INTERVAL = 3
P2P_PORT = 8333

FANO_LINES = (
    (0, 1, 3),
    (1, 2, 4),
    (2, 3, 5),
    (3, 4, 6),
    (4, 5, 0),
    (5, 6, 1),
    (6, 0, 2),
)


def get_storage_path(explicit: Optional[str] = None) -> Optional[str]:
    if explicit:
        return explicit
    env = os.environ.get("POC_CHAIN_PATH")
    if env:
        return env
    treasure = ROOT / "public" / "treasure" / "poc_chain.json"
    try:
        treasure.parent.mkdir(parents=True, exist_ok=True)
        if os.access(str(treasure.parent), os.W_OK):
            return str(treasure)
    except OSError:
        pass
    if os.access(os.getcwd(), os.W_OK):
        return os.path.join(os.getcwd(), "poc_chain.json")
    if os.access("/tmp", os.W_OK):
        return "/tmp/poc_chain.json"
    home = os.path.expanduser("~")
    if os.access(home, os.W_OK):
        return os.path.join(home, "poc_chain.json")
    return None


def oriented_fano_skew() -> List[List[float]]:
    S = [[0.0] * 7 for _ in range(7)]
    for a, b, c in FANO_LINES:
        S[a][b] += 1.0
        S[b][c] += 1.0
        S[c][a] += 1.0
        S[b][a] -= 1.0
        S[c][b] -= 1.0
        S[a][c] -= 1.0
    return S


S = oriented_fano_skew()
NORM_S = math.sqrt(sum(sum(x * x for x in row) for row in S))


def mat_mul(A: List[List[float]], B: List[List[float]]) -> List[List[float]]:
    n = len(A)
    m = len(B[0])
    p = len(B)
    return [[sum(A[i][k] * B[k][j] for k in range(p)) for j in range(m)] for i in range(n)]


def mat_sub(A: List[List[float]], B: List[List[float]]) -> List[List[float]]:
    return [[A[i][j] - B[i][j] for j in range(len(A[0]))] for i in range(len(A))]


def frobenius_norm(M: List[List[float]]) -> float:
    return math.sqrt(sum(sum(x * x for x in row) for row in M))


def compute_poc(telemetry: List[float]) -> float:
    if len(telemetry) < 7:
        return 0.0
    h = telemetry[-7:]
    min_h = min(h)
    max_h = max(h)
    if max_h - min_h < 1e-9:
        return 0.0
    h_norm = [(x - min_h) / (max_h - min_h) for x in h]
    T = [[h_norm[i] * h_norm[j] for j in range(7)] for i in range(7)]
    C = mat_sub(mat_mul(T, S), mat_mul(S, T))
    score = frobenius_norm(C) / (frobenius_norm(T) * NORM_S + 1e-9)
    return min(1.0, score)


def generate_telemetry(nonce: int, prev_hash: str) -> List[float]:
    seed = f"{nonce}{prev_hash}".encode()
    digest = hashlib.sha256(seed).digest()
    values: List[float] = []
    for i in range(7):
        val = int.from_bytes(digest[i * 4 : (i + 1) * 4], "big") / 2**32
        base = 100 + 20 * math.sin(i * 1.5 + nonce * 0.001)
        noise = 15 * (val - 0.5)
        values.append(base + noise)
    return values


@dataclass
class Block:
    index: int
    timestamp: float
    previous_hash: str
    nonce: int
    telemetry: List[float]
    difficulty: float
    miner: str
    reward: float
    hash: str = ""

    def compute_hash(self) -> str:
        data = (
            f"{self.index}{self.timestamp}{self.previous_hash}{self.nonce}"
            f"{self.telemetry}{self.difficulty}{self.miner}{self.reward}"
        )
        return hashlib.sha256(data.encode()).hexdigest()

    def poc_score(self) -> float:
        return compute_poc(self.telemetry)

    def is_valid(self, expected_difficulty: Optional[float] = None) -> bool:
        if self.hash and self.hash != self.compute_hash():
            return False
        if expected_difficulty is not None and abs(self.difficulty - expected_difficulty) > 1e-12:
            return False
        return self.poc_score() >= self.difficulty

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, d: Dict[str, Any]) -> "Block":
        return cls(**d)


def validate_chain(chain: List[Block]) -> bool:
    if not chain:
        return False
    genesis = chain[0]
    if genesis.index != 0 or genesis.previous_hash != "0" * 64:
        return False
    if genesis.hash != genesis.compute_hash():
        return False
    for i in range(1, len(chain)):
        block = chain[i]
        prev = chain[i - 1]
        if block.index != i:
            return False
        if block.previous_hash != prev.hash:
            return False
        if block.hash != block.compute_hash():
            return False
        if not block.is_valid():
            return False
    return True


class Blockchain:
    def __init__(
        self,
        storage: Optional[str] = None,
        difficulty: float = DIFFICULTY_INITIAL,
        persist: bool = True,
    ) -> None:
        self.storage = get_storage_path(storage) if persist else None
        self.chain: List[Block] = []
        self.difficulty = difficulty
        self.load()

    def load(self) -> None:
        if self.storage and os.path.exists(self.storage):
            try:
                with open(self.storage, "r", encoding="utf-8") as f:
                    data = json.load(f)
                self.chain = [Block.from_dict(b) for b in data["chain"]]
                self.difficulty = float(data.get("difficulty", self.difficulty))
                if not validate_chain(self.chain):
                    raise ValueError("stored chain failed validation")
                return
            except Exception as exc:
                print(f"Failed to load chain: {exc}; starting from genesis.", file=sys.stderr)
        self.create_genesis()

    def save(self) -> None:
        if not self.storage:
            return
        try:
            Path(self.storage).parent.mkdir(parents=True, exist_ok=True)
            data = {"chain": [b.to_dict() for b in self.chain], "difficulty": self.difficulty}
            with open(self.storage, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2)
                f.write("\n")
        except Exception as exc:
            print(f"Failed to save chain: {exc}", file=sys.stderr)

    def create_genesis(self) -> None:
        genesis = Block(
            index=0,
            timestamp=time.time(),
            previous_hash="0" * 64,
            nonce=0,
            telemetry=[0.5] * 7,
            difficulty=self.difficulty,
            miner="GENESIS",
            reward=0.0,
        )
        genesis.hash = genesis.compute_hash()
        self.chain = [genesis]
        self.save()

    def get_last_block(self) -> Block:
        return self.chain[-1]

    def adjust_difficulty(self) -> None:
        if len(self.chain) % ADJUSTMENT_INTERVAL != 0:
            return
        interval_blocks = self.chain[-ADJUSTMENT_INTERVAL:]
        if len(interval_blocks) < ADJUSTMENT_INTERVAL:
            return
        total_time = interval_blocks[-1].timestamp - interval_blocks[0].timestamp
        avg_time = total_time / max(1, ADJUSTMENT_INTERVAL - 1)
        if avg_time > TARGET_BLOCK_TIME * 1.1:
            self.difficulty *= 0.95
        elif avg_time < TARGET_BLOCK_TIME * 0.9:
            self.difficulty *= 1.05
        self.difficulty = max(0.01, min(0.45, self.difficulty))
        self.save()

    def add_block(self, block: Block) -> bool:
        if block.index != len(self.chain):
            return False
        if block.previous_hash != self.get_last_block().hash:
            return False
        if not block.is_valid(expected_difficulty=self.difficulty):
            return False
        if not block.hash:
            block.hash = block.compute_hash()
        self.chain.append(block)
        self.adjust_difficulty()
        self.save()
        return True

    def mine_block(
        self,
        miner_address: str = MINER_ADDRESS,
        max_nonce: int = 500_000,
    ) -> Block:
        nonce = 0
        prev = self.get_last_block()
        start = time.time()
        best = 0.0
        while nonce <= max_nonce:
            telemetry = generate_telemetry(nonce, prev.hash)
            score = compute_poc(telemetry)
            if score > best:
                best = score
            if score >= self.difficulty:
                block = Block(
                    index=prev.index + 1,
                    timestamp=time.time(),
                    previous_hash=prev.hash,
                    nonce=nonce,
                    telemetry=telemetry,
                    difficulty=self.difficulty,
                    miner=miner_address,
                    reward=BLOCK_REWARD,
                )
                block.hash = block.compute_hash()
                if not self.add_block(block):
                    raise RuntimeError("mined block failed validation")
                return block
            nonce += 1
        raise RuntimeError(
            f"no PoC solution in {max_nonce} nonces (best={best:.4f}, difficulty={self.difficulty:.4f})"
        )

    def summary(self) -> Dict[str, Any]:
        last = self.get_last_block()
        return {
            "height": last.index,
            "blocks": len(self.chain),
            "difficulty": self.difficulty,
            "tip": last.hash,
            "storage": self.storage,
            "valid": validate_chain(self.chain),
            "honesty": "Local PoC chain only — not Monero / RandomX / spendable XMR.",
        }


class P2PNode:
    def __init__(self, blockchain: Blockchain, port: int = P2P_PORT) -> None:
        self.blockchain = blockchain
        self.port = port
        self.peers: Set[str] = set()
        self.sock: Optional[socket.socket] = None
        self.running = False
        self._bound_port: Optional[int] = None

    def start_server(self) -> int:
        self.running = True
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        self.sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        self.sock.bind(("127.0.0.1", self.port))
        self._bound_port = int(self.sock.getsockname()[1])
        self.port = self._bound_port
        self.sock.listen(5)
        self.sock.settimeout(0.5)
        threading.Thread(target=self._accept_loop, daemon=True).start()
        return self.port

    def stop(self) -> None:
        self.running = False
        if self.sock is not None:
            try:
                self.sock.close()
            except OSError:
                pass

    def _accept_loop(self) -> None:
        while self.running and self.sock is not None:
            try:
                conn, addr = self.sock.accept()
                threading.Thread(target=self._handle_peer, args=(conn, addr), daemon=True).start()
            except socket.timeout:
                continue
            except OSError:
                break

    def _recv_all(self, conn: socket.socket, limit: int = 1_048_576) -> bytes:
        conn.settimeout(2.0)
        chunks = b""
        while len(chunks) < limit:
            try:
                piece = conn.recv(65536)
            except socket.timeout:
                break
            if not piece:
                break
            chunks += piece
            if len(piece) < 65536:
                break
        return chunks

    def _handle_peer(self, conn: socket.socket, addr: Any) -> None:
        try:
            raw = self._recv_all(conn)
            if not raw:
                return
            msg = json.loads(raw.decode("utf-8"))
            kind = msg.get("type")
            if kind == "new_block":
                block = Block.from_dict(msg["block"])
                if self.blockchain.add_block(block):
                    self.broadcast(msg, exclude=addr[0] if addr else None)
            elif kind == "get_chain":
                resp = {
                    "type": "chain",
                    "chain": [b.to_dict() for b in self.blockchain.chain],
                    "difficulty": self.blockchain.difficulty,
                }
                conn.sendall(json.dumps(resp).encode("utf-8"))
        except Exception as exc:
            print(f"Peer error: {exc}", file=sys.stderr)
        finally:
            conn.close()

    def broadcast(self, message: Dict[str, Any], exclude: Optional[str] = None) -> None:
        payload = json.dumps(message).encode("utf-8")
        for peer in list(self.peers):
            if exclude and peer.startswith(exclude):
                continue
            host, port = _split_peer(peer, self.port)
            try:
                sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
                sock.settimeout(2.0)
                sock.connect((host, port))
                sock.sendall(payload)
                sock.close()
            except OSError:
                pass

    def add_peer(self, peer: str) -> None:
        self.peers.add(peer)

    def sync_chain(self, peer: str) -> bool:
        host, port = _split_peer(peer, self.port)
        try:
            sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            sock.settimeout(3.0)
            sock.connect((host, port))
            sock.sendall(json.dumps({"type": "get_chain"}).encode("utf-8"))
            raw = self._recv_all(sock)
            sock.close()
            resp = json.loads(raw.decode("utf-8"))
            received = [Block.from_dict(b) for b in resp["chain"]]
            if len(received) > len(self.blockchain.chain) and validate_chain(received):
                self.blockchain.chain = received
                self.blockchain.difficulty = float(resp.get("difficulty", received[-1].difficulty))
                self.blockchain.save()
                return True
        except Exception as exc:
            print(f"Sync failed: {exc}", file=sys.stderr)
        return False


def _split_peer(peer: str, default_port: int) -> tuple:
    if ":" in peer:
        host, port_s = peer.rsplit(":", 1)
        return host, int(port_s)
    return peer, default_port


def mine_blocks(chain: Blockchain, count: int, miner: str = MINER_ADDRESS) -> List[Block]:
    mined: List[Block] = []
    for _ in range(count):
        mined.append(chain.mine_block(miner_address=miner))
    return mined


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Proof of Consciousness full node")
    parser.add_argument("--port", type=int, default=P2P_PORT)
    parser.add_argument("--p2p", action="store_true", help="Listen for P2P peers")
    parser.add_argument("--mine", action="store_true", help="Mine until interrupted")
    parser.add_argument("--mine-blocks", type=int, default=0, help="Mine N blocks then exit")
    parser.add_argument("--peer", help="Peer host or host:port")
    parser.add_argument("--sync", help="Sync chain from peer host:port")
    parser.add_argument("--storage", help="Chain JSON path")
    parser.add_argument("--difficulty", type=float, default=DIFFICULTY_INITIAL)
    parser.add_argument("--miner", default=MINER_ADDRESS)
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--interactive", action="store_true")
    parser.add_argument("--no-persist", action="store_true")
    args = parser.parse_args(argv)

    chain = Blockchain(
        storage=args.storage,
        difficulty=args.difficulty,
        persist=not args.no_persist,
    )
    p2p: Optional[P2PNode] = None
    if args.p2p or args.peer or args.sync:
        p2p = P2PNode(chain, args.port)
        p2p.start_server()
        if args.peer:
            p2p.add_peer(args.peer)
        if args.sync:
            p2p.sync_chain(args.sync)

    mined: List[Block] = []
    if args.mine_blocks > 0:
        mined = mine_blocks(chain, args.mine_blocks, miner=args.miner)
        if p2p is not None:
            for block in mined:
                p2p.broadcast({"type": "new_block", "block": block.to_dict()})
    elif args.mine:
        try:
            while True:
                block = chain.mine_block(miner_address=args.miner)
                mined.append(block)
                if p2p is not None:
                    p2p.broadcast({"type": "new_block", "block": block.to_dict()})
                time.sleep(1)
        except KeyboardInterrupt:
            pass

    if args.interactive:
        try:
            while True:
                cmd = input("\n[cmd] mine, show, peers, exit: ").strip().lower()
                if cmd == "mine":
                    block = chain.mine_block(miner_address=args.miner)
                    if p2p is not None:
                        p2p.broadcast({"type": "new_block", "block": block.to_dict()})
                    print(f"Mined {block.index} {block.hash[:12]} score={block.poc_score():.3f}")
                elif cmd == "show":
                    print(json.dumps(chain.summary(), indent=2))
                elif cmd == "peers":
                    print(p2p.peers if p2p else set())
                elif cmd == "exit":
                    break
        except (KeyboardInterrupt, EOFError):
            pass

    result = chain.summary()
    result["mined"] = [b.to_dict() for b in mined]
    result["spec_difficulty_claim"] = DIFFICULTY_SPEC_CLAIM
    result["poc_score_note"] = (
        "Telemetry generator typically scores ~0.23–0.46; spec 0.50 is usually unreachable."
    )

    if args.json or not args.interactive:
        print(json.dumps(result, indent=2))

    if p2p is not None:
        p2p.stop()
    return 0 if result.get("valid") else 1


if __name__ == "__main__":
    raise SystemExit(main())
