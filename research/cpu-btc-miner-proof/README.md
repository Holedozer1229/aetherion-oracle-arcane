# CPU Bitcoin PoW proof (synthetic-header demo)

This bounded proof-of-work experiment computes SHA256(SHA256(80-byte header)) across nonce values and checks a configurable leading-zero-bit target. It is **not a network-connected miner**, does not submit shares, and does not mine Bitcoin mainnet blocks. Its header is synthetic, and the leading-zero-bit condition is a demonstrator target rather than Bitcoin compact-target validation.

## Build
Requires OpenSSL development headers/library and a C compiler.

```sh
cc -O3 -Wall -Wextra miner_demo.c -lcrypto -o miner_demo
./miner_demo 10000000 18
```

Arguments: nonce trial limit (default 10 million), leading-zero-bit target (default 18, maximum 32). The tool reports whether it found a candidate and a rough hashes/second rate. The rate is not a controlled SHA-256 compression benchmark and should not be used to claim an acceleration.

## Next experiment
Replace the generic OpenSSL SHA256 calls with candidate engines (portable C, SHA-NI, ARM SHA2 intrinsics, optimized midstate path), compare identical work and validate all outputs against the reference. Record CPU/compiler/flags and repeat trials.
