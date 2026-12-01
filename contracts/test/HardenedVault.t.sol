// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {TestBase} from "./TestBase.sol";
import {MockPQC} from "../src/pqc/MockPQC.sol";
import {HardenedVault} from "../src/targets/HardenedVault.sol";
import {PQGuard} from "../src/fixkit/PQGuard.sol";
import {PQVault} from "../src/fixkit/PQVault.sol";

/// @notice The mirror of VulnerableVaultTest: every classical-only attack
///         that drained the vulnerable vault must be refused here, and the
///         legitimate PQ-signed flow must still work (SPEC §5.7 oracle).
contract HardenedVaultTest is TestBase {
    MockPQC internal mock;
    HardenedVault internal vault;

    address internal owner = address(0xA11CE);
    address internal guardian = address(0x6A2D);
    address internal accomplice = address(0xBAD5);
    address internal recipient = address(0xBEEF);

    bytes internal ownerPubkey = bytes("owner-ml-dsa-87-pubkey");
    bytes32 internal ownerSecret = keccak256("owner-secret");
    bytes internal guardianPubkey = bytes("guardian-ml-dsa-87-pubkey");
    bytes32 internal guardianSecret = keccak256("guardian-secret");

    uint256 internal deadline;

    function setUp() public {
        mock = new MockPQC();
        mock.registerKey(owner, ownerPubkey, ownerSecret);
        mock.registerKey(guardian, guardianPubkey, guardianSecret);
        vault = new HardenedVault(address(mock), owner, guardian, 1 ether, 1 days);
        vm.deal(owner, 100 ether);
        vm.prank(owner);
        vault.deposit{value: 10 ether}();
        deadline = block.timestamp + 1 hours;
    }

    function test_A1_ClassicalWithdrawRefused() public {
        // Attacker = owner address with only the classical key: no valid PQ
        // signature exists, so the withdrawal cannot be authorised.
        vm.prank(owner);
        vm.expectRevert(PQGuard.PQInvalidSignature.selector);
        // 0.5 ether is inside the daily budget, so the refusal is
        // attributable to the missing PQ signature alone.
        vault.withdraw(accomplice, 0.5 ether, deadline, bytes("classical-only"));
        assertEq(address(vault).balance, 10 ether, "nothing moved");
    }

    function test_A2_ClassicalOwnerRotationRefused() public {
        vm.prank(owner);
        vm.expectRevert(PQGuard.PQInvalidSignature.selector);
        vault.setOwner(accomplice, deadline, bytes("classical-only"));
        assertEq(vault.owner(), owner, "owner unchanged");
    }

    function test_A11_ClassicalFreezeRefused() public {
        // Freeze exists only as a PQ-signed operation (guardian or owner).
        vm.prank(owner);
        vm.expectRevert(PQGuard.PQInvalidSignature.selector);
        vault.freeze(deadline, bytes("classical-only"));
        assertFalse(vault.frozen(), "not frozen");
    }

    function test_LegitimatePQWithdrawStillWorks() public {
        uint256 nonce = vault.pqcNonces(owner, vault.OP_WITHDRAW());
        bytes32 digest = vault.pqcDigest(owner, vault.OP_WITHDRAW(), abi.encode(recipient, 0.25 ether), nonce, deadline);
        bytes memory sig = mock.mockSign(ownerPubkey, ownerSecret, abi.encodePacked(digest));
        vault.withdraw(recipient, 0.25 ether, deadline, sig);
        assertEq(recipient.balance, 0.25 ether, "PQ-signed withdrawal paid");
        assertEq(address(vault).balance, 9.75 ether, "vault debited exactly once");
    }
}
