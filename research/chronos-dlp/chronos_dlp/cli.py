"""Minimal CLI for a reproducible simulation-only Chronos DLP demo."""
import argparse, json, math
from .core import Anchor, demo_components, spectral_signal, closure_report

def main():
    p = argparse.ArgumentParser(description="Chronos DLP v0.1 (simulation only)")
    p.add_argument("--duration", type=float, default=1.0)
    p.add_argument("--samples", type=int, default=1000)
    args = p.parse_args()
    if not math.isfinite(args.duration) or args.duration <= 0 or args.samples < 2:
        p.error("duration must be positive and finite; samples >= 2")
    anchor = Anchor("demo-anchor")
    comps = demo_components()
    samples = [spectral_signal(args.duration*i/(args.samples-1), comps) for i in range(args.samples)]
    closure = closure_report((0.0, 0.0), (0.0, 0.0))
    report = {"protocol":"DLP-0.1", "status":"SIMULATED", "anchor":anchor.label,
              "sample_count":len(samples), "signal_min":min(samples), "signal_max":max(samples),
              "closure": {"distance":closure.distance,"closed":closure.closed,"status":closure.status},
              "claim_limit":"No physical temporal displacement or CTC demonstrated."}
    print(json.dumps(report, indent=2))
if __name__ == "__main__": main()
