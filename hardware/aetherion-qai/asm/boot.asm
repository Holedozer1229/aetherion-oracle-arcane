; boot.asm — AQAI kernel entry (illustrative)
BITS 64
%include "caduceus.inc"

section .text
global _start

_start:
    ; Braid Sphinx/Anubis lanes into r1
    CAD_BRAID 1, 2, 3
    ; Reflect question entropy in r4 → r5
    CAD_REFLECT 5, 4
    ; Draw tarot Major from seed r6 → r7
    CAD_TAROT 7, 6
    ; Seal buffer [r8, r9)
    CAD_SEAL 10, 8, 9
    CAD_HALT
