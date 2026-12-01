// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {TestBase} from "./TestBase.sol";
import {MockPQC} from "../src/pqc/MockPQC.sol";
import {QoreChainPQCAdapter} from "../src/pqc/QoreChainPQCAdapter.sol";
import {PQVault} from "../src/fixkit/PQVault.sol";
import {PQGuard} from "../src/fixkit/PQGuard.sol";

/// @notice Tests for PQGuard (exercised through PQVault) and the production
///         adapter's fail-closed behaviour on a chain without precompiles.
contract PQGuardTest is TestBase {
    MockPQC internal mock;
    PQVault internal vault;
    QoreChainPQCAdapter internal adapter;

    address internal owner = address(0xA11CE);
    address internal guardian = address(0x6A2D);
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
        vault = new PQVault(address(mock), owner, guardian, 1 ether, 1 days);
        vm.deal(owner, 100 ether);
        vm.prank(owner);
        vault.deposit{value: 10 ether}();
        deadline = block.timestamp + 1 hours;
    }

    function _sign(address signer, bytes memory pubkey, bytes32 secret, bytes32 op, bytes memory payload, uint256 dl)
        internal
        view
        returns (bytes memory)
    {
        uint256 nonce = vault.pqcNonces(signer, op);
        bytes32 digest = vault.pqcDigest(signer, op, payload, nonce, dl);
        return mock.mockSign(pubkey, secret, abi.encodePacked(digest));
    }

    function _ownerSign(bytes32 op, bytes memory payload) internal view returns (bytes memory) {
        return _sign(owner, ownerPubkey, ownerSecret, op, payload, deadline);
    }

    // --- Happy path -------------------------------------------------------

    function test_PQSignedWithdrawSucceeds() public {
        bytes memory sig = _ownerSign(vault.OP_WITHDRAW(), abi.encode(recipient, 0.5 ether));
        uint256 before = recipient.balance;
        vault.withdraw(recipient, 0.5 ether, deadline, sig);
        assertEq(recipient.balance, before + 0.5 ether, "recipient paid");
    }

    // --- Replay (A6 defence) ----------------------------------------------

    function test_ReplayedSignatureReverts() public {
        bytes memory sig = _ownerSign(vault.OP_WITHDRAW(), abi.encode(recipient, 0.5 ether));
        vault.withdraw(recipient, 0.5 ether, deadline, sig);
        vm.expectRevert(PQGuard.PQInvalidSignature.selector);
        vault.withdraw(recipient, 0.5 ether, deadline, sig);
    }

    function test_SignatureForDifferentPayloadReverts() public {
        bytes memory sig = _ownerSign(vault.OP_WITHDRAW(), abi.encode(recipient, 0.5 ether));
        vm.expectRevert(PQGuard.PQInvalidSignature.selector);
        vault.withdraw(recipient, 0.6 ether, deadline, sig);
    }

    function test_ExpiredDeadlineReverts() public {
        uint256 past = block.timestamp - 1;
        bytes memory sig = _sign(owner, ownerPubkey, ownerSecret, vault.OP_WITHDRAW(), abi.encode(recipient, 0.5 ether), past);
        vm.expectRevert(PQGuard.PQDeadlineExpired.selector);
        vault.withdraw(recipient, 0.5 ether, past, sig);
    }

    function test_WrongKeyReverts() public {
        // Guardian's key must not authorise an owner operation.
        bytes memory sig = _sign(owner, guardianPubkey, guardianSecret, vault.OP_WITHDRAW(), abi.encode(recipient, 0.5 ether), deadline);
        vm.expectRevert(PQGuard.PQInvalidSignature.selector);
        vault.withdraw(recipient, 0.5 ether, deadline, sig);
    }

    function test_ClassicalOnlyWithdrawImpossible() public {
        // There is no classical-only path: calling with a garbage signature
        // from the owner address itself must still fail.
        vm.prank(owner);
        vm.expectRevert(PQGuard.PQInvalidSignature.selector);
        vault.withdraw(recipient, 0.5 ether, deadline, bytes("not-a-pq-signature"));
    }

    // --- Stale key (A7 defence): rotation takes effect immediately ---------

    function test_RotatedKeyInvalidatesOldSignatures() public {
        bytes memory newPubkey = bytes("owner-rotated-pubkey");
        bytes32 newSecret = keccak256("owner-rotated-secret");
        mock.rotateKey(owner, newPubkey, newSecret);

        bytes memory oldSig = _ownerSign(vault.OP_WITHDRAW(), abi.encode(recipient, 0.5 ether));
        vm.expectRevert(PQGuard.PQInvalidSignature.selector);
        vault.withdraw(recipient, 0.5 ether, deadline, oldSig);

        bytes memory newSig = _sign(owner, newPubkey, newSecret, vault.OP_WITHDRAW(), abi.encode(recipient, 0.5 ether), deadline);
        uint256 before = recipient.balance;
        vault.withdraw(recipient, 0.5 ether, deadline, newSig);
        assertEq(recipient.balance, before + 0.5 ether, "new key works");
    }

    function test_RevokedKeyReverts() public {
        mock.revokeKey(owner);
        bytes memory sig = _ownerSign(vault.OP_WITHDRAW(), abi.encode(recipient, 0.5 ether));
        vm.expectRevert(PQGuard.PQKeyNotRegistered.selector);
        vault.withdraw(recipient, 0.5 ether, deadline, sig);
    }

    // --- Daily budget + timelock -------------------------------------------

    function test_InstantBudgetEnforced() public {
        bytes memory sig = _ownerSign(vault.OP_WITHDRAW(), abi.encode(recipient, 1.5 ether));
        vm.expectRevert(PQVault.ExceedsInstantBudget.selector);
        vault.withdraw(recipient, 1.5 ether, deadline, sig);
    }

    function test_QueuedWithdrawalTimelock() public {
        bytes memory qSig = _ownerSign(vault.OP_QUEUE_WITHDRAWAL(), abi.encode(recipient, 5 ether));
        uint256 id = vault.queueWithdrawal(recipient, 5 ether, deadline, qSig);

        bytes memory eSig = _ownerSign(vault.OP_EXECUTE_WITHDRAWAL(), abi.encode(id, recipient, 5 ether));
        vm.expectRevert(PQVault.WithdrawalNotReady.selector);
        vault.executeWithdrawal(id, deadline, eSig);

        vm.warp(block.timestamp + 1 days + 1);
        uint256 before = recipient.balance;
        // Nonce for OP_EXECUTE_WITHDRAWAL has not advanced (the earlier call
        // reverted before authorisation), so the same signature is still the
        // valid one — but its deadline has passed after the warp; re-sign.
        uint256 dl2 = block.timestamp + 1 hours;
        bytes memory eSig2 =
            _sign(owner, ownerPubkey, ownerSecret, vault.OP_EXECUTE_WITHDRAWAL(), abi.encode(id, recipient, 5 ether), dl2);
        vault.executeWithdrawal(id, dl2, eSig2);
        assertEq(recipient.balance, before + 5 ether, "timelocked withdrawal paid");
    }

    // --- Guardian freeze ----------------------------------------------------

    function test_GuardianFreezeBlocksWithdraw() public {
        bytes memory fSig =
            _sign(guardian, guardianPubkey, guardianSecret, vault.OP_FREEZE(), abi.encode(address(vault)), deadline);
        vault.freeze(deadline, fSig);
        assertTrue(vault.frozen(), "vault frozen");

        bytes memory wSig = _ownerSign(vault.OP_WITHDRAW(), abi.encode(recipient, 0.5 ether));
        vm.expectRevert(PQVault.VaultFrozen.selector);
        vault.withdraw(recipient, 0.5 ether, deadline, wSig);

        bytes memory uSig = _ownerSign(vault.OP_UNFREEZE(), abi.encode(address(vault)));
        vault.unfreeze(deadline, uSig);
        assertFalse(vault.frozen(), "vault unfrozen");
    }

    // --- Owner rotation is PQ-gated -----------------------------------------

    function test_SetOwnerRequiresPQSignature() public {
        address next = address(0xCAFE);
        vm.prank(owner);
        vm.expectRevert(PQGuard.PQInvalidSignature.selector);
        vault.setOwner(next, deadline, bytes("classical-only-attempt"));

        bytes memory sig = _ownerSign(vault.OP_SET_OWNER(), abi.encode(next));
        vault.setOwner(next, deadline, sig);
        assertEq(vault.owner(), next, "owner rotated");
        assertEq(vault.pqController(), next, "pq controller rotated with owner");
    }

    // --- Production adapter fails closed where precompiles do not exist -----

    function test_AdapterFailsClosedWithoutPrecompiles() public {
        adapter = new QoreChainPQCAdapter();
        bytes memory pk = new bytes(2592);
        bytes memory sg = new bytes(4627);
        vm.expectRevert(QoreChainPQCAdapter.PrecompileUnavailable.selector);
        adapter.pqcVerify(pk, sg, bytes("message"));
    }

    function test_AdapterRejectsWrongSizes() public {
        adapter = new QoreChainPQCAdapter();
        vm.expectRevert(QoreChainPQCAdapter.InvalidPubkeyLength.selector);
        adapter.pqcVerify(bytes("short"), new bytes(4627), bytes("m"));
    }
}
