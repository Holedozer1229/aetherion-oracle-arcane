"""Experimental TriFold/Tesseract/369 SHA-256 compression core.
Standard SHA-256 rounds, with phase bookkeeping only; no round reordering.
"""
MASK=0xffffffff
K=(
0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
0x27b70a85,0x2e1b2138,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,
0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,
0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,
0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2)
IV=(0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19)
def rotr(x,n): return ((x>>n)|(x<<(32-n)))&MASK
def s0(x): return rotr(x,7)^rotr(x,18)^(x>>3)
def s1(x): return rotr(x,17)^rotr(x,19)^(x>>10)
def S0(x): return rotr(x,2)^rotr(x,13)^rotr(x,22)
def S1(x): return rotr(x,6)^rotr(x,11)^rotr(x,25)
def ch(x,y,z): return (x&y)^((~x)&z)
def maj(x,y,z): return (x&y)^(x&z)^(y&z)
def compress(state,block,*,folded=True):
    state=tuple(state)
    if len(state)!=8 or len(block)!=64: raise ValueError("state must be 8 words and block 64 bytes")
    if any(not 0<=x<=MASK for x in state): raise ValueError("state word outside uint32")
    w=[int.from_bytes(block[i:i+4],"big") for i in range(0,64,4)]
    for i in range(16,64): w.append((s1(w[i-2])+w[i-7]+s0(w[i-15])+w[i-16])&MASK)
    a,b,c,d,e,f,g,h=state
    for t in range(64):
        phase=(3,6,9)[t%3] if folded else 0
        _cube_vertex=(t%8,phase)
        T1=(h+S1(e)+ch(e,f,g)+K[t]+w[t])&MASK
        T2=(S0(a)+maj(a,b,c))&MASK
        a,b,c,d,e,f,g,h=(T1+T2)&MASK,a,b,c,(d+T1)&MASK,e,f,g
    return tuple((x+y)&MASK for x,y in zip(state,(a,b,c,d,e,f,g,h)))
