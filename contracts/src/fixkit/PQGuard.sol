// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IPQC} from "../pqc/IPQC.sol";

/// @notice PQGuard — the Fix Kit authorisation base contract (SPEC §5.6).
///
///         Authorisation model: a privileged operation executes only when it
///         carries an ML-DSA-87 signature, by the signer's *currently
///         registered* on-chain PQ key, over a digest binding:
///           domain separator, chain ID, this contract, signer,
///           operation class, per-(signer, operation) nonce, deadline, payload.
///         The key is read from the chain registry (via IPQC.pqcKeyStatus) on
///         every call and is never stored in the contract, so an on-chain key
///         rotation (MsgRotatePQCKey) takes effect immediately and stale-key
///         signatures stop working (attack A7 defence).
///
///         Fail-closed: IPQC implementations revert on empty precompile
///         returns (production adapter) and this contract reverts on
///         unregistered keys and invalid signatures — there is no code path
///         that proceeds without a positive verification (attack A8 defence).
///         Separate nonce spaces per (signer, operation class) make a
///         signature for one operation useless for any other, and the nonce
///         makes every signature single-use (attack A6 defence).
abstract contract PQGuard {
    IPQC public immutable pqc;
    address public pqController;

    bytes32 public constant GUARD_DOMAIN = keccak256("QoreGauntlet.PQGuard.v1");

    /// @notice Per-(signer, operation class) nonce spaces.
    mapping(address => mapping(bytes32 => uint256)) public pqcNonces;

    error PQDeadlineExpired();
    error PQKeyNotRegistered();
    error PQInvalidSignature();
    error PQZeroAddress();

    event PQControllerRotated(address indexed previous, address indexed next);

    constructor(address pqc_, address pqController_) {
        if (pqc_ == address(0) || pqController_ == address(0)) revert PQZeroAddress();
        pqc = IPQC(pqc_);
        pqController = pqController_;
    }

    /// @notice The exact digest a PQ signature must cover. Public so off-chain
    ///         signers (and the attack engine, as a control) can reproduce it.
    function pqcDigest(address signer, bytes32 opClass, bytes memory payload, uint256 nonce, uint256 deadline)
        public
        view
        returns (bytes32)
    {
        return keccak256(abi.encode(GUARD_DOMAIN, block.chainid, address(this), signer, opClass, nonce, deadline, payload));
    }

    /// @notice Authorise one operation for the PQ controller.
    function _pqcAuthorize(bytes32 opClass, bytes memory payload, uint256 deadline, bytes memory signature)
        internal
        returns (bytes32 digest)
    {
        return _pqcAuthorizeFor(pqController, opClass, payload, deadline, signature);
    }

    /// @notice Authorise one operation for an arbitrary signer (e.g. a
    ///         guardian) against that signer's registered PQ key.
    function _pqcAuthorizeFor(
        address signer,
        bytes32 opClass,
        bytes memory payload,
        uint256 deadline,
        bytes memory signature
    ) internal returns (bytes32 digest) {
        if (block.timestamp > deadline) revert PQDeadlineExpired();
        (bool registered,, bytes memory pubkey) = pqc.pqcKeyStatus(signer);
        if (!registered || pubkey.length == 0) revert PQKeyNotRegistered();
        uint256 nonce = pqcNonces[signer][opClass];
        digest = pqcDigest(signer, opClass, payload, nonce, deadline);
        if (!pqc.pqcVerify(pubkey, signature, abi.encodePacked(digest))) {
            revert PQInvalidSignature();
        }
        pqcNonces[signer][opClass] = nonce + 1;
    }

    /// @notice Rotate the PQ controller. Only callable from a function that
    ///         has already authorised the rotation with the current
    ///         controller's PQ signature.
    function _rotatePQController(address next) internal {
        if (next == address(0)) revert PQZeroAddress();
        address previous = pqController;
        pqController = next;
        emit PQControllerRotated(previous, next);
    }
}
