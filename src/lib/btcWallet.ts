import { request } from 'sats-connect';

export type Wallet = 'unisat' | 'xverse';

declare global {
  interface Window {
    unisat?: {
      requestAccounts: () => Promise<string[]>;
      getAccounts: () => Promise<string[]>;
      getNetwork: () => Promise<string>;
      switchNetwork: (n: string) => Promise<void>;
      inscribeTransfer?: (ticker: string, amount: string) => Promise<any>;
      sendInscription?: (address: string, inscriptionId: string, options?: any) => Promise<{ txid: string }>;
    };
  }
}

export function detectWallets(): Wallet[] {
  const out: Wallet[] = [];
  if (typeof window !== 'undefined' && window.unisat) out.push('unisat');
  // sats-connect is always available as a module; Xverse browser extension is required at runtime
  if (typeof window !== 'undefined') out.push('xverse');
  return out;
}

export async function connect(wallet: Wallet): Promise<{ address: string }> {
  if (wallet === 'unisat') {
    if (!window.unisat) throw new Error('UniSat not installed');
    const accounts = await window.unisat.requestAccounts();
    return { address: accounts[0] };
  }
  // Xverse
  const res: any = await request('getAccounts', { purposes: ['ordinals' as any, 'payment' as any] } as any);
  if (res.status !== 'success') throw new Error(res.error?.message ?? 'Xverse connect failed');
  const ord = res.result.find((a: any) => a.purpose === 'ordinals') ?? res.result[0];
  return { address: ord.address };
}

/**
 * Inscribe arbitrary text content (the BRC-20 JSON) via the chosen wallet.
 * Returns the reveal txid. Inscription id (txid:i0) is derived best-effort.
 */
export async function inscribeText(wallet: Wallet, content: string): Promise<{ revealTx: string; inscriptionId?: string }> {
  if (wallet === 'xverse') {
    const res: any = await request('ord_inscribe' as any, {
      content,
      contentType: 'text/plain;charset=utf-8',
      payloadType: 'PLAIN_TEXT',
      network: 'Mainnet',
    } as any);
    if (res.status !== 'success') throw new Error(res.error?.message ?? 'Xverse inscribe failed');
    const txid: string = res.result.txid;
    return { revealTx: txid, inscriptionId: `${txid}i0` };
  }

  // UniSat — no generic inscribe API exposed for arbitrary BRC-20 deploy/mint.
  // Use UniSat's hosted inscribe page with the JSON prefilled.
  const encoded = encodeURIComponent(content);
  const url = `https://unisat.io/inscribe?type=brc20&content=${encoded}`;
  window.open(url, '_blank', 'noopener');
  throw new Error('UNISAT_HOSTED_FLOW: Complete the inscription in the new UniSat tab, then paste the reveal txid back here.');
}
