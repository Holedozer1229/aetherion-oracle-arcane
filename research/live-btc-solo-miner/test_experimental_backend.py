import hashlib, os, sys, unittest
sys.path.insert(0, os.path.dirname(__file__))
from experimental_backend import sha256_engine, sha256d_engine
from miner import sha256d, compact_target

class ExperimentalBackendTests(unittest.TestCase):
    def test_sha256_vectors(self):
        msgs=(b"",b"abc",b"x"*55,b"x"*56,b"x"*64,b"x"*80,bytes(range(255)))
        for msg in msgs:
            self.assertEqual(sha256_engine(msg),hashlib.sha256(msg).digest(),f"length={len(msg)}")
    def test_sha256d_header_length(self):
        msg=bytes(range(80))
        expected=hashlib.sha256(hashlib.sha256(msg).digest()).digest()
        self.assertEqual(sha256d_engine(msg),expected)
    def test_scanner_backend_dispatch(self):
        msg=b"test"
        self.assertEqual(sha256d(msg,"reference"),hashlib.sha256(hashlib.sha256(msg).digest()).digest())
    def test_target(self):
        self.assertEqual(compact_target(0x1d00ffff),0x00ffff << (8*(0x1d-3)))
if __name__=="__main__":unittest.main()
