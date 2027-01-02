import { describe,it,expect } from 'vitest';
import { FANO_TRIPLES,fanoStep,weight,verifyFano,observerStep,observerBits,verifyObserver,diagonal,compileMemory,chronoJump } from './sphinxos';
import { normalizeSealTxid } from './sealHistory';
describe('research experiments',()=>{
 it('enumerates seven Fano lines and preserves weight and both round trips for all 128 states',()=>{expect(FANO_TRIPLES).toHaveLength(7);expect(verifyFano()).toBe(true);for(let s=0;s<128;s++){expect(fanoStep(fanoStep(s),true)).toBe(s);expect(weight(fanoStep(s))).toBe(weight(s));}});
 it('implements the observer equations and reverses all 16 states',()=>{expect(verifyObserver()).toBe(true);for(let s=0;s<16;s++){const x=observerBits(s), y=observerBits(observerStep(s));expect(y.m).toBe(x.m^x.e);expect(y.p).toBe(x.p^y.m);expect(y.a).toBe(x.a^1^y.p);expect(observerStep(observerStep(s),true)).toBe(s);}});
 it('claims diagonal contradiction only when action starts at zero',()=>{for(let s=0;s<16;s++){expect(diagonal(s).contradiction).toBe(observerBits(s).a===0);expect(diagonal(s).applicable).toBe(observerBits(s).a===0);}});
 it('provides indistinguishable explicit divergent witnesses for both memories',()=>{for(let m=0;m<2;m++){const result=compileMemory(m);expect(result.determined).toBe(false);expect(result.states).toHaveLength(8);const [x,y]=result.witnesses;expect(observerBits(x).m).toBe(m);expect(observerBits(y).m).toBe(m);expect(observerBits(observerStep(x)).a).not.toBe(observerBits(observerStep(y)).a);}});
 it('supports exact positive and negative jumps larger than number precision',()=>{expect(chronoJump(0n,-1n)).toBe(255n);expect(chronoJump(17n,9007199254740993n)).toBe(18n);expect(chronoJump(chronoJump(17n,-9007199254740993n),9007199254740993n)).toBe(17n);});
 it('accepts normalized transaction IDs and rejects invalid IDs',()=>{expect(normalizeSealTxid(' A'.trim().repeat(64))).toBe('a'.repeat(64));expect(()=>normalizeSealTxid('invalid')).toThrow();});
});
