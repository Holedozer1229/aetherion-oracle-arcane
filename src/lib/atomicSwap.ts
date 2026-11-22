import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';

export const SWAP = {
  forkTip: 40445, bridgeActivation: 39200, bridgeLive: 39203,
  htlcLive: 36010, qhtlcLive: 40040,
  btcTimeout: 144, excalTimeout: 288, ceiling: '47.75',
  pilotMin: '0.01', pilotMax: '0.1',
  status: 'No completed atomic swap yet', invitationDate: '2026-11-03',
  makerPubkey: '02e8311342cb7accd4edef31462fcda1ef56bfbf7d4f03d3c8872dbec9a1bba1b3',
  makerBtc: 'bc1qj37xg5qmyedwfe70cz0f385cxmf6642kcznjdg',
  makerExcalLock: '00947c64501b265ae4e7cfc09e989e9836d3ad5556',
} as const;

export function swapAmount(value: string): { amount: string; units: bigint; pilot: boolean } {
  const text = value.trim();
  if (!/^\d+(\.\d{1,8})?$/.test(text)) throw new Error('Enter a positive amount with up to 8 decimal places.');
  const [whole, fraction = ''] = text.split('.');
  const units = BigInt(whole) * 100000000n + BigInt(fraction.padEnd(8, '0'));
  if (units <= 0n || units > 4775000000n) throw new Error('Amount must be greater than zero and no more than 47.75 BTC.');
  return { amount: text, units, pilot: units >= 1000000n && units <= 10000000n };
}

/** Read-only P2WSH commitment comparison, not transaction or HTLC validation. */
export function verifyLockCommitment(scriptHex: string, outputHex: string) {
  const script = scriptHex.trim();
  const output = outputHex.trim().toLowerCase();
  if (!/^(?:[0-9a-fA-F]{2})+$/.test(script) || script.length > 20000) throw new Error('Witness script must be valid hexadecimal, at most 10,000 bytes.');
  if (!/^0020[0-9a-f]{64}$/.test(output)) throw new Error('Expected a BTC P2WSH output script: 0020 followed by a 32-byte hash.');
  const computed = `0020${bytesToHex(sha256(hexToBytes(script)))}`;
  return { computed, matches: computed === output };
}

export function createSwapRequest(input: { amount: string; contact: string; btcAddress: string; excalAddress: string; note: string; acknowledged: boolean }) {
  const amount = swapAmount(input.amount);
  if (!input.contact.trim() || !input.btcAddress.trim() || !input.excalAddress.trim()) throw new Error('Provide a contact and both public receiving addresses.');
  if (!input.acknowledged) throw new Error('Acknowledge the swap terms before preparing a request.');
  return {
    type: 'swap-request-draft', status: 'Not submitted — not a lock or completed swap',
    contact: input.contact.trim(), btcReceivingAddress: input.btcAddress.trim(), excalReceivingAddress: input.excalAddress.trim(),
    btcAmount: amount.amount, excalAmount: amount.amount, recordedAmount: amount.amount,
    rate: '1:1 offer; not a market price', operatorFee: 0, spread: 0, fees: 'Chain fees only',
    btcTimeoutBlocks: SWAP.btcTimeout, excalTimeoutForkBlocks: SWAP.excalTimeout,
    secretPolicy: 'Fresh secret per swap, never reused; do not include it in this request',
    note: input.note.trim(),
  };
}

export type GaslessExcalHtlcInput = {
  amount: string;
  contact: string;
  btcAddress: string;
  excalAddress: string;
  hashHex?: string;
  note?: string;
  acknowledged: boolean;
};

export type GaslessExcalHtlcDraft = {
  type: 'gasless-excal-htlc-draft';
  status: 'Not submitted — local draft only';
  gasless: true;
  sponsorPolicy: 'solver-sponsored-gas';
  contact: string;
  btcReceivingAddress: string;
  excalReceivingAddress: string;
  btcAmount: string;
  excalAmount: string;
  recordedAmount: string;
  rate: '1:1 offer; not a market price';
  operatorFee: 0;
  spread: 0;
  gasSponsorship: '0 gas for taker; solver pays all L1/fork gas fees';
  secretHashHex: string;
  btcTimeoutBlocks: number;
  excalTimeoutForkBlocks: number;
  commitmentCheckNotice: string;
  secretPolicy: string;
  note: string;
};

export function generateHtlcSecretCommitment(preimageBytes?: Uint8Array): {
  secretHex: string;
  hashHex: string;
} {
  const secret = preimageBytes ?? (typeof crypto !== 'undefined' && crypto.getRandomValues
    ? crypto.getRandomValues(new Uint8Array(32))
    : new Uint8Array(32));
  const hash = sha256(secret);
  return {
    secretHex: bytesToHex(secret),
    hashHex: bytesToHex(hash),
  };
}

export function createGaslessExcalHtlcDraft(input: GaslessExcalHtlcInput): GaslessExcalHtlcDraft {
  const amount = swapAmount(input.amount);
  if (!input.contact.trim() || !input.btcAddress.trim() || !input.excalAddress.trim()) {
    throw new Error('Provide a contact and both public receiving addresses.');
  }
  if (!input.acknowledged) {
    throw new Error('Acknowledge the swap terms before preparing a request.');
  }

  let hashHex = input.hashHex?.trim();
  if (!hashHex) {
    throw new Error('Provide a 32-byte secret hash (SHA-256 of secret S) for the HTLC.');
  }
  if (!/^[0-9a-fA-F]{64}$/.test(hashHex)) {
    throw new Error('Secret hash must be exactly 64 hexadecimal characters (32 bytes).');
  }

  return {
    type: 'gasless-excal-htlc-draft',
    status: 'Not submitted — local draft only',
    gasless: true,
    sponsorPolicy: 'solver-sponsored-gas',
    contact: input.contact.trim(),
    btcReceivingAddress: input.btcAddress.trim(),
    excalReceivingAddress: input.excalAddress.trim(),
    btcAmount: amount.amount,
    excalAmount: amount.amount,
    recordedAmount: amount.amount,
    rate: '1:1 offer; not a market price',
    operatorFee: 0,
    spread: 0,
    gasSponsorship: '0 gas for taker; solver pays all L1/fork gas fees',
    secretHashHex: hashHex.toLowerCase(),
    btcTimeoutBlocks: SWAP.btcTimeout,
    excalTimeoutForkBlocks: SWAP.excalTimeout,
    commitmentCheckNotice:
      'P2WSH commitment check only, not HTLC or chain validation, until an authoritative fork script specification is supplied.',
    secretPolicy:
      'Keep secret S offline. Do not share secret S with solver or relayer. Only reveal S when claiming on-chain.',
    note: (input.note ?? '').trim(),
  };
}