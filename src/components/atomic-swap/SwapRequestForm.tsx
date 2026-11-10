import { useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { createSwapRequest, swapAmount } from '@/lib/atomicSwap';

export default function SwapRequestForm() {
  const [form, setForm] = useState({ amount: '0.01', contact: '', btcAddress: '', excalAddress: '', note: '', acknowledged: false });
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  function update(key: string, value: string | boolean) { setForm(prev => ({ ...prev, [key]: value })); setDraft(''); setError(''); }
  let quote = 'Enter a valid amount';
  try { const amount = swapAmount(form.amount); quote = `${amount.amount} BTC ↔ ${amount.amount} EXCAL${amount.pilot ? ' · Small pilot' : ''}`; } catch { /* invalid input has no quote */ }
  return <section id="request" className="scroll-mt-8 py-10 border-t border-border">
    <p className="text-xs text-primary mb-3">04 / SWAP REQUEST</p>
    <h2 className="text-2xl font-semibold">Prepare a swap request</h2>
    <p className="mt-3 text-sm leading-6 text-muted-foreground">Requests are local drafts only. No delivery destination has been supplied; nothing is submitted, signed, locked, or broadcast.</p>
    <form className="mt-6 max-w-3xl space-y-5" onSubmit={e => { e.preventDefault(); setError(''); setDraft(''); try { setDraft(JSON.stringify(createSwapRequest(form), null, 2)); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to prepare request.'); } }}>
      <div className="grid sm:grid-cols-2 gap-5">
        <div><Label htmlFor="swap-amount">BTC amount (ceiling 47.75)</Label><Input id="swap-amount" className="mt-2" inputMode="decimal" value={form.amount} onChange={e => update('amount', e.target.value)} required /></div>
        <div><Label htmlFor="swap-contact">Contact (email or handle)</Label><Input id="swap-contact" className="mt-2" value={form.contact} onChange={e => update('contact', e.target.value)} required /></div>
      </div>
      <p className="text-primary text-sm" aria-live="polite">{quote}</p>
      <div><Label htmlFor="btc-receive">Your public BTC receiving address</Label><Input id="btc-receive" className="mt-2" value={form.btcAddress} onChange={e => update('btcAddress', e.target.value)} required /></div>
      <div><Label htmlFor="excal-receive">Your public EXCAL receiving address</Label><Input id="excal-receive" className="mt-2" value={form.excalAddress} onChange={e => update('excalAddress', e.target.value)} required /></div>
      <div><Label htmlFor="swap-note">Notes (public information only)</Label><Textarea id="swap-note" className="mt-2" value={form.note} onChange={e => update('note', e.target.value)} /></div>
      <div className="flex gap-3 items-start"><Checkbox id="swap-ack" checked={form.acknowledged} onCheckedChange={v => update('acknowledged', v === true)} /><Label htmlFor="swap-ack" className="leading-6">I acknowledge the 1:1 offer, chain fees only, BTC-first order, 144 BTC / 288 fork-block timeouts, and a fresh secret for every swap. This request contains no secret or private key.</Label></div>
      <Button type="submit"><FileText />Prepare request</Button>
      {error && <p role="alert" className="text-destructive text-sm">{error}</p>}
      {draft && <div className="space-y-4"><p role="status" className="text-primary text-sm">Request prepared locally — not submitted.</p><pre className="bg-muted border border-border rounded-md p-4 text-xs whitespace-pre-wrap break-all">{draft}</pre><Button type="button" variant="outline" onClick={() => { const url = URL.createObjectURL(new Blob([draft], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = 'excal-btc-swap-request.json'; a.click(); URL.revokeObjectURL(url); }}><Download />Download request</Button></div>}
    </form>
  </section>;
}