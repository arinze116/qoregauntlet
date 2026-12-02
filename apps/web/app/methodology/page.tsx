import { ATTACKS } from "@/lib/catalogue";
import { SectionHead } from "@/components/Section";
import { GradeMark, StatusMark } from "@/components/marks";

export const dynamic = "force-dynamic";

const SEV_TEXT: Record<string, string> = {
  Critical: "text-breach",
  High: "text-caution",
  Medium: "text-grade-c",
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
        <p className="eyebrow mb-2 text-held">Campaign protocol</p>
        <h1 className="page-title">Methodology</h1>
        <p className="page-intro"><strong className="text-ink">A stolen classical key must move 0 funds against a PQ-hardened contract.</strong> This is the invariant QoreGauntlet measures. A campaign is not a general security audit.</p>
      </header>
      <nav aria-label="Methodology sections" className="flex flex-wrap gap-x-5 border-y border-line text-sm font-semibold text-held">
        <a href="#threat-model" className="u-draw inline-flex min-h-11 items-center">Threat model</a>
        <a href="#catalogue" className="u-draw inline-flex min-h-11 items-center">Catalogue</a>
        <a href="#scoring" className="u-draw inline-flex min-h-11 items-center">Scoring</a>
        <a href="#limits" className="u-draw inline-flex min-h-11 items-center">Limitations</a>
      </nav>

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
              <tr className="border-b border-line-strong text-left font-mono text-[0.72rem] uppercase tracking-[0.1em] text-ink-3">
                <th className="py-2 pr-4 font-medium">ID</th>
                <th className="py-2 pr-4 font-medium">Attack</th>
                <th className="py-2 pr-4 font-medium">Severity</th>
                <th className="hidden py-2 pr-4 font-medium lg:table-cell">What it does</th>
                <th className="hidden py-2 font-medium md:table-cell">Success test</th>
              </tr>
            </thead>
            <tbody>
              {ATTACKS.map((a) => (
                <tr key={a.id} className="border-b border-line align-top transition-colors duration-150 hover:bg-paper-raised">
                  <td className="py-3 pr-4 font-mono font-medium">{a.id}</td>
                  <td className="py-3 pr-4">
                    <span className="font-medium">{a.name}</span>
                    {a.dianaOnly && (
                      <span className="mt-0.5 block font-mono text-[0.72rem] uppercase tracking-[0.08em] text-ink-3">
                        diana only
                      </span>
                    )}
                    <span className="mt-1 block leading-relaxed text-ink-2 lg:hidden">{a.description}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-ink-2 md:hidden"><strong>Success test:</strong> {a.successTest}</span>
                  </td>
                  <td className={`py-3 pr-4 font-mono text-[0.8rem] font-medium uppercase tracking-[0.06em] ${SEV_TEXT[a.severity] ?? ""}`}>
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
            The campaign grade is a value-weighted aggregate of the per-function results, and it is always
            explained by two numbers: value at risk and value actually moved under classical-only control.
            Both amounts are shown in the campaign verdict and on the leaderboard.
          </p>
          <table className="qg-table panel mt-4" aria-label="Campaign grade thresholds">
            <tbody>
              {SCORING.map(([g, rule]) => (
                <tr key={g} className="border-b border-line">
                  <td><GradeMark letter={g} /></td>
                  <td className="py-2">{rule}</td>
                </tr>
              ))}
            </tbody>
          </table>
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
              precompile adapter on qorechain-diana. The diana campaign this site headlines was executed
              by the project&rsquo;s operator account and is attested on-chain; starting a <em>new</em>{" "}
              live diana campaign from this hosted site would require a funded testnet account available
              to the runner, which the hosted deployment does not have — new campaigns here run locally.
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
