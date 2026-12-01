// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @notice Minimal cheatcode interface + assertions, so the suite needs no
///         external dependencies (no forge-std download).
interface Vm {
    function warp(uint256 newTimestamp) external;
    function prank(address msgSender) external;
    function deal(address account, uint256 newBalance) external;
    function expectRevert() external;
    function expectRevert(bytes4 revertData) external;
}

abstract contract TestBase {
    Vm internal constant vm = Vm(0x7109709ECfa91a80626fF3989D68f67F5b1DD12D);

    function assertTrue(bool cond, string memory msg_) internal pure {
        if (!cond) revert(msg_);
    }

    function assertFalse(bool cond, string memory msg_) internal pure {
        if (cond) revert(msg_);
    }

    function assertEq(uint256 a, uint256 b, string memory msg_) internal pure {
        if (a != b) revert(msg_);
    }

    function assertEq(address a, address b, string memory msg_) internal pure {
        if (a != b) revert(msg_);
    }

    function assertEq(bytes32 a, bytes32 b, string memory msg_) internal pure {
        if (a != b) revert(msg_);
    }
}
