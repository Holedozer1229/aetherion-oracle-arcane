import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { verifyLockCommitment } from '@/lib/atomicSwap';

export default function LockVerifier() {
  const [script, setScript] = useState('');
  const [output, setOutput] = useState('');
  const [result, setResult] = useState<{ matches: boolean; computed: string } | null>(null);
  const [error, setError] = useState('');
  const reset = () => { setResult(null); setError(''); };
  return <section id="verifier" className="scroll-mt-8 py-10 border-t border-border">
    <p className="text-xs text-primary mb-3">03 / IN-BROWSER LOCK VERIFIER</p>
    <h2 className="text-2xl font-semibold flex items-center gap-3"><ShieldCheck className="text-primary" />Check a BTC lock commitment</h2>
    <p className="text-muted-foreground text-sm leading-6 mt-3 max-w-3xl">Compare a public witness script with a BTC P2WSH output script locally. A match proves only the script commitment, not HTLC safety, funding, confirmation, ownership, or swap completion. EXCAL/QHTLC verification requires the fork’s agreed script specification.</p>
    <form className="mt-6 max-w-3xl space-y-5" onSubmit={e => { e.preventDefault(); reset(); try { setResult(verifyLockCommitment(script, output)); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to check this lock.'); } }}>
      <div><Label htmlFor="witness-script">Public witness script (hex)</Label><Textarea id="witness-script" className="mt-2 font-mono" value={script} onChange={e => { setScript(e.target.value); reset(); }} required placeholder="Witness script hexadecimal" /></div>
      <div><Label htmlFor="output-script">BTC output script (hex)</Label><Textarea id="output-script" className="mt-2 font-mono" value={output} onChange={e => { setOutput(e.target.value); reset(); }} required placeholder="0020 + 64 hexadecimal characters" /></div>
      <Button type="submit"><ShieldCheck />Verify commitment</Button>
      {error && <p role="alert" className="text-destructive text-sm">{error}</p>}
      {result && <div role="status" className="border border-border rounded-md p-4 bg-muted text-sm"><strong className={result.matches ? 'text-primary' : 'text-destructive'}>{result.matches ? 'Commitment matches — not a completed swap' : 'Commitment mismatch — do not fund this output'}</strong><p className="mt-2 break-all">Computed output: {result.computed}</p></div>}
    </form>
  </section>;
}