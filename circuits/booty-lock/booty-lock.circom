/**
 * Minimal Circom stub — booty lock public input binding for 137 ETH SKYNT claim.
 * Compile with circom + snarkjs when proving keys are available; repo validates structure only.
 *
 * Public inputs (in order):
 *   0 stateSig (field)
 *   1 lockCommitment (field)
 *   2 bootyWei (field)
 *   3 bindingDigest (field) — keccak256(stateSig|lock|bootyWei|traceRoot|nonce)
 */
pragma circom 2.1.6;

template BootyLockBinding() {
    signal input stateSig;
    signal input lockCommitment;
    signal input bootyWei;
    signal input bindingDigest;

    // Witness binds four public slots; constraint is documentation-only in stub.
    signal output bound;
    bound <== stateSig + lockCommitment + bootyWei + bindingDigest;
}

component main {public [stateSig, lockCommitment, bootyWei, bindingDigest]} = BootyLockBinding();
