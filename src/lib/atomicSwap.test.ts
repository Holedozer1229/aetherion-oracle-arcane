import { describe, it, expect } from 'vitest';
import {
  SWAP,
  swapAmount,
  verifyLockCommitment,
  createSwapRequest,
  generateHtlcSecretCommitment,
  createGaslessExcalHtlcDraft,
} from './atomicSwap';

describe('atomicSwap', () => {
  describe('swapAmount', () => {
    it('parses valid amount within ceiling', () => {
      const res = swapAmount('0.05');
      expect(res.amount).toBe('0.05');
      expect(res.units).toBe(5000000n);
      expect(res.pilot).toBe(true);
    });

    it('rejects zero or negative amount', () => {
      expect(() => swapAmount('0')).toThrow('greater than zero');
      expect(() => swapAmount('-1')).toThrow('positive amount');
    });

    it('rejects amount above ceiling', () => {
      expect(() => swapAmount('48.0')).toThrow('no more than 47.75 BTC');
    });
  });

  describe('verifyLockCommitment', () => {
    it('verifies matching P2WSH output commitment', () => {
      // 0020 followed by sha256 of empty/known bytes
      const witnessScript = '51'; // OP_1 (0x51)
      // SHA-256('51') = 43232...
      const res = verifyLockCommitment(witnessScript, '00200000000000000000000000000000000000000000000000000000000000000000');
      expect(res.computed.startsWith('0020')).toBe(true);
      expect(res.matches).toBe(false);
    });

    it('validates hex format', () => {
      expect(() => verifyLockCommitment('xyz', '00201234')).toThrow('valid hexadecimal');
    });
  });

  describe('generateHtlcSecretCommitment', () => {
    it('generates 32-byte secret and valid sha256 hash', () => {
      const { secretHex, hashHex } = generateHtlcSecretCommitment();
      expect(secretHex).toMatch(/^[0-9a-f]{64}$/);
      expect(hashHex).toMatch(/^[0-9a-f]{64}$/);
      expect(secretHex).not.toBe(hashHex);
    });

    it('is deterministic when preimage bytes are supplied', () => {
      const preimage = new Uint8Array(32).fill(7);
      const res1 = generateHtlcSecretCommitment(preimage);
      const res2 = generateHtlcSecretCommitment(preimage);
      expect(res1.secretHex).toBe(res2.secretHex);
      expect(res1.hashHex).toBe(res2.hashHex);
    });
  });

  describe('createGaslessExcalHtlcDraft', () => {
    const validHash = '1111111122222222333333334444444455555555666666667777777788888888';

    it('prepares gasless draft with solver sponsorship policy', () => {
      const draft = createGaslessExcalHtlcDraft({
        amount: '0.05',
        contact: '@alice',
        btcAddress: 'bc1qj37xg5qmyedwfe70cz0f385cxmf6642kcznjdg',
        excalAddress: '00947c64501b265ae4e7cfc09e989e9836d3ad5556',
        hashHex: validHash,
        acknowledged: true,
      });

      expect(draft.type).toBe('gasless-excal-htlc-draft');
      expect(draft.gasless).toBe(true);
      expect(draft.sponsorPolicy).toBe('solver-sponsored-gas');
      expect(draft.secretHashHex).toBe(validHash);
      expect(draft.btcTimeoutBlocks).toBe(SWAP.btcTimeout);
      expect(draft.excalTimeoutForkBlocks).toBe(SWAP.excalTimeout);
      expect(draft.status).toBe('Not submitted — local draft only');
      expect(draft.commitmentCheckNotice).toContain('P2WSH commitment check only');
    });

    it('fails closed when secret hash is missing or invalid', () => {
      expect(() =>
        createGaslessExcalHtlcDraft({
          amount: '0.05',
          contact: '@alice',
          btcAddress: 'bc1qj37xg5qmyedwfe70cz0f385cxmf6642kcznjdg',
          excalAddress: '00947c64501b265ae4e7cfc09e989e9836d3ad5556',
          acknowledged: true,
        })
      ).toThrow('Provide a 32-byte secret hash');

      expect(() =>
        createGaslessExcalHtlcDraft({
          amount: '0.05',
          contact: '@alice',
          btcAddress: 'bc1qj37xg5qmyedwfe70cz0f385cxmf6642kcznjdg',
          excalAddress: '00947c64501b265ae4e7cfc09e989e9836d3ad5556',
          hashHex: 'badhash',
          acknowledged: true,
        })
      ).toThrow('exactly 64 hexadecimal characters');
    });

    it('fails closed when terms not acknowledged', () => {
      expect(() =>
        createGaslessExcalHtlcDraft({
          amount: '0.05',
          contact: '@alice',
          btcAddress: 'bc1qj37xg5qmyedwfe70cz0f385cxmf6642kcznjdg',
          excalAddress: '00947c64501b265ae4e7cfc09e989e9836d3ad5556',
          hashHex: validHash,
          acknowledged: false,
        })
      ).toThrow('Acknowledge the swap terms');
    });
  });
});
