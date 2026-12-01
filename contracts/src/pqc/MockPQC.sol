// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IPQC} from "./IPQC.sol";

/// @notice TEST-ONLY mock of the QoreChain PQC precompiles. There is no
///         ML-DSA-87 verifier in a local EVM, so this mock models the
///         *authorisation semantics* — a registered pubkey per account, key
///         rotation/revocation, and a signature that only the holder of the
///         key's secret can produce — without claiming to be ML-DSA.
///         Signature scheme (test only): signature =
///         keccak256(abi.encode(secret, pubkey, message)) as 32 raw bytes.
///         The secret is stored in this contract, which is exactly why this
///         mock must never be deployed outside a local test chain.
contract MockPQC is IPQC {
    struct KeyRecord {
        bool registered;
        uint8 algorithmId;
        bytes pubkey;
    }

    mapping(address => KeyRecord) private _keys;
    mapping(bytes32 => bytes32) private _secretByPubkeyHash;

    event KeyRegistered(address indexed account, bytes32 pubkeyHash);
    event KeyRotated(address indexed account, bytes32 pubkeyHash);
    event KeyRevoked(address indexed account);

    function registerKey(address account, bytes calldata pubkey, bytes32 secret) external {
        require(pubkey.length > 0, "empty pubkey");
        require(secret != bytes32(0), "empty secret");
        _keys[account] = KeyRecord({registered: true, algorithmId: 1, pubkey: pubkey});
        _secretByPubkeyHash[keccak256(pubkey)] = secret;
        emit KeyRegistered(account, keccak256(pubkey));
    }

    function rotateKey(address account, bytes calldata newPubkey, bytes32 newSecret) external {
        require(_keys[account].registered, "not registered");
        bytes memory old = _keys[account].pubkey;
        if (old.length > 0) delete _secretByPubkeyHash[keccak256(old)];
        require(newPubkey.length > 0 && newSecret != bytes32(0), "bad key");
        _keys[account] = KeyRecord({registered: true, algorithmId: 1, pubkey: newPubkey});
        _secretByPubkeyHash[keccak256(newPubkey)] = newSecret;
        emit KeyRotated(account, keccak256(newPubkey));
    }

    function revokeKey(address account) external {
        bytes memory old = _keys[account].pubkey;
        if (old.length > 0) delete _secretByPubkeyHash[keccak256(old)];
        delete _keys[account];
        emit KeyRevoked(account);
    }

    /// @notice Test helper: produce a mock signature for (pubkey, message).
    function mockSign(bytes calldata pubkey, bytes32 secret, bytes calldata message)
        external
        pure
        returns (bytes memory)
    {
        return abi.encodePacked(keccak256(abi.encode(secret, pubkey, message)));
    }

    function pqcKeyStatus(address account)
        external
        view
        override
        returns (bool registered, uint8 algorithmId, bytes memory pubkey)
    {
        KeyRecord storage k = _keys[account];
        return (k.registered, k.algorithmId, k.pubkey);
    }

    function pqcVerify(bytes calldata pubkey, bytes calldata signature, bytes calldata message)
        external
        view
        override
        returns (bool valid)
    {
        if (signature.length != 32) return false;
        bytes32 secret = _secretByPubkeyHash[keccak256(pubkey)];
        if (secret == bytes32(0)) return false;
        return keccak256(abi.encode(secret, pubkey, message)) == abi.decode(signature, (bytes32));
    }
}
