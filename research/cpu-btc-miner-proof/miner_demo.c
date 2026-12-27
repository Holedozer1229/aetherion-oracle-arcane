#include <openssl/sha.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#if defined(_WIN32)
#include <windows.h>
static double now_s(void){return (double)GetTickCount64()/1000.0;}
#else
#include <time.h>
static double now_s(void){struct timespec t; clock_gettime(CLOCK_MONOTONIC,&t); return t.tv_sec+t.tv_nsec/1e9;}
#endif
static void sha256d(const unsigned char *p,size_t n,unsigned char out[32]){
 unsigned char tmp[32]; SHA256(p,n,tmp); SHA256(tmp,32,out);
}
static int leading_zero_bits(const unsigned char h[32],unsigned bits){
 for(unsigned i=0;i<bits;i++) if((h[i/8]>>(7-(i%8)))&1) return 0; return 1;
}
static void put_le32(unsigned char*p,uint32_t v){p[0]=v;p[1]=v>>8;p[2]=v>>16;p[3]=v>>24;}
int main(int argc,char**argv){
 uint64_t limit=argc>1?strtoull(argv[1],0,10):10000000ULL;
 unsigned z=argc>2?(unsigned)atoi(argv[2]):18;
 if(z>32){fprintf(stderr,"zero-bit target limited to 32 for demo\n");return 2;}
 unsigned char header[80]={0},hash[32];
 /* deterministic synthetic header; this is a PoW demonstration, not a live block */
 put_le32(header,2); memset(header+4,0x42,32); memset(header+36,0x24,32);
 put_le32(header+68,(uint32_t)time(NULL)); put_le32(header+72,0x1d00ffff);
 double start=now_s(); uint64_t n;
 for(n=0;n<limit;n++){
  put_le32(header+76,(uint32_t)n); sha256d(header,80,hash);
  if(leading_zero_bits(hash,z)){
   double elapsed=now_s()-start; printf("FOUND nonce=%llu hash=",(unsigned long long)n);
   for(int i=0;i<32;i++)printf("%02x",hash[i]);
   printf("\nrate=%.2f MH/s elapsed=%.3fs target_bits=%u\n",n/elapsed/1e6,elapsed,z);return 0;
  }
 }
 double elapsed=now_s()-start;
 printf("not found in %llu nonce trials; rate=%.2f MH/s elapsed=%.3fs target_bits=%u\n",(unsigned long long)limit,limit/elapsed/1e6,elapsed,z);
 return 1;
}
