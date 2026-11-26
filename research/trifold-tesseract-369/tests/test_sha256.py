import hashlib, os, sys, unittest
sys.path.insert(0,os.path.dirname(os.path.dirname(__file__)))
from trifold_sha256 import IV, compress, pad_one_block, digest_one_block

class SHA256Test(unittest.TestCase):
    def test_known_abc(self):
        self.assertEqual(digest_one_block(b"abc").hex(), hashlib.sha256(b"abc").hexdigest())
    def test_random_single_block_messages(self):
        for n in range(56):
            msg=bytes((i*17+n)%256 for i in range(n))
            self.assertEqual(digest_one_block(msg),hashlib.sha256(msg).digest())
    def test_fold_labels_do_not_change_result(self):
        block=bytes(range(64))
        self.assertEqual(compress(IV,block,folded=True),compress(IV,block,folded=False))
    def test_invalid_block(self):
        with self.assertRaises(ValueError): compress(IV,b"")
    def test_padding_limit(self):
        with self.assertRaises(ValueError): pad_one_block(b"x"*56)

if __name__=="__main__": unittest.main()
