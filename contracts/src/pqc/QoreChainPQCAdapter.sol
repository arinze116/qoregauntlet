// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IPQC, IPQCVerifier, IPQCKeyStatus} from "./IPQC.sol";

/// @notice Production adapter: forwards IPQC calls to the real QoreChain
///         precompiles on diana/mainnet and FAILS CLOSED — any unsuccessful
///         call or empty/short return data reverts instead of being treated
///         as a negative or positive answer (SPEC §5.6, §9.6).
/// @dev ML-DSA-87 size checks are enforced here, at the production
///      boundary, so the Fix Kit logic above it stays verifier-agnostic.
///      The lengths are the CHAIN's canonical lengths, taken from the
///      installed qorechain SDK 0.14.0 (`ML_DSA_87_PUBLIC_KEY_LENGTH`
///      2592, `ML_DSA_87_SIGNATURE_LENGTH` 4627) — NOT the bare FIPS 204
///      signature size (4595): QoreChain's verifiable signature unit is
///      the SDK's 4627-byte encoding, and neither 4595-byte slice of it
///      verifies. The first version of this adapter enforced 4595 and
///      reverted every real signature; the diana testnet campaign
///      caught it (see docs/VERIFICATION.md). Take lengths from the
///      SDK, never from the textbook.
contract QoreChainPQCAdapter is IPQC {
    address public constant PQC_VERIFY_PRECOMPILE = 0x0000000000000000000000000000000000000a01;
    address public constant PQC_KEY_STATUS_PRECOMPILE = 0x0000000000000000000000000000000000000a02;

    uint256 public constant MLDSA87_PUBKEY_LENGTH = 2592;
    uint256 public constant MLDSA87_SIGNATURE_LENGTH = 4627;

    error PrecompileUnavailable();
    error InvalidPubkeyLength();
    error InvalidSignatureLength();

    function pqcVerify(bytes calldata pubkey, bytes calldata signature, bytes calldata message)
        external
        view
        override
        returns (bool valid)
    {
        if (pubkey.length != MLDSA87_PUBKEY_LENGTH) revert InvalidPubkeyLength();
        if (signature.length != MLDSA87_SIGNATURE_LENGTH) revert InvalidSignatureLength();
        (bool ok, bytes memory ret) =
            PQC_VERIFY_PRECOMPILE.staticcall(abi.encodeCall(IPQCVerifier.pqcVerify, (pubkey, signature, message)));
        if (!ok || ret.length < 32) revert PrecompileUnavailable();
        return abi.decode(ret, (bool));
    }

    function pqcKeyStatus(address account)
        external
        view
        override
        returns (bool registered, uint8 algorithmId, bytes memory pubkey)
    {
        (bool ok, bytes memory ret) =
            PQC_KEY_STATUS_PRECOMPILE.staticcall(abi.encodeCall(IPQCKeyStatus.pqcKeyStatus, (account)));
        // (bool, uint8, bytes) head is 96 bytes plus the dynamic tail offset.
        if (!ok || ret.length < 96) revert PrecompileUnavailable();
        return abi.decode(ret, (bool, uint8, bytes));
    }
}
