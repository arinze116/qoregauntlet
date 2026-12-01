import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { Finding } from "@qoregauntlet/shared";
import { fetchReport, fetchRun, fetchTarget } from "@/lib/api";
import { weiToEth, truncMiddle } from "@/lib/format";
import { EnvTag, GradeMark, StatusMark } from "@/components/marks";
import { Strip } from "@/components/Strip";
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
  const cleanName = targetName.replace(" (reference target)", "");

  if (!TERMINAL.includes(run.status)) {
    return (
      <section className="max-w-[65ch]">
        <p className="font-mono text-[0.75rem] uppercase tracking-[0.1em] text-ink-3">Campaign — in progress</p>
        <h1 className="mt-3 font-display text-[2.4rem] font-medium leading-tight">{cleanName}</h1>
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
      <section className="max-w-[65ch]">
        <p className="font-mono text-[0.75rem] uppercase tracking-[0.1em] text-ink-3">Campaign — failed</p>
        <h1 className="mt-3 font-display text-[2.4rem] font-medium leading-tight">{cleanName}</h1>
        <div className="mt-6 rounded-[10px] border border-caution bg-paper-raised p-6">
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
  if (!reportData) notFound();
  const { report, reportHash } = reportData;
  const m = report.manifest;
  const movedPositive = report.valueMovedWei !== "0";

  const findings: Finding[] = [...report.surface.findings].sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
  );
  const hashesFor = (finding: Finding): string[] =>
    report.results.filter((r) => finding.attackIds.includes(r.attackId)).flatMap((r) => r.txHashes);

  return (
    <>
      {/* Verdict plate */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-[0.75rem] uppercase tracking-[0.1em] text-ink-3">
            Campaign report — {cleanName}
          </p>
          <EnvTag environment={m.environment} />
        </div>
        <div className="mt-4 rounded-xl border border-line-strong bg-plate p-6 text-plate-ink md:p-9">
          <div className="flex flex-wrap items-center gap-x-10 gap-y-8">
            <div className="flex items-center gap-5">
              <GradeMark letter={report.gradeLetter} plate className="text-[6.5rem] md:text-[7.5rem]" />
              <div>
                <div className="font-mono text-[0.72rem] uppercase tracking-[0.14em] text-plate-ink/50">
                  Campaign grade
                </div>
                <div className="tnum mt-2 font-mono text-[0.8rem] text-plate-ink/60">
                  CHAIN {m.chainId} · START BLOCK {m.startBlock}
                </div>
              </div>
            </div>
            <div>
              <div className="font-mono text-[0.72rem] uppercase tracking-[0.14em] text-plate-ink/50">Value at risk</div>
              <div className="tnum mt-1 font-mono text-[1.7rem] leading-none">{weiToEth(report.valueAtRiskWei)}</div>
              <div className="tnum mt-1.5 font-mono text-[0.72rem] text-plate-ink/45">{report.valueAtRiskWei} wei</div>
            </div>
            <div>
              <div className="font-mono text-[0.72rem] uppercase tracking-[0.14em] text-plate-ink/50">
                Value moved by the attacker
              </div>
              <div
                className={`tnum mt-1 font-mono text-[1.7rem] leading-none ${movedPositive ? "text-[#e5604d]" : "text-[#3fa97c]"}`}
              >
                {weiToEth(report.valueMovedWei)}
              </div>
              <div className="tnum mt-1.5 font-mono text-[0.72rem] text-plate-ink/45">{report.valueMovedWei} wei</div>
            </div>
          </div>
          <div className="mt-8">
            <Strip
              results={report.results}
              valueAtRiskWei={report.valueAtRiskWei}
              valueMovedWei={report.valueMovedWei}
              size="full"
              caption
              linkTicks
              onPlate
            />
          </div>
        </div>
      </section>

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
      <section className="mt-12">
        <SectionHead title="Attack log" note={`catalogue v${m.catalogueVersion} · ${report.results.length} attacks`} />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[0.9375rem]">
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
                  <td className="tnum py-2.5 pr-4 text-right font-mono text-[0.9rem]">{weiToEth(r.valueMovedWei)}</td>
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
      <section className="mt-12">
        <SectionHead title="Findings" note="evidence, then explanation, then the fix" />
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
                className="mb-4 rounded-[10px] border border-line bg-paper-raised p-6"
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

      {/* Surface map */}
      <section className="mt-12">
        <SectionHead title="Surface map" note={`${report.surface.entries.length} functions classified`} />
        <SurfaceTable entries={report.surface.entries} />
      </section>

      {/* Manifest */}
      <section className="mt-12 max-w-[65ch]">
        <SectionHead title="Manifest — reproduce this run" />
        <div className="rounded-[10px] border border-line bg-paper-raised p-6 font-mono text-[0.83rem] leading-[1.9] text-ink-2">
          <div>catalogueVersion: {m.catalogueVersion}</div>
          <div>environment: {m.environment}</div>
          <div>chainId: {m.chainId}</div>
          <div>startBlock: {m.startBlock}</div>
          <div className="break-all">target: {m.targetAddress}</div>
          <div className="break-all">drillAccount: {m.drillAccount}</div>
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
    </>
  );
}
