/* TriFold 369 single-block compression benchmark. No algorithm changes. */
#include <stdint.h>
#include <stdio.h>\n#include <stdlib.h>
#include <string.h>
#include <time.h>
#if defined(__x86_64__) || defined(__i386__)
#include <x86intrin.h>
#define HAVE_RDTSC 1
#else
#define HAVE_RDTSC 0
#endif
#define R(x,n) (((x)>>(n))|((x)<<(32-(n))))
#define CH(x,y,z) (((x)&(y))^((~(x))&(z)))
#define MAJ(x,y,z) (((x)&(y))^((x)&(z))^((y)&(z)))
#define S0(x) (R(x,2)^R(x,13)^R(x,22))
#define S1(x) (R(x,6)^R(x,11)^R(x,25))
static const uint32_t K[64]={
0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240c661c,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
0x27b70a85,0x2e1b2138,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2};
static const uint32_t IV[8]={0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19};
static uint64_t ticks(void){
#if HAVE_RDTSC
 return __rdtsc();
#else
 return 0;
#endif
}
static double ns(void){struct timespec t; clock_gettime(CLOCK_MONOTONIC,&t); return (double)t.tv_sec*1e9+t.tv_nsec;}
static void compress(const uint32_t in[8],const uint8_t block[64],uint32_t out[8],int tri){
 uint32_t w[64]; for(int i=0;i<16;i++) w[i]=((uint32_t)block[4*i]<<24)|((uint32_t)block[4*i+1]<<16)|((uint32_t)block[4*i+2]<<8)|block[4*i+3];
 for(int i=16;i<64;i++){uint32_t x=w[i-15],y=w[i-2];uint32_t a=R(x,7)^R(x,18)^(x>>3),b=R(y,17)^R(y,19)^(y>>10);w[i]=a+w[i-7]+b+w[i-16];}
 uint32_t a=in[0],b=in[1],c=in[2],d=in[3],e=in[4],f=in[5],g=in[6],h=in[7];
 /* tri=0 conventional loop; tri=1 explicit 3-round grouping, order unchanged */
 for(int base=0;base<64;base+=(tri?3:1)){
  int count=tri?3:1;if(base+count>64)count=64-base;
  for(int j=0;j<count;j++){int t=base+j;uint32_t t1=h+S1(e)+CH(e,f,g)+K[t]+w[t],t2=S0(a)+MAJ(a,b,c);h=g;g=f;f=e;e=d+t1;d=c;c=b;b=a;a=t1+t2;}
 }
 out[0]=in[0]+a;out[1]=in[1]+b;out[2]=in[2]+c;out[3]=in[3]+d;out[4]=in[4]+e;out[5]=in[5]+f;out[6]=in[6]+g;out[7]=in[7]+h;
}
static volatile uint32_t sink;
static void bench(int tri,unsigned n){
 uint8_t block[64]={0};uint32_t state[8],out[8];memcpy(state,IV,sizeof state);
 for(int warm=0;warm<1000;warm++){compress(state,block,out,tri);memcpy(state,out,sizeof state);}
 memcpy(state,IV,sizeof state);
 double t0=ns();uint64_t c0=ticks();
 for(unsigned i=0;i<n;i++){compress(state,block,out,tri);memcpy(state,out,sizeof state);}
 uint64_t c1=ticks();double t1=ns();sink=state[0];
 printf("mode=%s n=%u ns/compression=%.2f",tri?"tri3-group":"baseline",n,(t1-t0)/n);
#if HAVE_RDTSC
 printf(" cycles/compression=%.2f (RDTSC, indicative)",(double)(c1-c0)/n);
#else
 (void)c0;(void)c1;printf(" cycles/compression=unavailable");
#endif
 printf(" digest-state=%08x\n",sink);
}
int main(int argc,char**argv){unsigned n=argc>1?(unsigned)strtoul(argv[1],0,10):100000;if(!n)n=1;bench(0,n);bench(1,n);return 0;}
