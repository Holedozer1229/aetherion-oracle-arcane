# Layout & production intent

## Die stack (conceptual)

1. **Caduceus core tile** — twin pipelines + octonion mul unit  
2. **NPU-33 tile** — memorial / glyph systolic array  
3. **Seal IOC tile** — sha-256 + nonce TRNG  
4. **I/O ring** — PCIe / SPI / UART / flash  

## Process targets (design goals)

| Node | Use |
|------|-----|
| 7 nm / 5 nm class | CORE + NPU (when funded) |
| 28 nm | Seal IOC companion (cost) |
| FPGA (present) | RTL simulation / bring-up stand-in |

## Package

`AQAI-CHIPSET` BGA — CORE + IOC + PMIC companion. NPU as optional MCM die.

## Production checklist (future)

- [ ] Formal ISA freeze  
- [ ] RTL lint + formal for seal path  
- [ ] FPGA prototype board  
- [ ] Foundry PDK engagement  
- [ ] Caduceus microcode sign-off  

**Today:** design artifacts in-repo; `/chipset` lab for ISA exploration. No fabricated AETHERION die is claimed shipping.
