import { ATTACKS } from "@/lib/catalogue";

export const dynamic = "force-dynamic";

export default function Methodology() {
  return (
    <section className="prose-col">
      <p className="kicker">Methodology</p>
      <h1>Threat model, catalogue, scoring</h1>

      <h2>The threat model</h2>
      <p>
        The Q-Day attacker holds the victim account&rsquo;s classical secp256k1 private key — simulating
        both quantum derivation of that key and ordinary key theft; the defences are identical. The
        attacker can act inside any EVM authorisation window the victim has legitimately opened, call any
        public function on the target, and relay any captured signature or calldata at any time.
      </p>
      <p>
        The attacker does <em>not</em> hold the ML-DSA-87 private key, any guardian key, or any key the
        victim never exposed. The chain&rsquo;s hybrid-signing enforcement on the Native lane and ML-DSA-87
        itself are assumed sound — and the Native lane is exercised as a control (A10) rather than merely
        assumed.
      </p>

      <h2>Why the application layer</h2>
      <p>
        QoreChain admits an EVM transaction only from an account with a registered ML-DSA-87 key and an
        open authorisation window. Inside that window, however, the transaction is signed with the
        classical key alone. A contract that authorises by <span className="mono">msg.sender</span> is
        therefore exactly as strong as its classical key, whatever the chain underneath guarantees.
        QoreGauntlet measures that gap, per function.
      </p>

      <h2>The catalogue</h2>
      <p>
        Twelve attacks, executed in a fixed order, each with a stated success test. A run is reproducible
        from its manifest: target, start block, catalogue version, drill account.
      </p>
      {ATTACKS.map((a) => (
        <article key={a.id} style={{ margin: "1.4rem 0" }}>
          <p className="kicker" style={{ margin: 0 }}>
            {a.id} · {a.severity}
            {a.dianaOnly ? " · diana only" : ""}
          </p>
          <h3 style={{ marginTop: "0.3rem" }}>{a.name}</h3>
          <p className="dim" style={{ margin: "0.2rem 0" }}>
            {a.description}
          </p>
          <p className="small" style={{ margin: 0 }}>
            <span className="mono dim">SUCCESS TEST —</span> {a.successTest}
          </p>
        </article>
      ))}

      <h2>Scoring</h2>
      <p>
        The campaign grade is a value-weighted aggregate of the per-function results, and it is always
        published next to the two numbers it summarises: value at risk and value actually moved by the
        attacker under classical-only control. No value moved is grade A. Up to 5% moved is B, 25% is C,
        50% is D, and anything above is F. A grade without its two numbers is not published anywhere in
        this product.
      </p>

      <h2>Limitations, stated plainly</h2>
      <p>
        Attacks A9, A10 and A12 exercise QoreChain-native features — EVM authorisation windows, Native-lane
        hybrid enforcement, cross-lane conversion. On a local EVM they do not exist, so local campaigns
        report them NOT_APPLICABLE with the reason shown. They are never simulated and never silently
        dropped.
      </p>
      <p>
        Local campaigns use a mock PQC registry: they validate authorisation logic and value flow, not
        ML-DSA cryptography. Real ML-DSA verification happens only through the production precompile
        adapter on qorechain-diana, and live diana campaigns require a funded testnet account, which this
        deployment does not yet have.
      </p>
      <p>
        QoreGauntlet tests the post-quantum threat model only. It is not a general audit: reentrancy,
        economic exploits and oracle manipulation are out of scope, and a grade A here is not a claim that
        a contract is safe in every other respect.
      </p>
    </section>
  );
}
