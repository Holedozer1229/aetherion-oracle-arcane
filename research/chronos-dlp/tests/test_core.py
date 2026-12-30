import math, unittest
from chronos_dlp.core import SpectralComponent, spectral_signal, closure_report, demo_components

class DLPTests(unittest.TestCase):
    def test_zero_weight(self): self.assertAlmostEqual(spectral_signal(2.0,[SpectralComponent(3,0)]),0)
    def test_determinism(self): self.assertEqual(spectral_signal(.5,demo_components()),spectral_signal(.5,demo_components()))
    def test_finite(self): self.assertTrue(math.isfinite(spectral_signal(1,demo_components())))
    def test_loop_closes(self): self.assertTrue(closure_report((1,2),(1,2)).closed)
    def test_open_path(self): self.assertFalse(closure_report((0,0),(1,0)).closed)
    def test_tolerance(self): self.assertTrue(closure_report((0,),(1e-4,),1e-3).closed)
    def test_bad_dimensions(self):
        with self.assertRaises(ValueError): closure_report((0,),(0,1))
    def test_nonfinite(self):
        with self.assertRaises(ValueError): spectral_signal(float('nan'),demo_components())
if __name__ == '__main__': unittest.main()
