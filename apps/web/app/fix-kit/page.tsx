import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ATTACKS } from "@/lib/catalogue";

export const dynamic = "force-dynamic";

function readContract(rel: string): string {
  try {
    return readFileSync(join(process.cwd(), "..", "..", "contracts", "src", rel), "utf8");
  } catch {
    return "// source unavailable in this deployment";
  }
}

/** Trim a Solidity file to its informative head for display. */
function excerpt(source: string, lines = 60): string {
  return source.split("\n").slice(0, lines).join("\n");
}

export default function FixKit() {
  const pqGuard = readContract("fixkit/PQGuard.sol");
  const adapter = readContract("pqc/QoreChainPQCAdapter.sol");

  return (
    <>
      <section className="prose-col">
        <p className="kicker">Fix Kit</p>
        <h1>The patterns that close the holes</h1>
        <p className="lede">
          Every finding in a QoreGauntlet report names the pattern below that closes it. The Fix Kit is a
          Solidity library in this repository (<span className="mono">contracts/src/fixkit/</span>), tested
          by the Foundry suite, and it is what turns VulnerableVault into HardenedVault.
        </p>
        <h2>PQGuard — the authorisation pattern</h2>
        <p>
          A guarded operation carries an ML-DSA-87 signature over a digest that binds the domain, chain ID,
          contract address, signer, operation class, payload, a per-(signer, operation) nonce and a
          deadline. The contract reads the signer&rsquo;s key live from the chain registry via{" "}
          <span className="mono">pqcKeyStatus</span> (0x…0A02) and verifies the signature via{" "}
          <span className="mono">pqcVerify</span> (0x…0A01). The key is never stored in the contract, so
          rotating it on-chain rotates it for every guarded contract at once.
        </p>
        <pre className="code">{excerpt(pqGuard)}</pre>
        <h2>Fail closed — the adapter</h2>
        <p>
          Where the precompiles are inactive they return empty data. The production adapter checks
          return-data length and the ML-DSA-87 sizes (2,592-byte public key, 4,595-byte signature) and
          reverts on anything short. An inactive precompile stops the call; it never waves it through.
        </p>
        <pre className="code">{excerpt(adapter, 45)}</pre>
        <h2>PQVault — the template</h2>
        <p>
          <span className="mono">PQVault.sol</span> applies PQGuard to withdraw, owner rotation, guardian
          rotation and freeze/unfreeze, and adds a second line of defence: instant withdrawals are bounded
          by a daily budget, and anything above it waits out a timelock. Even a stolen post-quantum key is
          bounded by that budget until the timelock expires.
        </p>
      </section>

      <section className="prose-col">
        <p className="kicker">Per-attack remediation</p>
        {ATTACKS.map((a) => (
          <article key={a.id} id={a.id} style={{ margin: "2rem 0" }}>
            <p className="kicker" style={{ margin: 0 }}>
              {a.id} · {a.severity}
              {a.dianaOnly ? " · diana only" : ""}
            </p>
            <h3 style={{ marginTop: "0.3rem" }}>
              {a.name} — {a.fixTitle}
            </h3>
            <p className="dim">{a.description}</p>
            <p>{a.fix}</p>
          </article>
        ))}
      </section>
    </>
  );
}
