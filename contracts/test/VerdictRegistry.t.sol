// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {TestBase} from "./TestBase.sol";
import {MockPQC} from "../src/pqc/MockPQC.sol";
import {VerdictRegistry} from "../src/registry/VerdictRegistry.sol";
import {PQGuard} from "../src/fixkit/PQGuard.sol";

contract VerdictRegistryTest is TestBase {
    MockPQC internal mock;
    VerdictRegistry internal registry;

    address internal operator = address(0x09E8);
    address internal stranger = address(0x57AA);

    bytes internal operatorPubkey = bytes("operator-ml-dsa-87-pubkey");
    bytes32 internal operatorSecret = keccak256("operator-secret");

    address internal target = address(0x7A9E7);
    bytes32 internal runId = keccak256("run-1");
    bytes32 internal reportHash = sha256("canonical-report-json");

    uint256 internal deadline;

    function setUp() public {
        mock = new MockPQC();
        mock.registerKey(operator, operatorPubkey, operatorSecret);
        registry = new VerdictRegistry(address(mock), operator);
        deadline = block.timestamp + 1 hours;
    }

    function _record() internal {
        vm.prank(operator);
        registry.recordRun(target, runId, reportHash, 5, 10 ether, 4 ether, "1.0.0");
    }

    function _attestSig(bytes32 rid, address tgt, bytes32 rh) internal view returns (bytes memory) {
        uint256 nonce = registry.pqcNonces(operator, registry.OP_ATTEST());
        bytes32 digest = registry.pqcDigest(operator, registry.OP_ATTEST(), abi.encode(rid, tgt, rh), nonce, deadline);
        return mock.mockSign(operatorPubkey, operatorSecret, abi.encodePacked(digest));
    }

    function test_RecordRunOnlyOperator() public {
        vm.expectRevert(VerdictRegistry.NotOperator.selector);
        registry.recordRun(target, runId, reportHash, 5, 10 ether, 4 ether, "1.0.0");
        _record();
        VerdictRegistry.Run memory run = registry.getRun(runId);
        assertEq(run.target, target, "target recorded");
        assertEq(run.grade, 5, "grade F recorded");
        assertFalse(run.attested, "not attested yet");
    }

    function test_DuplicateRunRejected() public {
        _record();
        vm.prank(operator);
        vm.expectRevert(VerdictRegistry.RunAlreadyRecorded.selector);
        registry.recordRun(target, runId, reportHash, 1, 1 ether, 0, "1.0.0");
    }

    function test_AttestWithPQSignature() public {
        _record();
        bytes memory sig = _attestSig(runId, target, reportHash);
        registry.attest(runId, deadline, sig);
        VerdictRegistry.Run memory run = registry.getRun(runId);
        assertTrue(run.attested, "run attested");
        (uint8 grade, bytes32 latestId, bool attested) = registry.latestGrade(target);
        assertEq(grade, 5, "latest grade readable");
        assertEq(latestId, runId, "latest run id");
        assertTrue(attested, "latest attested flag");
    }

    function test_AttestRejectsBadSignature() public {
        _record();
        vm.expectRevert(PQGuard.PQInvalidSignature.selector);
        registry.attest(runId, deadline, bytes("classical-only-forgery"));
    }

    function test_AttestSignatureCannotBeReplayedAcrossRuns() public {
        _record();
        bytes32 runId2 = keccak256("run-2");
        vm.prank(operator);
        registry.recordRun(target, runId2, reportHash, 1, 10 ether, 0, "1.0.0");
        bytes memory sigForRun1 = _attestSig(runId, target, reportHash);
        vm.expectRevert(PQGuard.PQInvalidSignature.selector);
        registry.attest(runId2, deadline, sigForRun1);
    }

    function test_AttestUnknownRunReverts() public {
        vm.expectRevert(VerdictRegistry.RunNotFound.selector);
        registry.attest(keccak256("nope"), deadline, bytes("x"));
    }
}
