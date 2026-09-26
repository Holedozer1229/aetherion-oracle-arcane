// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title ChronoloanDisbursementRegistry — attestation root registry + gated loan release.
/// @notice Releases ONLY from contract balance. Never mints 500 BTC. Fail-closed without funding.
contract ChronoloanDisbursementRegistry {
    struct AttestationRecord {
        bytes32 loanCommitmentMerkleRoot;
        uint256 registeredAt;
        address broadcaster;
        bool registered;
    }

    mapping(bytes32 => AttestationRecord) public attestations;
    mapping(bytes32 => bool) public claimedLoans;

    event AttestationRegistered(
        bytes32 indexed attestationRoot,
        bytes32 loanCommitmentMerkleRoot,
        address indexed broadcaster
    );

    event LoanClaimed(
        bytes32 indexed attestationRoot,
        address indexed claimant,
        uint256 amountWei,
        bytes32 loanCommitmentMerkleRoot
    );

    event BootyDeposited(address indexed from, uint256 amount, uint256 balanceAfter);

    receive() external payable {
        emit BootyDeposited(msg.sender, msg.value, address(this).balance);
    }

    function deposit() external payable {
        require(msg.value > 0, "Chronoloan: zero deposit");
        emit BootyDeposited(msg.sender, msg.value, address(this).balance);
    }

    /// @notice Store attestation root on-chain (cheap calldata anchor).
    function registerAttestation(bytes32 attestationRoot, bytes32 loanCommitmentMerkleRoot) external {
        require(attestationRoot != bytes32(0), "Chronoloan: zero root");
        require(loanCommitmentMerkleRoot != bytes32(0), "Chronoloan: zero merkle");
        require(!attestations[attestationRoot].registered, "Chronoloan: already attested");

        attestations[attestationRoot] = AttestationRecord({
            loanCommitmentMerkleRoot: loanCommitmentMerkleRoot,
            registeredAt: block.timestamp,
            broadcaster: msg.sender,
            registered: true
        });

        emit AttestationRegistered(attestationRoot, loanCommitmentMerkleRoot, msg.sender);
    }

    /// @notice Release contract ETH balance when attestation is registered and merkle root matches.
    function claimLoan(bytes32 attestationRoot, bytes32 loanCommitmentMerkleRoot) external returns (uint256 payout) {
        AttestationRecord storage rec = attestations[attestationRoot];
        require(rec.registered, "Chronoloan: not attested");
        require(rec.loanCommitmentMerkleRoot == loanCommitmentMerkleRoot, "Chronoloan: merkle mismatch");
        require(!claimedLoans[attestationRoot], "Chronoloan: already claimed");

        claimedLoans[attestationRoot] = true;
        payout = address(this).balance;
        require(payout > 0, "Chronoloan: no balance");

        (bool ok, ) = msg.sender.call{value: payout}("");
        require(ok, "Chronoloan: transfer failed");

        emit LoanClaimed(attestationRoot, msg.sender, payout, loanCommitmentMerkleRoot);
    }

    function isAttested(bytes32 attestationRoot) external view returns (bool) {
        return attestations[attestationRoot].registered;
    }

    function contractBalance() external view returns (uint256) {
        return address(this).balance;
    }
}
