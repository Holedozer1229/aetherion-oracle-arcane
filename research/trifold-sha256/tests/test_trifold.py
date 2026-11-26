import unittest, hashlib, sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
from trifold_sha256 import sha256_batch_serial, sha256_batch_trifold, sha256_one

class TriFoldTests(unittest.TestCase):
    def test_identical_digests(self):
        data=[b"",b"abc",b"x"*4096,bytes(range(255))]
        self.assertEqual(sha256_batch_serial(data),sha256_batch_trifold(data))
    def test_order_preserved(self):
        data=[str(i).encode()*3000 for i in range(17)]
        self.assertEqual([hashlib.sha256(x).digest() for x in data],sha256_batch_trifold(data))
    def test_small_batch_fallback(self):
        data=[b"a",b"b"]
        self.assertEqual(sha256_batch_serial(data),sha256_batch_trifold(data))
    def test_empty_batch(self):
        self.assertEqual([],sha256_batch_trifold([]))
    def test_standard_digest(self):
        self.assertEqual(sha256_one(b"abc").hex(),"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
if __name__ == "__main__": unittest.main()
