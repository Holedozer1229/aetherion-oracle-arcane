# AQAI BIOS

## Reset vector

1. Mask interrupts  
2. Self-test Caduceus ALU braid identity (`CAD.BRAID r1,r2,r3` golden)  
3. Phoneme POST — walk 12 Caduceus lexicon tones  
4. Init Seal IOC (clear nonce latch)  
5. Jump `0x0001_0000` kernel entry  

## POST codes (UART)

| Code | Meaning |
|------|---------|
| `0x01` | ROM checksum OK |
| `0x33` | Caduceus 33-step SQMT OK |
| `0xC0` | Seal IOC ready |
| `0xA1` | Anubis SRAM retain OK |
| `0xFF` | Ready for kernel |

## Firmware sources

- `../bios/reset_vector.asm`  
- `../bios/post_caduceus.asm`  
- `../bios/firmware_stub.c`  

BIOS is **Caduceus-powered**: POST uses the same braid / reflect / seal opcodes as user code — no outside model for bring-up.
