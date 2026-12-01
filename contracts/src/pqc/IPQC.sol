// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @notice Single-function interface matching the real QoreChain `pqcVerify`
///         precompile at 0x0000000000000000000000000000000000000A01.
///         ABI extracted from the installed qorechain-evm package (0.14.0) `IQORE_PQC_ABI`
///         (see docs/VERIFICATION.md).
interface IPQCVerifier {
    function pqcVerify(bytes calldata pubkey, bytes calldata signature, bytes calldata message)
        external
        view
        returns (bool valid);
}

/// @notice Single-function interface matching the real QoreChain `pqcKeyStatus`
///         precompile at 0x0000000000000000000000000000000000000A02.
///         ABI extracted from the installed qorechain-evm package (0.14.0) `IQORE_PQC_ABI`.
///         NOTE: the precompile returns exactly (registered, algorithmId,
///         pubkey). It does NOT expose a proof-of-possession flag; possession
///         is enforced by the chain at key-registration time and is visible
///         off-chain via the REST PQC key query (`possessionProven`).
interface IPQCKeyStatus {
    function pqcKeyStatus(address account)
        external
        view
        returns (bool registered, uint8 algorithmId, bytes memory pubkey);
}

/// @notice Combined interface QoreGauntlet contracts code against. The
///         production implementation is QoreChainPQCAdapter (forwards to the
///         two precompiles); local tests use MockPQC.
interface IPQC is IPQCVerifier, IPQCKeyStatus {}
