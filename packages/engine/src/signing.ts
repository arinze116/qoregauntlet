import { encodeAbiParameters, keccak256, toBytes, toHex, type Hex } from "viem";

/**
 * LOCAL-ONLY signing helpers for the MockPQC model. These reproduce the
 * mock's signature scheme (see contracts/src/pqc/MockPQC.sol):
 *   signature = keccak256(abi.encode(secret, pubkey, message))
 * They exist so the local Anvil campaign can produce and replay PQ-side
 * signatures. They are NOT ML-DSA-87 and must never be presented as such;
 * real ML-DSA signing happens through @qorechain/pqc on diana.
 */
export function mockSecret(label: string): Hex {
  return keccak256(toBytes(label));
}

export function mockPubkey(label: string): Hex {
  return toHex(toBytes(label));
}

export function mockSign(pubkey: Hex, secret: Hex, message: Hex): Hex {
  return keccak256(
    encodeAbiParameters(
      [{ type: "bytes32" }, { type: "bytes" }, { type: "bytes" }],
      [secret, pubkey, message],
    ),
  );
}

/** The VulnerableVault weak digest: keccak256(abi.encode(to, amount)) only. */
export function weakDigest(to: `0x${string}`, amount: bigint): Hex {
  return keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [to, amount]));
}
