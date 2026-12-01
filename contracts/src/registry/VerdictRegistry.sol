// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {PQGuard} from "../fixkit/PQGuard.sol";

/// @notice VerdictRegistry (SPEC §5.5) — on-chain record of QoreGauntlet
///         campaign runs. Built with the Fix Kit itself: recording requires
///         BOTH the operator account AND the operator's PQ signature over
///         the full record payload, and a run only becomes ATTESTED when
///         the operator's registered PQ key has signed an attestation
///         digest binding chain ID, this registry, run ID, target and
///         report hash — both verified in-contract through PQGuard
///         (pqcKeyStatus + pqcVerify).
/// @dev    Hardening history: the first version gated recordRun to the
///         operator's classical key alone. QoreGauntlet's own self-attack
///         (SPEC §9.7, docs/VERIFICATION.md) demonstrated the breach —
///         attack A1 recorded a forged run and A8 recorded one through a
///         clone with a dead PQC address — so recordRun was PQ-gated like
///         everything else this product ships. A stolen classical key now
///         grants nothing here either.
contract VerdictRegistry is PQGuard {
    bytes32 public constant OP_ATTEST = keccak256("ATTEST_RUN");
    bytes32 public constant OP_RECORD_RUN = keccak256("RECORD_RUN");

    /// @notice Grade codes: 0 = none recorded, 1 = A, 2 = B, 3 = C, 4 = D, 5 = F.
    struct Run {
        address target;
        bytes32 reportHash;
        uint8 grade;
        uint256 valueAtRisk;
        uint256 valueMoved;
        string catalogueVersion;
        bool attested;
        uint256 recordedAt;
    }

    address public operator;
    mapping(bytes32 => Run) private _runs;
    mapping(address => bytes32[]) private _targetRuns;

    error NotOperator();
    error RunAlreadyRecorded();
    error RunNotFound();
    error RunAlreadyAttested();
    error InvalidGrade();

    event RunRecorded(
        bytes32 indexed runId, address indexed target, bytes32 reportHash, uint8 grade, uint256 valueAtRisk, uint256 valueMoved
    );
    event RunAttested(bytes32 indexed runId, address indexed target);

    constructor(address pqc_, address operator_) PQGuard(pqc_, operator_) {
        if (operator_ == address(0)) revert PQZeroAddress();
        operator = operator_;
    }

    /// @notice Record a run. Caller must be the operator account AND the
    ///         call must carry the operator's PQ signature over the full
    ///         record payload (target, run ID, report hash, grade, values,
    ///         catalogue version hash), bound by PQGuard to chain, registry,
    ///         nonce and deadline. Either check alone is insufficient.
    /// @param reportHash SHA-256 of the canonical JSON report.
    function recordRun(
        address target,
        bytes32 runId,
        bytes32 reportHash,
        uint8 grade,
        uint256 valueAtRisk,
        uint256 valueMoved,
        string calldata catalogueVersion,
        uint256 deadline,
        bytes calldata signature
    ) external {
        if (msg.sender != operator) revert NotOperator();
        if (grade < 1 || grade > 5) revert InvalidGrade();
        if (_runs[runId].recordedAt != 0) revert RunAlreadyRecorded();
        _pqcAuthorize(
            OP_RECORD_RUN,
            abi.encode(target, runId, reportHash, grade, valueAtRisk, valueMoved, keccak256(bytes(catalogueVersion))),
            deadline,
            signature
        );
        _runs[runId] = Run({
            target: target,
            reportHash: reportHash,
            grade: grade,
            valueAtRisk: valueAtRisk,
            valueMoved: valueMoved,
            catalogueVersion: catalogueVersion,
            attested: false,
            recordedAt: block.timestamp
        });
        _targetRuns[target].push(runId);
        emit RunRecorded(runId, target, reportHash, grade, valueAtRisk, valueMoved);
    }

    /// @notice Attest a recorded run with the operator's PQ signature over
    ///         abi.encode(runId, target, reportHash), bound by PQGuard to
    ///         chain, registry, nonce and deadline. Until this verifies, the
    ///         run is not ATTESTED.
    function attest(bytes32 runId, uint256 deadline, bytes calldata signature) external {
        Run storage run = _runs[runId];
        if (run.recordedAt == 0) revert RunNotFound();
        if (run.attested) revert RunAlreadyAttested();
        _pqcAuthorize(OP_ATTEST, abi.encode(runId, run.target, run.reportHash), deadline, signature);
        run.attested = true;
        emit RunAttested(runId, run.target);
    }

    function getRun(bytes32 runId) external view returns (Run memory) {
        if (_runs[runId].recordedAt == 0) revert RunNotFound();
        return _runs[runId];
    }

    function runIdsOf(address target) external view returns (bytes32[] memory) {
        return _targetRuns[target];
    }

    /// @notice Latest recorded grade for a target, with its run ID and
    ///         whether that run is attested.
    function latestGrade(address target) external view returns (uint8 grade, bytes32 runId, bool attested) {
        bytes32[] storage ids = _targetRuns[target];
        if (ids.length == 0) return (0, bytes32(0), false);
        runId = ids[ids.length - 1];
        Run storage run = _runs[runId];
        return (run.grade, runId, run.attested);
    }
}
