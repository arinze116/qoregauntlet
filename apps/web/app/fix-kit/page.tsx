import { ATTACKS } from "@/lib/catalogue";
import { SectionHead } from "@/components/Section";
import { PQGUARD_SOL, QORECHAIN_PQC_ADAPTER_SOL } from "@/lib/contractSources";

export const dynamic = "force-dynamic";

/** Trim a Solidity file to its informative head for display. */
function excerpt(source: string, lines = 60): string {
  return source.split("\n").slice(0, lines).join("\n");
}

/** A code plate: the journal's dark figure treatment (design.md v2 §6). */
function Plate({ caption, children }: { caption: string; children: string }) {
  return (
    <figure className="my-6">
      <pre className="m-0 overflow-x-auto rounded-[10px] border border-line-strong bg-plate p-5 font-mono text-[0.78rem] leading-[1.55] text-plate-ink/85">
        {children}
      </pre>
      <figcaption className="mt-2 font-mono text-[0.75rem] text-ink-3">{caption}</figcaption>
    </figure>
  );
}

const SEV_TEXT: Record<string, string> = {
  Critical: "text-breach",
  High: "text-caution",
  Medium: "text-grade-c",
  Low: "text-held",
};

export default function FixKit() {
  // Bundled at build time (src/lib/contractSources.ts, generated from
  // contracts/ by scripts/sync-contracts.mjs) — the deployment has no
  // contracts tree to read from disk.
  const pqGuard = PQGUARD_SOL;
  const adapter = QORECHAIN_PQC_ADAPTER_SOL;

  return (
    <>
      <header className="border-b-2 border-line-strong pb-10">
        <h1 className="max-w-[18ch] font-display text-[2.9rem] font-medium leading-[1.04] tracking-[-0.015em] text-balance md:text-[4.25rem]">
          The patterns that close the holes
        </h1>
        <p className="mt-6 max-w-[62ch] text-[1.1875rem] leading-relaxed text-ink-2 text-pretty">
          Every finding in a QoreGauntlet report names the pattern below that closes it. The Fix Kit is a
          Solidity library in{" "}
          <a
            href="https://github.com/arinze116/qoregauntlet/tree/main/contracts/src/fixkit"
            target="_blank"
            rel="noreferrer"
            className="u-draw font-medium text-ink"
          >
            this repository
          </a>{" "}
          (<span className="font-mono text-[0.9em] text-ink">contracts/src/fixkit/</span>),
          tested by the Foundry suite, and it is what turns VulnerableVault into HardenedVault. The code
          plates below are the shipped sources, bundled into this page at build time.
        </p>
      </header>

      <article className="mt-12 max-w-[68ch]">
        <h2 className="font-display text-[1.75rem] font-medium">PQGuard — the authorisation pattern</h2>
        <p className="leading-relaxed text-ink-2">
          A guarded operation carries an ML-DSA-87 signature over a digest that binds the domain, chain ID,
          contract address, signer, operation class, payload, a per-(signer, operation) nonce and a deadline.
          The contract reads the signer&rsquo;s key live from the chain registry via{" "}
          <span className="font-mono text-[0.9em] text-ink">pqcKeyStatus</span> (0x…0A02) and verifies the
          signature via <span className="font-mono text-[0.9em] text-ink">pqcVerify</span> (0x…0A01). The key
          is never stored in the contract, so rotating it on-chain rotates it for every guarded contract at
          once.
        </p>
        <Plate caption="Fig. — contracts/src/fixkit/PQGuard.sol (head)">{excerpt(pqGuard)}</Plate>

        <h2 className="mt-12 font-display text-[1.75rem] font-medium">Fail closed — the adapter</h2>
        <p className="leading-relaxed text-ink-2">
          Where the precompiles are inactive they return empty data. The production adapter checks
          return-data length and the ML-DSA-87 sizes (2,592-byte public key,{" "}
          <strong className="font-semibold text-ink">4,627-byte signature</strong> — the chain-canonical
          size) and reverts on anything short. An inactive precompile stops the call; it never waves it
          through.
        </p>
        <div className="rounded-[10px] border border-caution bg-paper-raised p-6">
          <h3 className="m-0 text-[0.8rem] font-semibold uppercase tracking-[0.14em] text-caution">
            Finding — the 4,595-byte lesson
          </h3>
          <p className="mb-0 mt-3 leading-relaxed">
            The first version of this adapter enforced 4,595 bytes — the textbook FIPS 204 signature size —
            and reverted every genuine signature on qorechain-diana, because the chain&rsquo;s canonical
            ML-DSA-87 signature unit is the SDK&rsquo;s 4,627-byte encoding, and neither 4,595-byte slice of
            a real signature verifies. The shipped adapter takes the length from the SDK constant
            (4,627) and enforces exactly that. The full finding is recorded in the deployment notes in the
            repository.
          </p>
        </div>
        <Plate caption="Fig. — contracts/src/pqc/QoreChainPQCAdapter.sol (head)">{excerpt(adapter, 45)}</Plate>

        <h2 className="mt-12 font-display text-[1.75rem] font-medium">PQVault — the template</h2>
        <p className="leading-relaxed text-ink-2">
          <span className="font-mono text-[0.9em] text-ink">PQVault.sol</span> applies PQGuard to withdraw,
          owner rotation, guardian rotation and freeze/unfreeze, and adds a second line of defence: instant
          withdrawals are bounded by a daily budget, and anything above it waits out a timelock. Even a
          stolen post-quantum key is bounded by that budget until the timelock expires.
        </p>
      </article>

      <section className="mt-14">
        <SectionHead title="Per-attack remediation" note="the fix each finding names" />
        <div className="max-w-[68ch]">
          {ATTACKS.map((a) => (
            <article key={a.id} id={a.id} className="scroll-mt-24 border-b border-line py-7 first:pt-2">
              <p className="m-0 font-mono text-[0.72rem] font-medium uppercase tracking-[0.1em] text-ink-3">
                <span className="text-ink">{a.id}</span> ·{" "}
                <span className={SEV_TEXT[a.severity] ?? ""}>{a.severity}</span>
                {a.dianaOnly ? " · diana only" : ""}
              </p>
              <h3 className="mb-0 mt-2 font-display text-[1.45rem] font-medium leading-snug">
                {a.name} — {a.fixTitle}
              </h3>
              <p className="mt-2 leading-relaxed text-ink-2">{a.description}</p>
              <p className="mb-0 leading-relaxed">{a.fix}</p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
