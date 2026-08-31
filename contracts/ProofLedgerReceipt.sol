// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title ProofLedgerReceipt — ERC-20 claim receipt for 137 ETH proof-ledger (NOT native ETH).
/// @notice PLR137 is a grey-area IOU representing a claim on proof-ledger ETH.
///         It is NOT L1 ETH. Redemption requires funded AetherionBridge or willing counterparty.
/// @dev Minting is attestation-gated by bundle root match. No fake L1 balance claims.
contract ProofLedgerReceipt {
    string public constant NAME = "Proof Ledger 137 Claim Receipt";
    string public constant SYMBOL = "PLR137";
    uint8 public constant DECIMALS = 18;

    bytes32 public immutable attestationBundleRoot;
    uint256 public immutable canonicalClaimWei;
    uint256 public immutable maxSupply;

    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    address public owner;
    bool public mintingClosed;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    event Mint(address indexed to, uint256 amount, bytes32 attestationRoot);
    event MintingClosed(bytes32 attestationRoot);

    modifier onlyOwner() {
        require(msg.sender == owner, "PLR137: not owner");
        _;
    }

    constructor(bytes32 _attestationBundleRoot, uint256 _canonicalClaimWei) {
        require(_attestationBundleRoot != bytes32(0), "PLR137: zero root");
        require(_canonicalClaimWei > 0, "PLR137: zero claim");
        attestationBundleRoot = _attestationBundleRoot;
        canonicalClaimWei = _canonicalClaimWei;
        maxSupply = _canonicalClaimWei;
        owner = msg.sender;
    }

    function mint(address to, uint256 amount, bytes32 bundleRoot) external onlyOwner {
        require(!mintingClosed, "PLR137: minting closed");
        require(bundleRoot == attestationBundleRoot, "PLR137: root mismatch");
        require(to != address(0), "PLR137: zero recipient");
        require(totalSupply + amount <= maxSupply, "PLR137: exceeds proof-ledger cap");
        totalSupply += amount;
        balanceOf[to] += amount;
        emit Transfer(address(0), to, amount);
        emit Mint(to, amount, bundleRoot);
    }

    function closeMinting() external onlyOwner {
        mintingClosed = true;
        emit MintingClosed(attestationBundleRoot);
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        _transfer(msg.sender, to, amount);
        return true;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        require(allowed >= amount, "PLR137: insufficient allowance");
        if (allowed != type(uint256).max) {
            allowance[from][msg.sender] = allowed - amount;
        }
        _transfer(from, to, amount);
        return true;
    }

    function _transfer(address from, address to, uint256 amount) internal {
        require(to != address(0), "PLR137: zero recipient");
        require(balanceOf[from] >= amount, "PLR137: insufficient balance");
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
    }

    function isNativeEth() external pure returns (bool) {
        return false;
    }
}
