/* v3 candidate: 16-word circular schedule + explicit round calls. */
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#define R(x,n) (((x)>>(n))|((x)<<(32-(n)))
#define CH(x,y,z) (((x)&(y))^((~(x))&(z)))
#define MAJ(x,y,z) (((x)&(y))^((x)&(z))^((y)&(z)))
#define S0(x) (R(x,2)^R(x,13)^R(x,22))
#define S1(x) (R(x,6)^R(x,11)^R(x,25))
#define s0(x) (R(x,7)^R(x,18)^(x>>3))
#define s1(x) (R(x,17)^R(x,19)^(x>>10))
static const uint32_t K[64]={0x428a2f98,
0x71374491,
0xb5c0fbcf,
0xe9b5dba5,
0x3956c25b,
0x59f111f1,
0x923f82a4,
0xab1c5ed5,
0xd807aa98,
0x12835b01,
0x243185be,
0x550c7dc3,
0x72be5d74,
0x80deb1fe,
0x9bdc06a7,
0xc19bf174,
0xe49b69c1,
0xefbe4786,
0x0fc19dc6,
0x240ca1cc,
0x2de92c6f,
0x4a7484aa,
0x5cb0a9dc,
0x76f988da,
0x983e5152,
0xa831c66d,
0xb00327c8,
0xbf597fc7,
0xc6e00bf3,
0xd5a79147,
0x06ca6351,
0x14292967,
0x27b70a85,
0x2e1b2138,
0x4d2c6dfc,
0x53380d13,
0x650a7354,
0x766a0abb,
0x81c2c92e,
0x92722c85,
0xa2bfe8a1,
0xa81a664b,
0xc24b8b70,
0xc76c51a3,
0xd192e819,
0xd6990624,
0xf40e3585,
0x106aa070,
0x19a4c116,
0x1e376c08,
0x2748774c,
0x34b0bcb5,
0x391c0cb3,
0x4ed8aa4a,
0x5b9cca4f,
0x682e6ff3,
0x748f82ee,
0x78a5636f,
0x84c87814,
0x8cc70208,
0x90befffa,
0xa4506ceb,
0xbef9a3f7,
0xc67178f2};
static const uint32_t IV[8]={0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19};
#define ROUND(a,b,c,d,e,f,g,h,t) do { uint32_t T1=(h)+S1(e)+CH((e),(f),(g))+K[t]+W[t&15]; uint32_t T2=S0(a)+MAJ((a),(b),(c)); (d)+=T1; (h)=T1+T2; } while(0)
static void opt(const uint32_t in[8],const uint8_t block[64],uint32_t out[8]){
 uint32_t W[16]; for(int i=0;i<16;i++) W[i]=((uint32_t)block[4*i]<<24)|((uint32_t)block[4*i+1]<<16)|((uint32_t)block[4*i+2]<<8)|block[4*i+3];
 uint32_t a=in[0],b=in[1],c=in[2],d=in[3],e=in[4],f=in[5],g=in[6],h=in[7];
 for(int i=16;i<64;i++){uint32_t x=W[(i-15)&15],y=W[(i-2)&15];W[i&15]=s1(y)+W[(i-7)&15]+s0(x)+W[(i-16)&15];}
 /* Explicit rounds; schedule expanded above for this candidate. */
  ROUND(a,b,c,d,e,f,g,h,0);
  ROUND(b,c,d,e,f,g,h,a,1);
  ROUND(c,d,e,f,g,h,a,b,2);
  ROUND(d,e,f,g,h,a,b,c,3);
  ROUND(e,f,g,h,a,b,c,d,4);
  ROUND(f,g,h,a,b,c,d,e,5);
  ROUND(g,h,a,b,c,d,e,f,6);
  ROUND(h,a,b,c,d,e,f,g,7);
  ROUND(a,b,c,d,e,f,g,h,8);
  ROUND(b,c,d,e,f,g,h,a,9);
  ROUND(c,d,e,f,g,h,a,b,10);
  ROUND(d,e,f,g,h,a,b,c,11);
  ROUND(e,f,g,h,a,b,c,d,12);
  ROUND(f,g,h,a,b,c,d,e,13);
  ROUND(g,h,a,b,c,d,e,f,14);
  ROUND(h,a,b,c,d,e,f,g,15);
  ROUND(a,b,c,d,e,f,g,h,16);
  ROUND(b,c,d,e,f,g,h,a,17);
  ROUND(c,d,e,f,g,h,a,b,18);
  ROUND(d,e,f,g,h,a,b,c,19);
  ROUND(e,f,g,h,a,b,c,d,20);
  ROUND(f,g,h,a,b,c,d,e,21);
  ROUND(g,h,a,b,c,d,e,f,22);
  ROUND(h,a,b,c,d,e,f,g,23);
  ROUND(a,b,c,d,e,f,g,h,24);
  ROUND(b,c,d,e,f,g,h,a,25);
  ROUND(c,d,e,f,g,h,a,b,26);
  ROUND(d,e,f,g,h,a,b,c,27);
  ROUND(e,f,g,h,a,b,c,d,28);
  ROUND(f,g,h,a,b,c,d,e,29);
  ROUND(g,h,a,b,c,d,e,f,30);
  ROUND(h,a,b,c,d,e,f,g,31);
  ROUND(a,b,c,d,e,f,g,h,32);
  ROUND(b,c,d,e,f,g,h,a,33);
  ROUND(c,d,e,f,g,h,a,b,34);
  ROUND(d,e,f,g,h,a,b,c,35);
  ROUND(e,f,g,h,a,b,c,d,36);
  ROUND(f,g,h,a,b,c,d,e,37);
  ROUND(g,h,a,b,c,d,e,f,38);
  ROUND(h,a,b,c,d,e,f,g,39);
  ROUND(a,b,c,d,e,f,g,h,40);
  ROUND(b,c,d,e,f,g,h,a,41);
  ROUND(c,d,e,f,g,h,a,b,42);
  ROUND(d,e,f,g,h,a,b,c,43);
  ROUND(e,f,g,h,a,b,c,d,44);
  ROUND(f,g,h,a,b,c,d,e,45);
  ROUND(g,h,a,b,c,d,e,f,46);
  ROUND(h,a,b,c,d,e,f,g,47);
  ROUND(a,b,c,d,e,f,g,h,48);
  ROUND(b,c,d,e,f,g,h,a,49);
  ROUND(c,d,e,f,g,h,a,b,50);
  ROUND(d,e,f,g,h,a,b,c,51);
  ROUND(e,f,g,h,a,b,c,d,52);
  ROUND(f,g,h,a,b,c,d,e,53);
  ROUND(g,h,a,b,c,d,e,f,54);
  ROUND(h,a,b,c,d,e,f,g,55);
  ROUND(a,b,c,d,e,f,g,h,56);
  ROUND(b,c,d,e,f,g,h,a,57);
  ROUND(c,d,e,f,g,h,a,b,58);
  ROUND(d,e,f,g,h,a,b,c,59);
  ROUND(e,f,g,h,a,b,c,d,60);
  ROUND(f,g,h,a,b,c,d,e,61);
  ROUND(g,h,a,b,c,d,e,f,62);
  ROUND(h,a,b,c,d,e,f,g,63);

 out[0]=in[0]+a;out[1]=in[1]+b;out[2]=in[2]+c;out[3]=in[3]+d;out[4]=in[4]+e;out[5]=in[5]+f;out[6]=in[6]+g;out[7]=in[7]+h;
}
#undef ROUND
static void baseline(const uint32_t in[8],const uint8_t block[64],uint32_t out[8]){
 uint32_t W[64];for(int i=0;i<16;i++)W[i]=((uint32_t)block[4*i]<<24)|((uint32_t)block[4*i+1]<<16)|((uint32_t)block[4*i+2]<<8)|block[4*i+3];
 for(int i=16;i<64;i++){uint32_t x=W[i-15],y=W[i-2];W[i]=(R(x,7)^R(x,18)^(x>>3))+W[i-7]+(R(y,17)^R(y,19)^(y>>10))+W[i-16];}
 uint32_t a=in[0],b=in[1],c=in[2],d=in[3],e=in[4],f=in[5],g=in[6],h=in[7];
 for(int t=0;t<64;t++){uint32_t T1=h+S1(e)+CH(e,f,g)+K[t]+W[t],T2=S0(a)+MAJ(a,b,c);h=g;g=f;f=e;e=d+T1;d=c;c=b;b=a;a=T1+T2;}
 out[0]=in[0]+a;out[1]=in[1]+b;out[2]=in[2]+c;out[3]=in[3]+d;out[4]=in[4]+e;out[5]=in[5]+f;out[6]=in[6]+g;out[7]=in[7]+h;
}
static volatile uint32_t sink;
int main(int argc,char**argv){unsigned n=argc>1?(unsigned)strtoul(argv[1],0,10):100000;if(!n)n=1;uint8_t block[64]={0};uint32_t state[8],o[8],p[8];memcpy(state,IV,32);
 for(int k=0;k<100;k++){baseline(state,block,o);opt(state,block,p);if(memcmp(o,p,32)){fprintf(stderr,"mismatch\n");return 1;}memcpy(state,o,32);}
 for(int mode=0;mode<2;mode++){memcpy(state,IV,32);clock_t start=clock();for(unsigned i=0;i<n;i++){if(mode)opt(state,block,o);else baseline(state,block,o);memcpy(state,o,32);}double sec=(double)(clock()-start)/CLOCKS_PER_SEC;sink=state[0];printf("%s %.2f ns/compression state=%08x\n",mode?"circular16-unrolled":"baseline",(sec*1e9)/n,sink);}return 0;}
