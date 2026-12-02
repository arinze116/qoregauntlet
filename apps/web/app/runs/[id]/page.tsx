import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { Finding } from "@qoregauntlet/shared";
import { fetchReport, fetchRun, fetchTarget } from "@/lib/api";
import { weiToEth, truncMiddle, unitForEnv, targetDisplayName } from "@/lib/format";
import { EnvTag, StatusMark } from "@/components/marks";
import { Attestation } from "@/components/Attestation";
import { ResultMetrics } from "@/components/ResultMetrics";
import { SectionHead } from "@/components/Section";
import { SurfaceTable } from "@/components/SurfaceTable";
import { CopyButton } from "@/components/CopyButton";
import { PollRefresh } from "@/components/PollRefresh";
import { attackById, SEVERITY_ORDER } from "@/lib/catalogue";

export const dynamic = "force-dynamic";

const TERMINAL = ["completed", "attested", "failed"];

const SEV_CLASS: Record<string, string> = {
  Critical: "bg-breach text-breach",
  High: "bg-caution text-caution",
  Medium: "bg-grade-c text-grade-c",
  Low: "bg-held text-held",
};

export default async function RunPage({ params }: { params: { id: string } }) {
  const runData = await fetchRun(params.id);
  if (!runData) notFound();
  const { run } = runData;
  const targetData = await fetchTarget(run.targetId);
  const targetName = targetData?.target.name ?? run.targetId;
  const cleanName = targetDisplayName(targetName);

  if (!TERMINAL.includes(run.status)) {
    return (
      <section className="shell pt-8 md:pt-12">
        <p className="font-mono text-[0.75rem] uppercase tracking-[0.1em] text-ink-3">Campaign — in progress</p>
        <h1 className="page-title mt-3">{cleanName}</h1>
        <div className="mt-3"><EnvTag environment={run.environment} /></div>
        <div className="mt-6">
          <PollRefresh active />
        </div>
        <p className="mt-4 flex items-center gap-3 leading-relaxed text-ink-2">
          Status: <StatusMark status={run.status} kind="run" /> — the attack log appears here as results land.
        </p>
        <p className="mt-8">
          <Link href={`/targets/${run.targetId}`} className="u-draw inline-flex items-center gap-2 font-medium text-ink">
            <ArrowLeft size={16} strokeWidth={1.75} aria-hidden /> Back to the target
          </Link>
        </p>
      </section>
    );
  }

  if (run.status === "failed") {
    return (
      <section className="shell pt-8 md:pt-12">
        <p className="font-mono text-[0.75rem] uppercase tracking-[0.1em] text-ink-3">Campaign — failed</p>
        <h1 className="page-title mt-3">{cleanName}</h1>
        <div className="mt-3"><EnvTag environment={run.environment} /></div>
        <div className="panel panel-pad mt-6 max-w-[65ch]">
          <h2 className="mt-0 text-[0.8rem] font-semibold uppercase tracking-[0.14em] text-caution">
            Why this campaign did not run
          </h2>
          <p className="mb-0 mt-3 leading-relaxed">{run.error ?? "The campaign failed without a recorded reason."}</p>
        </div>
        <p className="mt-4 leading-relaxed text-ink-2">
          A blocked campaign is recorded as a failure with its reason — never as a simulated result.
        </p>
        <p className="mt-8">
          <Link href={`/targets/${run.targetId}`} className="u-draw inline-flex items-center gap-2 font-medium text-ink">
            <ArrowLeft size={16} strokeWidth={1.75} aria-hidden /> Back to the target
          </Link>
        </p>
      </section>
    );
  }

  const reportData = await fetchReport(run.id);
  if (!reportData) {
    return <section className="shell pt-8 md:pt-12"><h1 className="page-title">Report unavailable</h1><p className="page-intro">The campaign is recorded, but its report could not be loaded. Try again or return to <Link href={`/targets/${run.targetId}`} className="u-draw font-semibold text-held">{cleanName}</Link>.</p></section>;
  }
  const { report, reportHash } = reportData;
  const m = report.manifest;
  const unit = unitForEnv(m.environment);
  const attestation = run.attestation ?? reportData.run.attestation;

  const findings: Finding[] = [...report.surface.findings].sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
  );

  // A superseded scan can classify a function UNGUARDED while this
  // run's own attacks on it were REFUSED — the visible contradiction a
  // reader hits when the same functions are PQ GATED in the corrected
  // scan. Where that pattern is present in the data, name its cause at
  // the surface map itself: the scan behind this report read an
  // incomplete source set, and a later scan of the same target over the
  // full source set classifies the same functions PQ GATED.
  const contradicted = report.surface.entries.filter(
    (e) =>
      e.classification === "UNGUARDED" &&
      report.results.some((r) => r.status === "REFUSED" && r.targetFunction.startsWith(`${e.name}(`)),
  );
  let surfaceNote: string | undefined;
  if (contradicted.length > 0 && targetData) {
    const later = targetData.runs
      .filter(
        (r) =>
          r.id !== run.id &&
          r.environment === run.environment &&
          (r.status === "completed" || r.status === "attested") &&
          r.createdAt > run.createdAt,
      )
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
    const laterReport = later ? await fetchReport(later.id) : null;
    const correctedNames = laterReport
      ? contradicted
          .filter((e) =>
            laterReport.report.surface.entries.some((x) => x.name === e.name && x.classification === "PQ_GATED"),
          )
          .map((e) => e.name)
      : [];
    if (later && correctedNames.length > 0) {
      surfaceNote =
        `This map is the historical record of a superseded scan. That scan read an incomplete source ` +
        `set — the target's own file alone, without the inherited PQVault / PQGuard sources where ` +
        `these functions actually live — so ${correctedNames.join(", ")} were classified UNGUARDED. ` +
        `The attack log above shows the attacks on them REFUSED, and the corrected scan (local run ` +
        `${later.id.slice(0, 8)}) classifies the same functions PQ GATED. The classifications below ` +
        `are kept unedited; the runtime outcomes are the deciding record.`;
    }
  }
  const hashesFor = (finding: Finding): string[] =>
    report.results.filter((r) => finding.attackIds.includes(r.attackId)).flatMap((r) => r.txHashes);

  return (
    <div className="shell pt-6 md:pt-8">
      <Link href={`/targets/${run.targetId}`} className="u-draw mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-ink-2"><ArrowLeft size={16} aria-hidden /> Back to target</Link>
      <header className="page-header">
        <p className="eyebrow mb-2 text-held">Campaign report</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2"><h1 className="page-title">{cleanName}</h1><StatusMark status={run.status} kind="run" /></div>
        <p className="page-intro font-mono text-xs">Campaign <span className="break-all">{run.id}</span></p>
      </header>
      <ResultMetrics environment={m.environment} grade={report.gradeLetter} moved={report.valueMovedWei} risk={report.valueAtRiskWei} />
      <Attestation attestation={attestation} reportHash={reportHash} environment={m.environment} />
      <nav aria-label="Report sections" className="mt-4 flex flex-wrap gap-x-5 text-sm font-semibold text-held">
        <a href="#outcomes" className="u-draw inline-flex min-h-11 items-center">Attack outcomes</a>
        <a href="#findings" className="u-draw inline-flex min-h-11 items-center">Findings</a>
        <a href="#surface" className="u-draw inline-flex min-h-11 items-center">Contract surface</a>
        <a href="#manifest" className="u-draw inline-flex min-h-11 items-center">Run manifest</a>
      </nav>

      {/* Controls */}
      <section className="mt-12 max-w-[65ch]">
        <SectionHead title="Controls — what was proven to work legitimately" />
        {report.controls.length === 0 ? (
          <p className="leading-relaxed text-ink-2">No controls were recorded for this campaign.</p>
        ) : (
          <ul className="m-0 list-none p-0">
            {report.controls.map((c) => (
              <li key={c.name} className="border-b border-line py-3.5">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <StatusMark status={c.status} kind="control" />
                  <strong className="font-medium">{c.name}.</strong>
                </div>
                <p className="mb-0 mt-1.5 leading-relaxed text-ink-2">{c.evidence}</p>
                {c.txHash && (
                  <p className="mb-0 mt-1.5 flex items-center gap-1 font-mono text-[0.8rem] text-ink-3">
                    tx {truncMiddle(c.txHash)}
                    <CopyButton value={c.txHash} label={`Copy control transaction hash ${c.txHash}`} />
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Attack log */}
      <section id="outcomes" className="mt-8 md:mt-10">
        <SectionHead title="Attack outcomes" note={<span className="flex flex-wrap items-center gap-2"><EnvTag environment={m.environment} /> Catalogue v{m.catalogueVersion} · {report.results.length} attacks</span>} />
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Attack outcomes table">
          <table className="qg-table">
            <thead>
              <tr className="border-b border-line-strong text-left font-mono text-[0.72rem] uppercase tracking-[0.1em] text-ink-3">
                <th className="py-2 pr-4 font-medium">ID</th>
                <th className="py-2 pr-4 font-medium">Attack</th>
                <th className="hidden py-2 pr-4 font-medium md:table-cell">Target function</th>
                <th className="py-2 pr-4 font-medium">Outcome</th>
                <th className="py-2 pr-4 text-right font-medium">Value moved</th>
                <th className="hidden py-2 font-medium lg:table-cell">Transaction</th>
              </tr>
            </thead>
            <tbody>
              {report.results.map((r) => (
                <tr
                  key={r.attackId}
                  id={`attack-${r.attackId}`}
                  className="scroll-mt-24 border-b border-line transition-colors duration-150 hover:bg-paper-raised"
                >
                  <td className="py-2.5 pr-4 font-mono font-medium">{r.attackId}</td>
                  <td className="py-2.5 pr-4">{attackById(r.attackId).name}</td>
                  <td className="hidden py-2.5 pr-4 font-mono text-[0.83rem] text-ink-2 md:table-cell">
                    {r.targetFunction}
                  </td>
                  <td className="py-2.5 pr-4">
                    <StatusMark status={r.status} />
                  </td>
                  <td className="tnum text-right font-mono text-xs whitespace-nowrap">{weiToEth(r.valueMovedWei, unit)}</td>
                  <td className="hidden py-2.5 lg:table-cell">
                    {r.txHashes.length ? (
                      <span className="flex items-center gap-1 font-mono text-[0.8rem] text-ink-3">
                        {truncMiddle(r.txHashes[0])}
                        <CopyButton value={r.txHashes[0]} label={`Copy transaction hash for ${r.attackId}`} />
                      </span>
                    ) : (
                      <span className="text-ink-3">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {report.results
          .filter((r) => r.status === "NOT_APPLICABLE")
          .map((r) => (
            <p key={r.attackId} className="mt-3 max-w-[72ch] text-[0.875rem] leading-relaxed text-ink-2">
              <span className="font-mono font-medium text-ink">{r.attackId}</span> — {r.evidence}
            </p>
          ))}
      </section>

      {/* Findings */}
      <section id="findings" className="mt-8 md:mt-10">
        <SectionHead title="Findings" note={`${findings.length} from the static scan`} />
        <p className="mb-4 max-w-[72ch] leading-relaxed text-ink-2">
          <strong className="text-ink">Scan basis:</strong> the static classification of <span className="font-medium text-ink">{cleanName}</span> at{" "}
          <code className="break-all text-[0.85em]">{m.targetAddress}</code> (chain {m.chainId}), read
          before the campaign ran. A finding says what the surface <em>looks like</em>; the grade is
          decided by what the attacks actually did. Where the two disagree, the runtime outcome printed
          with each finding — status and the recorded refusal evidence — is the deciding record.
        </p>
        {findings.length === 0 ? (
          <p className="leading-relaxed">The scanner raised no findings against this target.</p>
        ) : (
          findings.map((f, i) => {
            const hashes = hashesFor(f);
            const primary = f.attackIds[0];
            const sev = SEV_CLASS[f.severity] ?? "bg-ink-3 text-ink-3";
            const [sevBg, sevText] = sev.split(" ");
            return (
              <article
                key={`${f.rule}-${f.functionName ?? ""}-${i}`}
                className="panel panel-pad mb-4 wrap-anywhere"
              >
                <div className="flex items-start gap-4">
                  <span aria-hidden className={`mt-1.5 h-3 w-3 shrink-0 ${sevBg}`} />
                  <div className="min-w-0">
                    <p className={`m-0 font-mono text-[0.72rem] font-medium uppercase tracking-[0.1em] ${sevText}`}>
                      {f.severity} · rule {f.rule}
                      {f.functionName ? ` · ${f.functionName}` : ""}
                      {f.attackIds.length ? ` · ${f.attackIds.join(", ")}` : ""}
                    </p>
                    <h3 className="mb-0 mt-2 font-display text-[1.45rem] font-medium leading-snug">{f.title}</h3>
                  </div>
                </div>
                <div className="mt-5 md:pl-7">
                  <h4 className="mb-1.5 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-ink-3">
                    Evidence
                  </h4>
                  {hashes.length > 0 ? (
                    hashes.map((h) => (
                      <div key={h} className="flex items-center gap-1 break-all font-mono text-[0.8rem] text-ink-2">
                        tx {h}
                        <CopyButton value={h} label={`Copy evidence transaction hash ${h}`} />
                      </div>
                    ))
                  ) : (
                    <p className="m-0 leading-relaxed text-ink-2">
                      Scanner evidence: rule {f.rule} fired on the target&rsquo;s surface
                      {f.functionName ? ` at ${f.functionName}` : ""}. No value-moving transaction is attached
                      to this finding.
                    </p>
                  )}
                  <h4 className="mb-1.5 mt-5 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-ink-3">
                    Explanation
                  </h4>
                  <p className="m-0 max-w-[68ch] leading-relaxed">{f.detail}</p>
                  {f.attackIds.length > 0 && (
                    <>
                      <h4 className="mb-1.5 mt-5 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-ink-3">
                        Runtime outcome — what the campaign actually did
                      </h4>
                      <ul className="m-0 list-none p-0">
                        {f.attackIds.map((aid) => {
                          const r = report.results.find((x) => x.attackId === aid);
                          if (!r) return null;
                          return (
                            <li key={aid} className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                              <span className="font-mono font-medium">{aid}</span>
                              <StatusMark status={r.status} />
                              <span className="w-full leading-relaxed text-ink-2">{r.evidence}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </>
                  )}
                  {primary && (
                    <>
                      <h4 className="mb-1.5 mt-5 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-ink-3">
                        Fix
                      </h4>
                      <p className="m-0 leading-relaxed">
                        {attackById(primary).fixTitle}.{" "}
                        <Link href={`/fix-kit#${primary}`} className="u-draw font-medium text-ink">
                          Open the {primary} remediation in the Fix Kit
                        </Link>
                      </p>
                    </>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>

      <section id="surface" className="mt-8 md:mt-10">
        <SectionHead title="Contract surface" note={`${report.surface.entries.length} functions classified`} />
        <SurfaceTable entries={report.surface.entries} results={report.results} note={surfaceNote} />
      </section>

      <section id="manifest" className="mt-8 max-w-[65ch] md:mt-10">
        <SectionHead title="Run manifest" />
        <div className="panel panel-pad font-mono text-xs leading-[1.9] text-ink-2">
          <div>catalogueVersion: {m.catalogueVersion}</div>
          <div>environment: {m.environment}</div>
          <div>chainId: {m.chainId}</div>
          <div>startBlock: {m.startBlock}</div>
          <div className="flex items-center gap-1 break-all">target: {m.targetAddress}<CopyButton value={m.targetAddress} label="Copy target address" /></div>
          <div className="flex items-center gap-1 break-all">drillAccount: {m.drillAccount}<CopyButton value={m.drillAccount} label="Copy drill account address" /></div>
          <div>bountyWei: {m.bountyWei}</div>
          <div className="flex items-start gap-1">
            <span className="break-all">reportHash (sha256, canonical JSON): {reportHash}</span>
            <CopyButton value={reportHash} label="Copy the report hash" />
          </div>
        </div>
        <p className="mt-8">
          <Link href={`/targets/${run.targetId}`} className="u-draw inline-flex items-center gap-2 font-medium text-ink">
            <ArrowLeft size={16} strokeWidth={1.75} aria-hidden /> Back to the target
          </Link>
        </p>
      </section>

    </div>
  );
}
