import Link from "next/link";
import { ArrowRight, ArrowUpRight, BadgeCheck, Crosshair, Plus, Radio } from "lucide-react";
import { fetchRuns, fetchTargets, type Run } from "@/lib/api";
import { fmtDate, targetDisplayName, unitForEnv, weiToEth } from "@/lib/format";
import { ChainStatus } from "@/components/ChainStatus";
import { EnvTag, GradeMark, StatusMark } from "@/components/marks";
import { SectionHead } from "@/components/Section";

export const dynamic = "force-dynamic";

const referenceKinds = ["reference-vulnerable", "reference-hardened", "self-pqvault", "self-registry"];

const targetTypes: Record<string, string> = {
  "reference-vulnerable": "Vulnerable baseline",
  "reference-hardened": "Hardened reference",
  "self-pqvault": "Fix Kit vault",
  "self-registry": "Attestation registry",
  evm: "Registered contract",
};

export default async function Home() {
  const [targets, runs] = await Promise.all([fetchTargets(), fetchRuns()]);
  const targetById = new Map(targets.map((target) => [target.id, target]));
  const latestByTarget = new Map<string, Run>();
  for (const run of runs) {
    if (!run.gradeLetter || !["completed", "attested"].includes(run.status)) continue;
    const latest = latestByTarget.get(run.targetId);
    if (!latest || (latest.status !== "attested" && run.status === "attested")) latestByTarget.set(run.targetId, run);
  }
  const proof = referenceKinds.flatMap((kind) => {
    const run = runs.find((item) => item.environment === "DIANA_TESTNET" && item.status === "attested" && item.attestation && item.gradeLetter && targetById.get(item.targetId)?.kind === kind);
    return run ? [run] : [];
  });

  return (
    <>
      <section aria-labelledby="invariant" className="shell pb-6 sm:pb-10">
        <div className="hero-opening flex flex-col items-center px-1 pt-8 pb-6 text-center sm:pt-14 sm:pb-9 lg:pt-16 lg:pb-10">
          <div className="pill pill-hero"><Crosshair size={14} aria-hidden /> Q-Day attack simulator</div>
          <h1 id="invariant" className="hero-title mt-3 sm:mt-4">
            A stolen classical key must move <span className="whitespace-nowrap">0 funds</span> against a <span className="whitespace-nowrap">PQ-hardened</span> contract.
          </h1>
          <p className="mt-3 max-w-[66ch] text-[.9375rem] leading-relaxed text-ink-2 sm:mt-4 sm:text-base xl:max-w-none">
            Test whether a stolen key can drain a QoreChain dApp. Get an A–F grade, per-attack results, and a verdict you can verify on-chain.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5 sm:mt-6">
            {proof[0] && <Link href={`/runs/${proof[0].id}`} className="qg-button qg-button-primary">View campaign report <ArrowRight size={16} aria-hidden /></Link>}
            <Link href="/methodology" className="qg-button">How it works</Link>
          </div>
        </div>

        <section className="panel proof-panel" aria-labelledby="proof-title">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 sm:px-5 sm:py-4">
            <div>
              <h2 id="proof-title" className="text-lg font-semibold tracking-[-.03em] sm:text-xl">Measured results</h2>
              <p className="mt-0.5 hidden text-sm text-ink-3 sm:block">Recorded campaigns on QoreChain</p>
            </div>
            <EnvTag environment="DIANA_TESTNET" />
          </div>
          {proof.length ? (
            <>
              <table className="qg-table proof-table border-y border-line" aria-label="Attested Diana testnet comparison">
                <thead><tr><th scope="col">Target</th><th scope="col">Grade</th><th scope="col" className="text-right">Moved</th><th scope="col" className="text-right">At risk</th></tr></thead>
                <tbody>
                  {proof.map((entry) => (
                    <tr key={entry.id}>
                      <td><Link href={`/runs/${entry.id}`} className="u-draw inline-flex min-h-7 items-center gap-1.5 text-[.8125rem] font-medium sm:text-sm">
                        {targetDisplayName(targetById.get(entry.targetId)?.name ?? "Campaign report")}<ArrowUpRight size={13} className="hidden shrink-0 text-ink-3 sm:block" aria-hidden />
                      </Link></td>
                      <td>{entry.gradeLetter ? <GradeMark letter={entry.gradeLetter} /> : "—"}</td>
                      <td className={`tnum text-right text-xs font-medium whitespace-nowrap sm:text-sm ${BigInt(entry.valueMovedWei ?? "0") > 0n ? "text-breach" : "text-held"}`}>{weiToEth(entry.valueMovedWei, unitForEnv(entry.environment))}</td>
                      <td className="tnum text-right text-xs whitespace-nowrap text-ink-2 sm:text-sm">{weiToEth(entry.valueAtRiskWei, unitForEnv(entry.environment))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex items-center gap-2 px-3 py-3 text-xs font-medium text-ink-2 sm:px-5"><BadgeCheck size={16} className="text-held" aria-hidden /> Attested on-chain in the Verdict Registry</div>
            </>
          ) : <p className="panel-pad border-t border-line text-sm text-ink-2">No attested Diana results are available. Check API connectivity or try again later.</p>}
        </section>
      </section>

      <div className="shell">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line py-3">
          <span className="inline-flex items-center gap-2 text-sm font-semibold"><Radio size={16} className="text-ink-3" aria-hidden /> Chain status</span>
          <ChainStatus />
        </div>

        <section className="mt-8 md:mt-10">
          <SectionHead title="Registered targets" note={<Link href="/targets/new" className="qg-button"><Plus size={16} aria-hidden /> Register target</Link>} />
          {targets.length ? (
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Registered targets table">
              <table className="qg-table">
                <thead><tr><th scope="col">Contract</th><th scope="col" className="hidden sm:table-cell">Type</th><th scope="col">Latest grade</th><th scope="col" className="hidden sm:table-cell">Run environment</th><th scope="col" className="text-right">Target</th></tr></thead>
                <tbody>
                  {targets.map((target) => {
                    const entry = latestByTarget.get(target.id);
                    const name = targetDisplayName(target.name);
                    return (
                      <tr key={target.id}>
                        <td className="wrap-anywhere font-semibold"><Link href={`/targets/${target.id}`} className="u-draw">{name}</Link>
                          <span className="mt-1 block text-xs font-normal text-ink-3 sm:hidden">{targetTypes[target.kind]}</span>
                        </td>
                        <td className="hidden text-ink-2 sm:table-cell">{targetTypes[target.kind]}</td>
                        <td>{entry?.gradeLetter ? <Link href={`/runs/${entry.id}`} aria-label={`${name} report, grade ${entry.gradeLetter}`}><GradeMark letter={entry.gradeLetter} /></Link> : <span className="text-ink-3">—</span>}</td>
                        <td className="hidden sm:table-cell">{entry ? <EnvTag environment={entry.environment} /> : <span className="text-ink-3">No graded run</span>}</td>
                        <td className="text-right"><Link href={`/targets/${target.id}`} aria-label={`Open ${name}`} className="qg-icon-button"><ArrowRight size={17} aria-hidden /></Link></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <p className="panel panel-pad text-ink-2">No targets are available. Check API connectivity or <Link href="/targets/new" className="u-draw font-semibold text-ink">register a target</Link>.</p>}
        </section>

        <section className="mt-8 md:mt-10">
          <SectionHead title="Recent campaigns" />
          {runs.length ? (
            <ul className="panel overflow-hidden divide-y divide-line">
              {runs.slice(0, 8).map((run) => (
                <li key={run.id}>
                  <Link className="grid min-h-13 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-2 outline-offset-[-2px] hover:bg-inset sm:grid-cols-[minmax(0,1fr)_auto_minmax(9rem,auto)_auto]" href={`/runs/${run.id}`}>
                    <span className="wrap-anywhere text-sm font-semibold">{targetDisplayName(targetById.get(run.targetId)?.name ?? "Campaign report")}</span>
                    <StatusMark status={run.status} kind="run" />
                    <EnvTag environment={run.environment} />
                    <span className="tnum text-right text-xs text-ink-3">{fmtDate(run.finishedAt ?? run.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="panel panel-pad text-ink-2">No recent campaigns are available.</p>}
          <p className="mt-3 text-sm text-ink-3">Amounts are stated in each run&rsquo;s own unit: QOR on the diana testnet, ETH on local (anvil) runs — the environment tag on each row and report says which.</p>
        </section>
      </div>
    </>
  );
}
