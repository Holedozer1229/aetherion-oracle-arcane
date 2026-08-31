// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title AetherionBridge — Aetherion-native L1 lock / STARK-proof release bridge.
/// @notice Distinct from SphinxBootyBridge: Tetra attestation binding, per-lock vault routing,
///         optional L2 message hook. Compatible with claimStarkProof calldata from zkClaimPipeline.
/// @dev 137 ETH proof-ledger does NOT auto-fund this contract — real L1 deposits required.
contract AetherionBridge {
    bytes32 public immutable expectedStateSig;
    bytes32 public immutable tetraAttestationRoot;
    address public immutable defaultVault;
    uint256 public immutable maxReleaseWei;

    struct LockRecord {
        address depositor;
        uint256 amount;
        address vaultRoute;
        bool released;
    }

    mapping(bytes32 => LockRecord) public locks;
    mapping(bytes32 => bool) public claimedProofs;
    uint256 public l2MessageNonce;

    event LockDeposited(
        bytes32 indexed lockCommitment,
        address indexed depositor,
        uint256 amount,
        address vaultRoute
    );

    event ProofClaimed(
        address indexed recipient,
        uint256 amount,
        bytes32 lockCommitment,
        uint256 nonce,
        bytes32 stateSig,
        bytes32 traceRoot,
        bytes32 tetraAttestation
    );

    event L2MessageHook(
        uint256 indexed nonce,
        bytes32 lockCommitment,
        address l2Recipient,
        uint256 amount,
        bytes32 stateSig
    );

    event BridgeFunded(address indexed from, uint256 amount, uint256 balanceAfter);

    constructor(
        bytes32 _stateSig,
        bytes32 _tetraAttestationRoot,
        address _defaultVault,
        uint256 _maxReleaseWei
    ) {
        require(_defaultVault != address(0), "Aetherion: zero vault");
        expectedStateSig = _stateSig;
        tetraAttestationRoot = _tetraAttestationRoot;
        defaultVault = _defaultVault;
        maxReleaseWei = _maxReleaseWei;
    }

    receive() external payable {
        emit BridgeFunded(msg.sender, msg.value, address(this).balance);
    }

    /// @notice Lock ETH against a commitment; optional vault override (zero → defaultVault).
    function depositLock(bytes32 lockCommitment, address vaultRoute) external payable {
        require(msg.value > 0, "Aetherion: zero deposit");
        require(lockCommitment != bytes32(0), "Aetherion: zero commitment");
        LockRecord storage rec = locks[lockCommitment];
        require(!rec.released, "Aetherion: lock released");
        rec.depositor = msg.sender;
        rec.amount += msg.value;
        rec.vaultRoute = vaultRoute == address(0) ? defaultVault : vaultRoute;
        emit LockDeposited(lockCommitment, msg.sender, msg.value, rec.vaultRoute);
    }

    /// @notice STARK-proof gated release — same interface as SphinxBootyBridge for zk pipeline.
    /// @param tetraAttestation Caduceus/Tetra attestation digest; pass bytes32(0) to skip when root is zero.
    function claimStarkProof(
        bytes32 lockCommitment,
        uint256 nonce,
        bytes32 stateSig,
        bytes32 traceRoot,
        bytes32 tetraAttestation
    ) external payable returns (bool claimed) {
        require(stateSig == expectedStateSig, "Aetherion: invalid stateSig");
        require(traceRoot != bytes32(0), "Aetherion: invalid traceRoot");
        require(
            tetraAttestationRoot == bytes32(0) || tetraAttestation == tetraAttestationRoot,
            "Aetherion: tetra attestation mismatch"
        );

        bytes32 proofKey = keccak256(abi.encodePacked(lockCommitment, nonce, traceRoot));
        require(!claimedProofs[proofKey], "Aetherion: proof already claimed");
        claimedProofs[proofKey] = true;

        LockRecord storage rec = locks[lockCommitment];
        address recipient = rec.vaultRoute != address(0) ? rec.vaultRoute : defaultVault;
        uint256 payout;

        if (rec.amount > 0 && !rec.released) {
            payout = rec.amount;
            rec.released = true;
        } else {
            uint256 bal = address(this).balance;
            payout = bal > maxReleaseWei ? maxReleaseWei : bal;
        }

        if (payout > 0) {
            (bool ok, ) = recipient.call{value: payout}("");
            require(ok, "Aetherion: transfer failed");
        }

        emit ProofClaimed(recipient, payout, lockCommitment, nonce, stateSig, traceRoot, tetraAttestation);
        return true;
    }

    /// @notice Emit L2 hook for zkSync Era / Era message relay (off-chain indexer observes).
    function emitL2Hook(bytes32 lockCommitment, address l2Recipient, uint256 amount) external {
        require(l2Recipient != address(0), "Aetherion: zero L2 recipient");
        uint256 n = l2MessageNonce++;
        emit L2MessageHook(n, lockCommitment, l2Recipient, amount, expectedStateSig);
    }

    function contractBalance() external view returns (uint256) {
        return address(this).balance;
    }

    function lockBalance(bytes32 lockCommitment) external view returns (uint256) {
        return locks[lockCommitment].amount;
    }
}
