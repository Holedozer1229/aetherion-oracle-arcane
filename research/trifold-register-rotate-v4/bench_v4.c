/* v4: register-rotated explicit rounds. Correctness first, speed not assumed. */
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#define ROT(x,n) (((x)>>(n))|((x)<<(32-(n))))
#define CH(x,y,z) (((x)&(y))^((~(x))&(z)))
#define MAJ(x,y,z) (((x)&(y))^((x)&(z))^((y)&(z)))
#define BS0(x) (ROT(x,2)^ROT(x,13)^ROT(x,22))
#define BS1(x) (ROT(x,6)^ROT(x,11)^ROT(x,25))
#define SS0(x) (ROT(x,7)^ROT(x,18)^(x>>3))
#define SS1(x) (ROT(x,17)^ROT(x,19)^(x>>10))
static const uint32_t K[64]={0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2};
static const uint32_t IV[8]={0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19};
#define R(a,b,c,d,e,f,g,h,t) do { if((t)>=16){uint32_t x=W[((t)-15)&15],y=W[((t)-2)&15];W[(t)&15]=SS1(y)+W[((t)-7)&15]+SS0(x)+W[((t)-16)&15];} uint32_t T1=(h)+BS1(e)+CH((e),(f),(g))+K[t]+W[(t)&15],T2=BS0(a)+MAJ((a),(b),(c)); (d)+=T1;(h)=T1+T2;}while(0)
static void rotate_compress(const uint32_t in[8],const uint8_t block[64],uint32_t out[8]){
 uint32_t W[16];for(int i=0;i<16;i++)W[i]=((uint32_t)block[4*i]<<24)|((uint32_t)block[4*i+1]<<16)|((uint32_t)block[4*i+2]<<8)|block[4*i+3];
 uint32_t a=in[0],b=in[1],c=in[2],d=in[3],e=in[4],f=in[5],g=in[6],h=in[7];
 R(a,b,c,d,e,f,g,h,0);
 R(h,a,b,c,d,e,f,g,1);
 R(g,h,a,b,c,d,e,f,2);
 R(f,g,h,a,b,c,d,e,3);
 R(e,f,g,h,a,b,c,d,4);
 R(d,e,f,g,h,a,b,c,5);
 R(c,d,e,f,g,h,a,b,6);
 R(b,c,d,e,f,g,h,a,7);
 R(a,b,c,d,e,f,g,h,8);
 R(h,a,b,c,d,e,f,g,9);
 R(g,h,a,b,c,d,e,f,10);
 R(f,g,h,a,b,c,d,e,11);
 R(e,f,g,h,a,b,c,d,12);
 R(d,e,f,g,h,a,b,c,13);
 R(c,d,e,f,g,h,a,b,14);
 R(b,c,d,e,f,g,h,a,15);
 R(a,b,c,d,e,f,g,h,16);
 R(h,a,b,c,d,e,f,g,17);
 R(g,h,a,b,c,d,e,f,18);
 R(f,g,h,a,b,c,d,e,19);
 R(e,f,g,h,a,b,c,d,20);
 R(d,e,f,g,h,a,b,c,21);
 R(c,d,e,f,g,h,a,b,22);
 R(b,c,d,e,f,g,h,a,23);
 R(a,b,c,d,e,f,g,h,24);
 R(h,a,b,c,d,e,f,g,25);
 R(g,h,a,b,c,d,e,f,26);
 R(f,g,h,a,b,c,d,e,27);
 R(e,f,g,h,a,b,c,d,28);
 R(d,e,f,g,h,a,b,c,29);
 R(c,d,e,f,g,h,a,b,30);
 R(b,c,d,e,f,g,h,a,31);
 R(a,b,c,d,e,f,g,h,32);
 R(h,a,b,c,d,e,f,g,33);
 R(g,h,a,b,c,d,e,f,34);
 R(f,g,h,a,b,c,d,e,35);
 R(e,f,g,h,a,b,c,d,36);
 R(d,e,f,g,h,a,b,c,37);
 R(c,d,e,f,g,h,a,b,38);
 R(b,c,d,e,f,g,h,a,39);
 R(a,b,c,d,e,f,g,h,40);
 R(h,a,b,c,d,e,f,g,41);
 R(g,h,a,b,c,d,e,f,42);
 R(f,g,h,a,b,c,d,e,43);
 R(e,f,g,h,a,b,c,d,44);
 R(d,e,f,g,h,a,b,c,45);
 R(c,d,e,f,g,h,a,b,46);
 R(b,c,d,e,f,g,h,a,47);
 R(a,b,c,d,e,f,g,h,48);
 R(h,a,b,c,d,e,f,g,49);
 R(g,h,a,b,c,d,e,f,50);
 R(f,g,h,a,b,c,d,e,51);
 R(e,f,g,h,a,b,c,d,52);
 R(d,e,f,g,h,a,b,c,53);
 R(c,d,e,f,g,h,a,b,54);
 R(b,c,d,e,f,g,h,a,55);
 R(a,b,c,d,e,f,g,h,56);
 R(h,a,b,c,d,e,f,g,57);
 R(g,h,a,b,c,d,e,f,58);
 R(f,g,h,a,b,c,d,e,59);
 R(e,f,g,h,a,b,c,d,60);
 R(d,e,f,g,h,a,b,c,61);
 R(c,d,e,f,g,h,a,b,62);
 R(b,c,d,e,f,g,h,a,63);
 out[0]=in[0]+a;out[1]=in[1]+b;out[2]=in[2]+c;out[3]=in[3]+d;out[4]=in[4]+e;out[5]=in[5]+f;out[6]=in[6]+g;out[7]=in[7]+h;
}
#undef R
static void baseline(const uint32_t in[8],const uint8_t block[64],uint32_t out[8]){
 uint32_t W[64];for(int i=0;i<16;i++)W[i]=((uint32_t)block[4*i]<<24)|((uint32_t)block[4*i+1]<<16)|((uint32_t)block[4*i+2]<<8)|block[4*i+3];
 for(int i=16;i<64;i++){uint32_t x=W[i-15],y=W[i-2];W[i]=(ROT(x,7)^ROT(x,18)^(x>>3))+W[i-7]+(ROT(y,17)^ROT(y,19)^(y>>10))+W[i-16];}
 uint32_t a=in[0],b=in[1],c=in[2],d=in[3],e=in[4],f=in[5],g=in[6],h=in[7];
 for(int t=0;t<64;t++){uint32_t T1=h+BS1(e)+CH(e,f,g)+K[t]+W[t],T2=BS0(a)+MAJ(a,b,c);h=g;g=f;f=e;e=d+T1;d=c;c=b;b=a;a=T1+T2;}
 out[0]=in[0]+a;out[1]=in[1]+b;out[2]=in[2]+c;out[3]=in[3]+d;out[4]=in[4]+e;out[5]=in[5]+f;out[6]=in[6]+g;out[7]=in[7]+h;
}
static volatile uint32_t sink;
static uint32_t rng=0x369a7e11; /* replaced below */
int main(int argc,char**argv){unsigned n=argc>1?(unsigned)strtoul(argv[1],0,10):200000;if(!n)n=1;uint8_t block[64];uint32_t state[8],x[8],y[8];memcpy(state,IV,32);uint32_t seed=0x369a7e11;for(int k=0;k<10000;k++){for(int j=0;j<64;j++){seed=seed*1664525u+1013904223u;block[j]=(uint8_t)(seed>>24);}for(int j=0;j<8;j++){seed=seed*1664525u+1013904223u;state[j]=seed;}baseline(state,block,x);rotate_compress(state,block,y);if(memcmp(x,y,32)){fprintf(stderr,"differential mismatch case %d\\n",k);return 1;}}memset(block,0,64);memcpy(state,IV,32);for(int mode=0;mode<2;mode++){memcpy(state,IV,32);clock_t t=clock();for(unsigned i=0;i<n;i++){if(mode)rotate_compress(state,block,x);else baseline(state,block,x);memcpy(state,x,32);}double sec=(double)(clock()-t)/CLOCKS_PER_SEC;sink=state[0];printf("%s %.2f ns/compression state=%08x\\n",mode?"rotated-explicit":"baseline",sec*1e9/n,sink);}return 0;}
