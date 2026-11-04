import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowRightLeft, Copy, LockKeyhole, Shield } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { PageHead } from '@/components/PageHead';
import LockVerifier from '@/components/atomic-swap/LockVerifier';
import SwapRequestForm from '@/components/atomic-swap/SwapRequestForm';
import { SWAP } from '@/lib/atomicSwap';

const steps = [
  ['Taker locks BTC first', 'BTC timeout: 144 blocks. Agree both locks and refund paths before funding.'],
  ['Maker locks EXCAL second', 'EXCAL timeout: 288 fork blocks. Wall time varies and is confirmed at lock time.'],
  ['Taker claims EXCAL', 'Claiming EXCAL reveals the secret. Use a fresh secret per swap, never reused.'],
  ['Maker claims BTC', 'The revealed secret enables the maker’s BTC claim. No completed swap is claimed here.'],
];

export default function AtomicSwap() {
  return <div className="relative z-10 min-h-screen bg-background text-foreground">
    <PageHead title="EXCAL ↔ BTC Atomic Swap Portal" description="EXCAL/BTC BTC-first atomic swap offer, lock commitment verifier, and swap request drafts. 1:1 offer, chain fees only. No completed atomic swap yet." path="/atomic-swap" />
    <header className="border-b border-border"><div className="max-w-6xl mx-auto px-5 py-5 flex flex-wrap gap-5 justify-between items-center"><Button asChild variant="link" className="p-0"><Link to="/"><ArrowLeft />Aetherion Oracle</Link></Button><nav aria-label="Atomic swap sections" className="flex flex-wrap gap-5 text-xs"><a href="#terms" className="hover:text-primary">Offer</a><a href="#how-it-works" className="hover:text-primary">BTC-first flow</a><a href="#verifier" className="hover:text-primary">Lock verifier</a><a href="#request" className="hover:text-primary">Request</a></nav></div></header>
    <main className="max-w-6xl mx-auto px-5">
      <section className="py-12 sm:py-16">
        <p className="text-primary text-xs mb-5 flex items-center gap-2"><ArrowRightLeft size={16} />EXCALIBUR / BITCOIN · BTC-FIRST</p>
        <h1 className="text-3xl sm:text-5xl font-semibold leading-tight max-w-4xl">EXCAL ↔ BTC Atomic Swap Portal</h1>
        <p className="max-w-2xl mt-5 text-muted-foreground leading-7">A direct 1:1 swap offer with no spread and no operator fee. Chain fees only. Review the terms and public locks before any funding.</p>
        <div className="mt-7 flex flex-wrap gap-3"><Button asChild><a href="#request">Request a swap<ArrowRight /></a></Button><Button asChild variant="outline"><a href="#verifier"><Shield />Verify a lock</a></Button></div>
        <div className="mt-10 border-l-2 border-primary bg-muted px-5 py-4" role="status"><p className="font-semibold">{SWAP.status}</p><p className="mt-2 text-sm text-muted-foreground leading-6">The first-sponsor invitation was sent to Alice (Chainquiry) on {SWAP.invitationDate} and has not been accepted yet.</p></div>
      </section>
      <section id="terms" className="scroll-mt-8 border-t border-border py-10">
        <p className="text-xs text-primary mb-3">01 / OFFER & CHAIN FACTS</p><h2 className="text-2xl font-semibold">1 EXCAL = 1 BTC</h2>
        <p className="mt-3 text-sm text-muted-foreground">This is the maker’s swap offer, not a claim about EXCAL’s market price.</p>
        <dl className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-7">{[['Spread / operator fee', 'None / none'], ['Fees', 'Chain fees only'], ['Ceiling per swap', `${SWAP.ceiling} BTC ↔ ${SWAP.ceiling} EXCAL`], ['Small pilot · 1:1', '0.01–0.1 BTC ↔ 0.01–0.1 EXCAL']].map(([label, value]) => <div key={label} className="border-t border-border pt-4"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="text-sm mt-2 font-semibold">{value}</dd></div>)}</dl>
        <p className="mt-6 text-primary text-sm">Recording rule: amount in = amount recorded.</p>
        <dl className="mt-8 grid sm:grid-cols-2 gap-x-10 text-sm">{[['Fork tip (supplied snapshot)', SWAP.forkTip.toLocaleString('en-US')], ['Bridge lock activation', SWAP.bridgeActivation.toLocaleString('en-US')], ['Bridge lock live from', SWAP.bridgeLive.toLocaleString('en-US')], ['Fork HTLC live since', SWAP.htlcLive.toLocaleString('en-US')], ['QHTLC live since', SWAP.qhtlcLive.toLocaleString('en-US')]].map(([key, value]) => <div key={key} className="flex justify-between gap-4 py-3 border-b border-border"><dt className="text-muted-foreground">{key}</dt><dd>{value}</dd></div>)}</dl>
      </section>
      <section id="how-it-works" className="scroll-mt-8 border-t border-border py-10"><p className="text-xs text-primary mb-3">02 / HOW IT WORKS</p><h2 className="text-2xl font-semibold">BTC first. EXCAL second.</h2><ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-7">{steps.map(([title, detail], i) => <li key={title} className="border-t border-border pt-5"><span className="text-primary text-sm">0{i + 1}</span><h3 className="font-semibold mt-3">{title}</h3><p className="text-sm leading-6 text-muted-foreground mt-3">{detail}</p></li>)}</ol><p className="mt-6 text-sm leading-6 text-muted-foreground">Block counts across different chains are not comparable wall clocks. Confirm actual expiry ordering and sufficient claim/refund margins at lock time; do not fund if the agreed timeouts are unsafe.</p></section>
      <section className="border-t border-border py-10"><h2 className="text-2xl font-semibold flex gap-3 items-center"><LockKeyhole className="text-primary" />Maker public identifiers</h2><p className="mt-3 text-sm text-muted-foreground">Public reference identifiers only. The BTC address is not a verified per-swap HTLC funding destination.</p><dl className="mt-6 space-y-4">{[['Maker pubkey', SWAP.makerPubkey], ['Maker BTC', SWAP.makerBtc], ['Maker EXCAL lock', SWAP.makerExcalLock]].map(([label, value]) => <div key={label} className="flex items-start gap-3 border-b border-border pb-4"><div className="min-w-0 flex-1"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="font-mono text-sm break-all mt-2">{value}</dd></div><Button size="icon" variant="ghost" aria-label={`Copy ${label}`} title={`Copy ${label}`} onClick={async () => { try { await navigator.clipboard.writeText(value); toast.success(`${label} copied`); } catch { toast.error('Clipboard unavailable. Select and copy the identifier.'); } }}><Copy /></Button></div>)}</dl></section>
      <LockVerifier /><SwapRequestForm />
      <section className="py-10 border-t border-border"><h2 className="text-xl font-semibold">Safety & scope</h2><p className="mt-3 text-sm text-muted-foreground leading-7 max-w-3xl">This portal never asks for a private key, signs transactions, or broadcasts. Never share a recovery phrase or unrevealed swap secret. Verify both chains’ lock scripts, funding, timeouts, and refund paths independently before committing funds. This page makes no claim of genesis control or a completed atomic swap.</p></section>
    </main><footer className="border-t border-border py-6 px-5 text-center text-xs text-muted-foreground">EXCAL ↔ BTC · Read-only portal · Chain fees only</footer>
  </div>;
}