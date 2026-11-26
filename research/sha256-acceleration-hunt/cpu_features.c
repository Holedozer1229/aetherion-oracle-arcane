#include <stdio.h>
#if defined(__x86_64__) || defined(__i386__)
#include <cpuid.h>
#endif
int main(void){
#if defined(__x86_64__) || defined(__i386__)
 unsigned a,b,c,d;
 if(__get_cpuid(1,&a,&b,&c,&d)){
   printf("x86 CPUID: SSSE3=%d AES=%d\n",(c>>9)&1,(c>>25)&1);
 }
 if(__get_cpuid_count(7,0,&a,&b,&c,&d)){
   printf("CPUID.7: SHA=%d\n",(b>>29)&1);
 }
#else
 puts("non-x86: query ARM feature flags via OS/compiler; this probe does not detect ARM SHA2.");
#endif
 return 0;
}
