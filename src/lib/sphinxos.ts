// Pure finite-state research models: no chain, wallet, network, or persistence imports.
export const FANO_TRIPLES: [number, number, number][] = [];
for (let i=1;i<=7;i++) for(let j=i+1;j<=7;j++) for(let k=j+1;k<=7;k++) if((i^j^k)===0) FANO_TRIPLES.push([i,j,k]);
function checkState(s: number, max: number) { if (!Number.isInteger(s) || s<0 || s>max) throw new Error('State outside finite universe'); }
export function fanoStep(state: number, reverse=false) {
  checkState(state,127);
  for(const [c,a,b] of reverse ? [...FANO_TRIPLES].reverse() : FANO_TRIPLES) {
    if ((state >> (c-1)) & 1) {
      if (((state >> (a-1)) & 1) !== ((state >> (b-1)) & 1)) state ^= (1 << (a-1)) | (1 << (b-1));
    }
  }
  return state;
}
export function weight(s:number) { return s.toString(2).replace(/0/g,'').length; }
export function observerStep(s:number, reverse=false) {
  checkState(s,15);
  const e=s&1; let m=(s>>1)&1, p=(s>>2)&1, a=(s>>3)&1;
  if(reverse) { a ^= 1 ^ p; p ^= m; m ^= e; }
  else { m ^= e; p ^= m; a ^= 1 ^ p; }
  return e | (m<<1) | (p<<2) | (a<<3);
}
export function observerBits(s:number) { return { e:s&1, m:(s>>1)&1, p:(s>>2)&1, a:(s>>3)&1 }; }
export function diagonal(s:number) {
  const initial=observerBits(s), next=observerBits(observerStep(s));
  return { applicable: initial.a===0, prediction: next.p, action: next.a, contradiction: initial.a===0 && next.a!==next.p };
}
export function compileMemory(memory:number) {
  const states=Array.from({length:16},(_,s)=>s).filter(s=>observerBits(s).m===memory);
  const zero=states.find(s=>observerBits(observerStep(s)).a===0);
  const one=states.find(s=>observerBits(observerStep(s)).a===1);
  return { states, determined: zero===undefined || one===undefined, witnesses: zero!==undefined && one!==undefined ? [zero,one] : [] };
}
export function chronoJump(phase:bigint, jump:bigint) { return ((phase+jump)%256n+256n)%256n; }
export function verifyFano() { return Array.from({length:128},(_,s)=>s).every(s=>fanoStep(fanoStep(s),true)===s && fanoStep(fanoStep(s,true))===s && weight(fanoStep(s))===weight(s)); }
export function verifyObserver() { return new Set(Array.from({length:16},(_,s)=>observerStep(s))).size===16 && Array.from({length:16},(_,s)=>s).every(s=>observerStep(observerStep(s),true)===s && observerStep(observerStep(s,true))===s); }
