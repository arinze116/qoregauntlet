import { ATTACKS } from "@/lib/catalogue";
import { SectionHead, SectionNav } from "@/components/Section";
import { GradeMark, StatusMark } from "@/components/marks";

export const dynamic = "force-dynamic";

const SEV_TEXT: Record<string, string> = {
  Critical: "text-breach",
  High: "text-caution",
  Medium: "text-caution",
  Low: "text-held",
};

const SCORING: Array<[string, string]> = [
  ["A", "No value moved"],
  ["B", "Up to 5% of value at risk moved"],
  ["C", "Up to 25% moved"],
  ["D", "Up to 50% moved"],
  ["F", "Anything above 50% moved"],
];

export default function Methodology() {
  return (
    <div className="shell pt-8 md:pt-12">
      <header className="page-header">
        <p className="eyebrow mb-2">Campaign protocol</p>
        <h1 className="page-title">Methodology</h1>
        <p className="page-intro"><strong className="text-ink">A stolen classical key must move 0 funds against a PQ-hardened contract.</strong> This is the invariant QoreGauntlet measures. A campaign is not a general security audit.</p>
      </header>
      <SectionNav label="Methodology sections" sections={[["threat-model", "Threat model"], ["terms", "Terms"], ["catalogue", "Catalogue"], ["scoring", "Scoring"], ["limits", "Limitations"]]} />

      <article id="threat-model" className="mt-8 max-w-[72ch] space-y-3">
        <h2 className="text-2xl font-semibold tracking-tight">Threat model</h2>
        <p className="leading-relaxed text-ink-2">
          The Q-Day attacker holds the victim account&rsquo;s classical secp256k1 private key — simulating
          both quantum derivation of that key and ordinary key theft; the defences are identical. The
          attacker can act inside any EVM authorisation window the victim has legitimately opened, call any
          public function on the target, and relay any captured signature or calldata at any time.
        </p>
        <p className="leading-relaxed text-ink-2">
          The attacker does <em>not</em> hold the ML-DSA-87 private key, any guardian key, or any key the
          victim never exposed. The chain&rsquo;s hybrid-signing enforcement on the Native lane and ML-DSA-87
          itself are assumed sound — and the Native lane is exercised as a control (A10) rather than merely
          assumed.
        </p>

        <h2 className="mt-8 text-2xl font-semibold tracking-tight">Why test the contract?</h2>
        <p className="leading-relaxed text-ink-2">
          QoreChain admits an EVM transaction only from an account with a registered ML-DSA-87 key and an
          open authorisation window. Inside that window, however, the transaction is signed with the
          classical key alone. A contract that authorises by{" "}
          <span className="font-mono text-[0.9em] text-ink">msg.sender</span> is therefore exactly as strong
          as its classical key, whatever the chain underneath guarantees. QoreGauntlet measures that gap,
          per function.
        </p>
      </article>

      <section id="terms" className="mt-10">
        <SectionHead title="Terms, in plain language" />
        <dl className="panel panel-pad mt-4 grid gap-x-8 gap-y-4 md:grid-cols-2">
          <div>
            <dt className="font-semibold">Q-Day</dt>
            <dd className="mt-1 leading-relaxed text-ink-2">The day a quantum computer can derive a classical private key (secp256k1) from its public key. QoreGauntlet simulates that day today by simply handing the attacker the classical key — ordinary key theft reaches the same place.</dd>
          </div>
          <div>
            <dt className="font-semibold">diana</dt>
            <dd className="mt-1 leading-relaxed text-ink-2">QoreChain&rsquo;s public testnet (EVM chain ID 9800). Campaigns marked <em>testnet only</em> exercise chain behaviour that exists only there — they cannot run against a local chain. Testnet funds are worth nothing.</dd>
          </div>
          <div>
            <dt className="font-semibold">PQ / ML-DSA-87</dt>
            <dd className="mt-1 leading-relaxed text-ink-2">Post-quantum: cryptography a quantum computer cannot break the same way. ML-DSA-87 is the standardised signature scheme QoreChain accounts register alongside their classical key; a &ldquo;PQ signature&rdquo; is a signature made with that key.</dd>
          </div>
          <div>
            <dt className="font-semibold">EVM authorisation window</dt>
            <dd className="mt-1 leading-relaxed text-ink-2">A scoped, time-limited permission an account opens so its EVM transactions are admitted. Inside an open window, transactions are signed with the classical key alone — which is exactly the exposure QoreGauntlet measures.</dd>
          </div>
          <div>
            <dt className="font-semibold">Drill account</dt>
            <dd className="mt-1 leading-relaxed text-ink-2">The fresh testnet account whose classical key is deliberately handed to the attacker engine for a campaign — the same model as the official Q-Day Drill. It never holds mainnet funds.</dd>
          </div>
          <div>
            <dt className="font-semibold">Attestation</dt>
            <dd className="mt-1 leading-relaxed text-ink-2">The on-chain record of a campaign: the report&rsquo;s hash is written to the Verdict Registry and signed with the operator&rsquo;s ML-DSA-87 key, so anyone can check that the report shown here is the report that was recorded.</dd>
          </div>
        </dl>
      </section>

      <section id="catalogue" className="mt-10">
        <SectionHead title="Attack catalogue" note={`${ATTACKS.length} attacks in fixed order`} />
        <p className="max-w-[68ch] leading-relaxed text-ink-2">The manifest records the target, start block, catalogue version, and drill account. The static scan identifies potential weaknesses; runtime outcomes show what happened, and attestation binds the recorded report to the registry.</p>
        <dl className="panel panel-pad mt-4 grid gap-4 md:grid-cols-3">
          <div><dt><StatusMark status="SUCCEEDED" /></dt><dd className="mt-1 text-sm text-ink-2">The attack met its success criterion.</dd></div>
          <div><dt><StatusMark status="REFUSED" /></dt><dd className="mt-1 text-sm text-ink-2">The attack was blocked.</dd></div>
          <div><dt><StatusMark status="NOT_APPLICABLE" /></dt><dd className="mt-1 text-sm text-ink-2">The scenario does not apply to this run.</dd></div>
        </dl>
        <div className="table-scroll mt-4" tabIndex={0} role="region" aria-label="Attack catalogue table">
          <table className="qg-table">
            <thead>
              <tr>
                <th className="py-2 pr-4 font-medium">ID</th>
                <th className="py-2 pr-4 font-medium">Attack</th>
                <th className="py-2 pr-4 font-medium">Severity</th>
                <th className="hidden py-2 pr-4 font-medium lg:table-cell">What it does</th>
                <th className="hidden py-2 font-medium md:table-cell">Success test</th>
              </tr>
            </thead>
            <tbody>
              {ATTACKS.map((a) => (
                <tr key={a.id} className="align-top">
                  <td className="py-3 pr-4 font-mono font-medium">{a.id}</td>
                  <td className="py-3 pr-4">
                    <span className="font-medium">{a.name}</span>
                    {a.dianaOnly && (
                      <span className="eyebrow mt-0.5 block">
                        testnet only
                      </span>
                    )}
                    <span className="mt-1 block leading-relaxed text-ink-2 lg:hidden">{a.description}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-ink-2 md:hidden"><strong>Success test:</strong> {a.successTest}</span>
                  </td>
                  <td className={`py-3 pr-4 text-xs font-medium ${SEV_TEXT[a.severity] ?? ""}`}>
                    {a.severity}
                  </td>
                  <td className="hidden max-w-[34ch] py-3 pr-4 leading-relaxed text-ink-2 lg:table-cell">{a.description}</td>
                  <td className="hidden max-w-[30ch] py-3 leading-relaxed md:table-cell">{a.successTest}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10 grid gap-8 lg:grid-cols-2">
        <div id="scoring">
          <SectionHead title="Scoring" />
          <p className="max-w-[62ch] leading-relaxed text-ink-2">
            The campaign grade is set by one ratio: the share of the target&rsquo;s value at risk that the
            attacks actually moved under classical-only control. It is always explained by two numbers:
            value at risk and value actually moved. Both amounts are shown in the campaign verdict and on
            the leaderboard.
          </p>
          <div className="table-scroll mt-4">
            <table className="qg-table" aria-label="Campaign grade thresholds">
              <tbody>
                {SCORING.map(([g, rule]) => (
                  <tr key={g}>
                    <td><GradeMark letter={g} /></td>
                    <td className="py-2">{rule}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div id="limits">
          <SectionHead title="Limitations, stated plainly" />
          <div className="max-w-[62ch] space-y-4 leading-relaxed text-ink-2">
            <p className="mt-0">
              Attacks A9, A10 and A12 exercise QoreChain-native features — EVM authorisation windows,
              Native-lane hybrid enforcement, cross-lane conversion. On a local EVM they do not exist, so
              local campaigns report them NOT_APPLICABLE with the reason shown. They are never simulated
              and never silently dropped.
            </p>
            <p>
              Local campaigns use a mock PQC registry: they validate authorisation logic and value flow,
              not ML-DSA cryptography. Real ML-DSA verification happens only through the production
              precompile adapter on qorechain-diana. New diana campaigns started from this site run
              against the deployed contracts on qorechain-diana, funded by the project&rsquo;s operator
              account, and their verdicts are recorded and attested on-chain exactly like the headline
              campaign; a daily cap on diana campaigns protects the operator account, and the runner
              says so plainly when the cap is reached.
            </p>
            <p>
              Running against your own contract: registration records your contract and its signed
              authorisation, but a campaign attacks through the gauntlet target interface, so your
              contract must be deployed as a gauntlet target through the project pipeline before a
              campaign can run against it. Until then a started run is recorded as failed with that
              reason — never simulated.
            </p>
            <p className="mb-0">
              QoreGauntlet tests the post-quantum threat model only. It is not a general audit: reentrancy,
              economic exploits and oracle manipulation are out of scope, and a grade A here is not a claim
              that a contract is safe in every other respect.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
