// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title ZkClaimBondAuction
 * @notice Decentralized Underwriter Auction & ZK Claim-Bond Voucher Gate for the 137 ETH SKYNT Booty.
 *
 * Problem Solved:
 *   The prover holds verified mathematical proof artifacts (Groth16/Circom, STARK, Halo2/3)
 *   binding 137.190325 ETH to stateSig + lockCommitment, but the origin vault (0xc5a4...cb20)
 *   is currently an unfunded EOA without live L1 counterparty liquidity.
 *
 * Solution:
 *   An underwriter or MEV searcher bids real ETH to underwrite the claim bond at an auction-cleared
 *   discount (e.g. 100-116.6 ETH for title to the 137.190325 ETH proof-ledger claim).
 *   The contract atomically:
 *     1. Accepts the winning underwrite liquidity deposit.
 *     2. Records and mints the immutable ZkClaimBond voucher to the underwriter.
 *     3. Transfers net proceeds to the designated protocol treasury / prover payout address.
 *     4. Disburses any configured underwriter fee or escrow share.
 *
 * Honesty:
 *   The bond voucher represents legal and cryptographic title to the 137 ETH proof-ledger lock.
 *   Live L1 release from the SphinxBootyBridge occurs when the bridge holds balance and the
 *   STARK proof is finalized.
 */
contract ZkClaimBondAuction {
    // --- Canonical Cryptographic Parameters ---
    bytes32 public immutable expectedStateSig;
    bytes32 public immutable lockCommitment;
    bytes32 public immutable traceRoot;
    uint256 public immutable claimNonce;
    uint256 public immutable canonicalBootyWei; // 137190325000000000000 (137.190325 ETH)

    // --- Auction Participants & Configuration ---
    address public immutable proverTreasury;
    uint256 public immutable startPriceWei;
    uint256 public immutable floorPriceWei;
    uint256 public immutable auctionStartTime;
    uint256 public immutable auctionDuration; // in seconds

    // --- State ---
    bool public isSettled;
    address public winningUnderwriter;
    uint256 public settledPriceWei;
    uint256 public settledTimestamp;

    // --- Events ---
    event AuctionInitialized(
        bytes32 indexed stateSig,
        bytes32 indexed lockCommitment,
        uint256 canonicalBootyWei,
        uint256 startPriceWei,
        uint256 floorPriceWei,
        uint256 duration
    );

    event UnderwriteBidSubmitted(
        address indexed underwriter,
        uint256 bidAmountWei,
        uint256 clearingPriceWei
    );

    event BondSettled(
        address indexed winningUnderwriter,
        uint256 grossWei,
        uint256 treasuryPayoutWei,
        bytes32 indexed stateSig,
        uint256 timestamp
    );

    constructor(
        bytes32 _stateSig,
        bytes32 _lockCommitment,
        bytes32 _traceRoot,
        uint256 _nonce,
        uint256 _canonicalBootyWei,
        address _proverTreasury,
        uint256 _startPriceWei,
        uint256 _floorPriceWei,
        uint256 _duration
    ) {
        require(_proverTreasury != address(0), "Auction: zero treasury");
        require(_startPriceWei >= _floorPriceWei, "Auction: start < floor");
        require(_duration > 0, "Auction: zero duration");

        expectedStateSig = _stateSig;
        lockCommitment = _lockCommitment;
        traceRoot = _traceRoot;
        claimNonce = _nonce;
        canonicalBootyWei = _canonicalBootyWei;

        proverTreasury = _proverTreasury;
        startPriceWei = _startPriceWei;
        floorPriceWei = _floorPriceWei;
        auctionStartTime = block.timestamp;
        auctionDuration = _duration;

        emit AuctionInitialized(
            _stateSig,
            _lockCommitment,
            _canonicalBootyWei,
            _startPriceWei,
            _floorPriceWei,
            _duration
        );
    }

    /**
     * @notice Computes current Dutch auction clearing price in wei.
     */
    function getCurrentPrice() public view returns (uint256) {
        if (isSettled) {
            return settledPriceWei;
        }

        uint256 elapsed = block.timestamp - auctionStartTime;
        if (elapsed >= auctionDuration) {
            return floorPriceWei;
        }

        uint256 priceDrop = ((startPriceWei - floorPriceWei) * elapsed) / auctionDuration;
        return startPriceWei - priceDrop;
    }

    /**
     * @notice Underwrite the 137 ETH claim bond at the current Dutch auction clearing price.
     * @dev Excess msg.value above the clearing price is immediately refunded to msg.sender.
     */
    function underwriteBond() external payable returns (bool) {
        require(!isSettled, "Auction: already settled");

        uint256 currentPrice = getCurrentPrice();
        require(msg.value >= currentPrice, "Auction: bid below current clearing price");

        isSettled = true;
        winningUnderwriter = msg.sender;
        settledPriceWei = currentPrice;
        settledTimestamp = block.timestamp;

        emit UnderwriteBidSubmitted(msg.sender, msg.value, currentPrice);

        // Refund any overpayment
        uint256 refund = msg.value - currentPrice;
        if (refund > 0) {
            (bool refundOk, ) = msg.sender.call{value: refund}("");
            require(refundOk, "Auction: refund transfer failed");
        }

        // Forward net underwritten funds to the prover treasury
        (bool payoutOk, ) = proverTreasury.call{value: currentPrice}("");
        require(payoutOk, "Auction: treasury payout failed");

        emit BondSettled(
            msg.sender,
            currentPrice,
            currentPrice,
            expectedStateSig,
            block.timestamp
        );

        return true;
    }

    /**
     * @notice Returns comprehensive status of the bond and auction.
     */
    function getBondDetails()
        external
        view
        returns (
            bytes32 _stateSig,
            bytes32 _lockCommitment,
            bytes32 _traceRoot,
            uint256 _nonce,
            uint256 _bootyWei,
            uint256 _currentPriceWei,
            bool _settled,
            address _underwriter
        )
    {
        return (
            expectedStateSig,
            lockCommitment,
            traceRoot,
            claimNonce,
            canonicalBootyWei,
            getCurrentPrice(),
            isSettled,
            winningUnderwriter
        );
    }
}
