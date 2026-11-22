import { useState } from 'react';
import { Download, FileText, KeyRound, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import {
  createSwapRequest,
  createGaslessExcalHtlcDraft,
  generateHtlcSecretCommitment,
  swapAmount,
} from '@/lib/atomicSwap';

export default function SwapRequestForm() {
  const [form, setForm] = useState({
    amount: '0.01',
    contact: '',
    btcAddress: '',
    excalAddress: '',
    note: '',
    acknowledged: false,
    isGasless: true,
    hashHex: '',
  });
  const [generatedSecret, setGeneratedSecret] = useState<{ secretHex: string; hashHex: string } | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');

  function update(key: string, value: string | boolean) {
    setForm(prev => ({ ...prev, [key]: value }));
    setDraft('');
    setError('');
  }

  function handleGenerateSecret() {
    try {
      const creds = generateHtlcSecretCommitment();
      setGeneratedSecret(creds);
      update('hashHex', creds.hashHex);
    } catch {
      setError('Unable to generate secure random secret commitment in browser.');
    }
  }

  let quote = 'Enter a valid amount';
  try {
    const amount = swapAmount(form.amount);
    quote = `${amount.amount} BTC ↔ ${amount.amount} EXCAL${amount.pilot ? ' · Small pilot' : ''}`;
  } catch {
    /* invalid input has no quote */
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setDraft('');
    try {
      if (form.isGasless) {
        const gaslessDraft = createGaslessExcalHtlcDraft({
          amount: form.amount,
          contact: form.contact,
          btcAddress: form.btcAddress,
          excalAddress: form.excalAddress,
          hashHex: form.hashHex,
          note: form.note,
          acknowledged: form.acknowledged,
        });
        setDraft(JSON.stringify(gaslessDraft, null, 2));
      } else {
        const standardDraft = createSwapRequest(form);
        setDraft(JSON.stringify(standardDraft, null, 2));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to prepare request.');
    }
  }

  return (
    <section id="request" className="scroll-mt-8 py-10 border-t border-border">
      <p className="text-xs text-primary mb-3">04 / SWAP REQUEST</p>
      <h2 className="text-2xl font-semibold">Prepare a swap request</h2>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        Requests are local drafts only. No delivery destination has been supplied; nothing is submitted, signed, locked, or broadcast.
      </p>

      <form className="mt-6 max-w-3xl space-y-5" onSubmit={handleSubmit}>
        <div className="grid sm:grid-cols-2 gap-5">
          <div>
            <Label htmlFor="swap-amount">BTC amount (ceiling 47.75)</Label>
            <Input
              id="swap-amount"
              className="mt-2"
              inputMode="decimal"
              value={form.amount}
              onChange={e => update('amount', e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="swap-contact">Contact (email or handle)</Label>
            <Input
              id="swap-contact"
              className="mt-2"
              value={form.contact}
              onChange={e => update('contact', e.target.value)}
              required
            />
          </div>
        </div>

        <p className="text-primary text-sm" aria-live="polite">
          {quote}
        </p>

        <div>
          <Label htmlFor="btc-receive">Your public BTC receiving address</Label>
          <Input
            id="btc-receive"
            className="mt-2 font-mono text-sm"
            value={form.btcAddress}
            onChange={e => update('btcAddress', e.target.value)}
            required
            placeholder="e.g. bc1q..."
          />
        </div>

        <div>
          <Label htmlFor="excal-receive">Your public EXCAL receiving address</Label>
          <Input
            id="excal-receive"
            className="mt-2 font-mono text-sm"
            value={form.excalAddress}
            onChange={e => update('excalAddress', e.target.value)}
            required
            placeholder="e.g. 0094..."
          />
        </div>

        {/* Gasless EXCAL HTLC Configuration */}
        <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <Label htmlFor="gasless-mode" className="font-semibold text-sm cursor-pointer">
                Gasless EXCAL HTLC Mode (Solver Sponsored)
              </Label>
            </div>
            <Checkbox
              id="gasless-mode"
              checked={form.isGasless}
              onCheckedChange={v => update('isGasless', v === true)}
            />
          </div>
          <p className="text-xs text-muted-foreground leading-5">
            When enabled, the taker pays 0 gas. The solver / counterparty pays on-chain fees to lock and deploy. You provide only the 32-byte secret hash <span className="font-mono">H = SHA-256(S)</span>.
          </p>

          {form.isGasless && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="hash-hex" className="text-xs">
                  Secret Hash H (32 bytes hex)
                </Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs flex items-center gap-1.5"
                  onClick={handleGenerateSecret}
                >
                  <KeyRound className="h-3 w-3" />
                  Generate Local Secret H
                </Button>
              </div>
              <Input
                id="hash-hex"
                className="font-mono text-xs"
                placeholder="64 hex characters (SHA-256 of S)"
                value={form.hashHex}
                onChange={e => update('hashHex', e.target.value)}
                required={form.isGasless}
              />
              {generatedSecret && (
                <div className="bg-background/80 border border-border p-3 rounded text-xs space-y-1">
                  <p className="font-semibold text-primary">Your Secret Preimage S (SAVE OFFLINE!):</p>
                  <p className="font-mono break-all text-muted-foreground">{generatedSecret.secretHex}</p>
                  <p className="text-[11px] text-destructive">
                    Never share S with anyone or include it in requests. Reveal S only on-chain when claiming.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        <div>
          <Label htmlFor="swap-note">Notes (public information only)</Label>
          <Textarea
            id="swap-note"
            className="mt-2"
            value={form.note}
            onChange={e => update('note', e.target.value)}
          />
        </div>

        <div className="flex gap-3 items-start">
          <Checkbox
            id="swap-ack"
            checked={form.acknowledged}
            onCheckedChange={v => update('acknowledged', v === true)}
          />
          <Label htmlFor="swap-ack" className="leading-6 text-sm">
            I acknowledge the 1:1 offer, chain fees only, BTC-first order, 144 BTC / 288 fork-block timeouts, and a fresh secret for every swap. This request contains no secret or private key.
          </Label>
        </div>

        <Button type="submit">
          <FileText />
          Prepare {form.isGasless ? 'gasless' : 'standard'} request
        </Button>

        {error && <p role="alert" className="text-destructive text-sm">{error}</p>}

        {draft && (
          <div className="space-y-4">
            <p role="status" className="text-primary text-sm">
              Request prepared locally — not submitted.
            </p>
            <pre className="bg-muted border border-border rounded-md p-4 text-xs whitespace-pre-wrap break-all font-mono">
              {draft}
            </pre>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const fileName = form.isGasless ? 'gasless-excal-htlc-request.json' : 'excal-btc-swap-request.json';
                const url = URL.createObjectURL(new Blob([draft], { type: 'application/json' }));
                const a = document.createElement('a');
                a.href = url;
                a.download = fileName;
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              <Download />
              Download {form.isGasless ? 'gasless' : 'swap'} request
            </Button>
          </div>
        )}
      </form>
    </section>
  );
}