import Link from "next/link";
import { FileCode2 } from "lucide-react";
import { ATTACKS } from "@/lib/catalogue";
import { SectionHead } from "@/components/Section";
import { CopyButton } from "@/components/CopyButton";
import { PQGUARD_SOL, PQVAULT_SOL, QORECHAIN_PQC_ADAPTER_SOL } from "@/lib/contractSources";

export const dynamic = "force-dynamic";

function CodePanel({ name, source }: { name: string; source: string }) {
  return (
    <figure className="panel my-5">
      <figcaption className="flex items-center justify-between gap-2 border-b border-line px-4 py-1 font-mono text-xs text-ink-2">
        <span className="flex min-w-0 items-center gap-2 break-all"><FileCode2 size={17} className="shrink-0 text-held" aria-hidden /> {name}</span>
        <CopyButton value={source} label={`Copy ${name} source`} />
      </figcaption>
      <pre tabIndex={0} aria-label={`${name} source code`} className="max-h-80 overflow-auto rounded-b-xl bg-inset p-4 font-mono text-xs leading-relaxed text-ink">
        <code>{source}</code>
      </pre>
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
  return (
    <div className="shell pt-8 md:pt-12">
      <header className="page-header">
        <p className="eyebrow mb-2 text-held">Defensive Solidity patterns</p>
        <h1 className="page-title">Fix Kit</h1>
        <p className="page-intro">
          HardenedVault uses these Solidity patterns to protect its operations. Report findings link to
          the relevant fix below. Browse the shipped sources here or in{" "}
          <a
            href="https://github.com/arinze116/qoregauntlet/tree/main/contracts/src/fixkit"
            target="_blank"
            rel="noreferrer"
            className="u-draw font-medium text-ink"
          >
            this repository
          </a>.
        </p>
      </header>

      <nav aria-label="Fix Kit sections" className="flex flex-wrap gap-x-5 border-y border-line text-sm font-semibold text-held">
        <a href="#pqguard" className="u-draw inline-flex min-h-11 items-center">PQGuard</a>
        <a href="#adapter" className="u-draw inline-flex min-h-11 items-center">Adapter</a>
        <a href="#pqvault" className="u-draw inline-flex min-h-11 items-center">PQVault</a>
        <a href="#remediation" className="u-draw inline-flex min-h-11 items-center">Remediation</a>
      </nav>
      <article className="mt-8 max-w-[58rem]">
        <h2 id="pqguard" className="mb-2 text-2xl font-semibold tracking-tight">PQGuard — require PQ authorisation</h2>
        <p className="leading-relaxed text-ink-2">
          A guarded operation carries an ML-DSA-87 signature over a digest that binds the domain, chain ID,
          contract address, signer, operation class, payload, a per-(signer, operation) nonce and a deadline.
          The contract reads the signer&rsquo;s key live from the chain registry via{" "}
          <code>pqcKeyStatus</code> (<code>0x…0A02</code>) and verifies the
          signature via <code>pqcVerify</code> (<code>0x…0A01</code>). The key
          is never stored in the contract, so rotating it on-chain rotates it for every guarded contract at
          once.
        </p>
        <CodePanel name="PQGuard.sol" source={PQGUARD_SOL} />

        <h2 id="adapter" className="mt-10 mb-2 text-2xl font-semibold tracking-tight">QoreChain adapter — fail closed</h2>
        <p className="leading-relaxed text-ink-2">
          Where the precompiles are inactive they return empty data. The production adapter checks
          return-data length and the ML-DSA-87 sizes (2,592-byte public key,{" "}
          <strong className="font-semibold text-ink">4,627-byte signature</strong> — the chain-canonical
          size) and reverts on anything short. An inactive precompile stops the call; it never waves it
          through.
        </p>
        <div className="panel panel-pad mt-4">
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
        <CodePanel name="QoreChainPQCAdapter.sol" source={QORECHAIN_PQC_ADAPTER_SOL} />

        <h2 id="pqvault" className="mt-10 mb-2 text-2xl font-semibold tracking-tight">PQVault — reference implementation</h2>
        <p className="leading-relaxed text-ink-2">
          <span className="font-mono text-[0.9em] text-ink">PQVault.sol</span> applies PQGuard to withdraw,
          owner rotation, guardian rotation and freeze/unfreeze, and adds a second line of defence: instant
          withdrawals are bounded by a daily budget, and anything above it waits out a timelock. Even a
          stolen post-quantum key is bounded by that budget until the timelock expires.
        </p>
        <CodePanel name="PQVault.sol" source={PQVAULT_SOL} />
        <Link href="/leaderboard" className="u-draw inline-flex min-h-11 items-center text-sm font-semibold text-held">Find the PQVault result on the leaderboard</Link>
      </article>

      <section id="remediation" className="mt-10">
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
    </div>
  );
}
