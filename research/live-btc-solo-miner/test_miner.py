import unittest, hashlib
from miner import sha256d, compact_target

class MinerTests(unittest.TestCase):
 def test_sha256d_vector(self):
  self.assertEqual(sha256d(b""), hashlib.sha256(hashlib.sha256(b"").digest()).digest())
 def test_target(self):
  self.assertEqual(compact_target(0x1d00ffff),0x00ffff << (8*(0x1d-3)))
 def test_invalid_compact(self):
  with self.assertRaises(ValueError): compact_target(0x01800001)
if __name__=="__main__": unittest.main()
