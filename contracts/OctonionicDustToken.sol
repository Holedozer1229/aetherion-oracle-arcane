// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title OctonionicDustToken (ODUST)
 * @notice ERC-20 Token representing Octonionic Dust collected via non-associative Fano triple mixing.
 *
 * Backed by deterministic residue norms from scripts/octonionic-dust-collect.py:
 * - Method 1 (Random Mixing):               2,498,834,537 units
 * - Method 2 (Quaternion Triple Crossing):  2,187,038,491 units
 * - Total Supply:                           4,685,873,028 units (46.85873028 ODUST, 8 decimals)
 */
contract OctonionicDustToken {
    string public constant name = "Octonionic Dust";
    string public constant symbol = "ODUST";
    uint8 public constant decimals = 8;
    uint256 public constant totalSupply = 4685873028;

    bytes16 public constant SEED = 0x94758b37c7910483ac9858d4511251db;
    bytes8 public constant INITIAL_STATE_HASH = 0x1e2102d3d74cef8a;
    uint256 public constant METHOD1_DUST = 2498834537;
    uint256 public constant METHOD2_DUST = 2187038491;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    constructor(address initialHolder) {
        address recipient = initialHolder != address(0) ? initialHolder : msg.sender;
        balanceOf[recipient] = totalSupply;
        emit Transfer(address(0), recipient, totalSupply);
    }

    function transfer(address to, uint256 value) external returns (bool) {
        require(to != address(0), "ERC20: transfer to zero address");
        require(balanceOf[msg.sender] >= value, "ERC20: insufficient balance");

        balanceOf[msg.sender] -= value;
        balanceOf[to] += value;
        emit Transfer(msg.sender, to, value);
        return true;
    }

    function approve(address spender, uint256 value) external returns (bool) {
        require(spender != address(0), "ERC20: approve to zero address");
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        require(to != address(0), "ERC20: transfer to zero address");
        require(balanceOf[from] >= value, "ERC20: insufficient balance");
        require(allowance[from][msg.sender] >= value, "ERC20: insufficient allowance");

        if (allowance[from][msg.sender] != type(uint256).max) {
            allowance[from][msg.sender] -= value;
        }

        balanceOf[from] -= value;
        balanceOf[to] += value;
        emit Transfer(from, to, value);
        return true;
    }
}
