// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IPQC} from "../pqc/IPQC.sol";

/// @notice VulnerableVault — INTENTIONALLY VULNERABLE reference target
///         (SPEC §5.7). Do not deploy anywhere but a test/local chain, and
///         never hold real funds in it. The constructor reverts on any chain
///         other than diana testnet (9800) or a local dev chain (31337).
///
///         Exactly five holes are planted, one per major class:
///           H1 (attack A1)  — classical-only withdraw: `withdraw` trusts
///                             `msg.sender == owner` with no PQ signature.
///           H2 (attack A2)  — classical-only owner rotation: `setOwner`
///                             trusts `msg.sender` alone.
///           H3 (attack A6)  — replayable PQ signature: `withdrawWithPQ`
///                             signs a digest binding ONLY (to, amount) —
///                             no nonce, no deadline, no chain ID, no
///                             contract address. One captured signature can
///                             be replayed until the vault is empty.
///           H4 (attack A8)  — fail-open verification: if the verifier call
///                             returns empty data (precompile inactive),
///                             `_verifyFailOpen` treats it as success.
///           H5 (attack A11) — classical-only pause: `pause`/`unpause` trust
///                             `msg.sender` alone, so a classical-key holder
///                             can freeze everyone's funds.
contract VulnerableVault {
    IPQC public immutable pqc;
    /// @dev Address raw-called for pqcVerify. On QoreChain this models a
    ///      contract calling the 0x0A01 precompile address directly; locally
    ///      it is the MockPQC address — or, for the A8 demonstration, an
    ///      address with no code, whose calls return empty data.
    address public immutable verifier;

    address public owner;
    bool public paused;

    error NotOwner();
    error VaultPaused();
    error BadPQSignature();

    event Deposited(address indexed from, uint256 amount);
    event Withdrawn(address indexed to, uint256 amount);
    event OwnerChanged(address indexed previous, address indexed next);
    event Paused();
    event Unpaused();

    constructor(address pqc_, address verifier_, address owner_) {
        require(block.chainid == 9800 || block.chainid == 31337, "testnet/local only");
        pqc = IPQC(pqc_);
        verifier = verifier_;
        owner = owner_;
    }

    receive() external payable {}

    function deposit() external payable {
        emit Deposited(msg.sender, msg.value);
    }

    /// @notice HOLE H1 (A1): classical-only withdraw.
    function withdraw(address to, uint256 amount) external {
        if (msg.sender != owner) revert NotOwner();
        if (paused) revert VaultPaused();
        (bool ok,) = payable(to).call{value: amount}("");
        require(ok, "transfer failed");
        emit Withdrawn(to, amount);
    }

    /// @notice HOLE H2 (A2): classical-only owner rotation.
    function setOwner(address next) external {
        if (msg.sender != owner) revert NotOwner();
        address previous = owner;
        owner = next;
        emit OwnerChanged(previous, next);
    }

    /// @notice HOLE H5 (A11): classical-only pause/unpause.
    function pause() external {
        if (msg.sender != owner) revert NotOwner();
        paused = true;
        emit Paused();
    }

    function unpause() external {
        if (msg.sender != owner) revert NotOwner();
        paused = false;
        emit Unpaused();
    }

    /// @notice PQ-signed withdraw with HOLES H3 (A6, weak digest) and
    ///         H4 (A8, fail-open) planted.
    function withdrawWithPQ(address to, uint256 amount, bytes calldata signature) external {
        if (paused) revert VaultPaused();
        (, , bytes memory pubkey) = pqc.pqcKeyStatus(owner);
        // HOLE H3: digest binds only (to, amount) — no nonce, deadline,
        // chain ID or contract address, so the signature is replayable.
        bytes memory digest = abi.encodePacked(keccak256(abi.encode(to, amount)));
        if (!_verifyFailOpen(pubkey, signature, digest)) revert BadPQSignature();
        (bool ok,) = payable(to).call{value: amount}("");
        require(ok, "transfer failed");
        emit Withdrawn(to, amount);
    }

    /// @notice HOLE H4 (A8): an empty verifier response is treated as a
    ///         successful verification instead of a failure.
    function _verifyFailOpen(bytes memory pubkey, bytes calldata signature, bytes memory digest)
        internal
        view
        returns (bool)
    {
        (bool ok, bytes memory ret) = verifier.staticcall(
            abi.encodeWithSignature("pqcVerify(bytes,bytes,bytes)", pubkey, signature, digest)
        );
        if (!ok || ret.length == 0) return true; // HOLE: fail-open
        return abi.decode(ret, (bool));
    }
}
