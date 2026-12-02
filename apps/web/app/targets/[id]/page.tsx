import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { fetchCapabilities, fetchReport, fetchTarget } from "@/lib/api";
import { weiToEth, fmtDate, unitForEnv } from "@/lib/format";
import { GradeMark, StatusMark, gradeClass } from "@/components/marks";
import { Strip } from "@/components/Strip";
import { SectionHead } from "@/components/Section";
import { SurfaceTable } from "@/components/SurfaceTable";
import { CopyButton } from "@/components/CopyButton";
import { RunCampaignButton } from "@/components/RunCampaignButton";

export const dynamic = "force-dynamic";

const KIND_LABEL: Record<string, string> = {
  "reference-vulnerable": "Reference target — five planted classical-only holes",
  "reference-hardened": "Reference target — Fix Kit applied",
  "self-registry": "QoreGauntlet's own contract — self-attack target",
  "self-pqvault": "QoreGauntlet's own contract — Fix Kit vault",
  evm: "Registered contract on qorechain-diana",
};

export default async function TargetPage({ params }: { params: { id: string } }) {
  const data = await fetchTarget(params.id);
  if (!data) notFound();
  const { target, runs } = data;
  // Asked before the action is offered: a read-only API (the hosted
  // deployment) cannot persist a new run, so its button explains that
  // instead of starting one that would vanish.
  const capabilities = await fetchCapabilities();
  const campaignsReadOnly = capabilities?.campaigns === "read-only";
  // Headline run: the attested diana campaign when one exists (an
  // on-chain verdict outranks a later local rehearsal); the full
  // history, local runs included, is listed below.
  const latest = runs.find((r) => r.status === "attested") ?? runs.find((r) => r.status === "completed");
  const latestReport = latest ? await fetchReport(latest.id) : null;
  const surface = latestReport?.report.surface;
  const cleanName = target.name.replace(" (reference target)", "");

  const graded = runs.filter((r) => r.gradeLetter);
  const gradeHistory = graded.map((r) => r.gradeLetter as string);
  const beforeAfter = gradeHistory.length >= 2;

  return (
    <>
      <section>
        <p className="font-mono text-[0.75rem] uppercase tracking-[0.1em] text-ink-3">
          Target · {KIND_LABEL[target.kind] ?? target.kind}
        </p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-6 border-b-2 border-line-strong pb-8">
          <h1 className="m-0 max-w-[20ch] font-display text-[2.6rem] font-medium leading-[1.05] md:text-[3.4rem]">
            {cleanName}
          </h1>
          {latest?.gradeLetter && (
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="font-mono text-[0.72rem] uppercase tracking-[0.14em] text-ink-3">Latest grade</div>
                {beforeAfter && (
                  <div className="tnum mt-1.5 font-mono text-[0.8rem] text-ink-2">
                    {[...gradeHistory].reverse().map((g, i, arr) => (
                      <span key={i}>
                        <span className={`font-display text-[1rem] font-semibold ${gradeClass(g)}`}>{g}</span>
                        {i < arr.length - 1 && <span className="mx-1 text-ink-3">→</span>}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <GradeMark letter={latest.gradeLetter} className="text-[4.2rem]" />
            </div>
          )}
        </div>

        <dl className="mt-6 grid max-w-[46rem] gap-x-10 gap-y-3 sm:grid-cols-[11rem_1fr]">
          <dt className="text-ink-2">Kind</dt>
          <dd className="m-0 font-mono text-[0.9rem]">{target.kind}</dd>
          {target.evmAddress && (
            <>
              <dt className="text-ink-2">EVM address (diana)</dt>
              <dd className="m-0 flex items-center gap-1 break-all font-mono text-[0.83rem]">
                {target.evmAddress}
                <CopyButton value={target.evmAddress} label="Copy the EVM address" />
              </dd>
            </>
          )}
          {latestReport && (
            <>
              <dt className="text-ink-2">Deployed at (latest run)</dt>
              <dd className="m-0 flex items-center gap-1 break-all font-mono text-[0.83rem]">
                {latestReport.report.manifest.targetAddress}
                <CopyButton value={latestReport.report.manifest.targetAddress} label="Copy the deployed address" />
              </dd>
              <dt className="text-ink-2">Drill account</dt>
              <dd className="m-0 flex items-center gap-1 break-all font-mono text-[0.83rem]">
                {latestReport.report.manifest.drillAccount}
                <CopyButton value={latestReport.report.manifest.drillAccount} label="Copy the drill account" />
              </dd>
            </>
          )}
          <dt className="text-ink-2">Registered</dt>
          <dd className="tnum m-0 font-mono text-[0.9rem]">{fmtDate(target.createdAt)}</dd>
        </dl>

        {latestReport && (
          <div className="mt-8 max-w-[46rem]">
            <Strip
              results={latestReport.report.results}
              valueAtRiskWei={latestReport.report.valueAtRiskWei}
              valueMovedWei={latestReport.report.valueMovedWei}
              size="medium"
              caption
              environment={latestReport.report.manifest.environment}
            />
          </div>
        )}

        <div className="mt-8">
          <RunCampaignButton targetId={target.id} kind={target.kind} campaignsReadOnly={campaignsReadOnly} />
        </div>
      </section>

      {surface && (
        <section className="mt-14">
          <SectionHead title="Surface map" note="from the headline campaign above" />
          <SurfaceTable entries={surface.entries} results={latestReport?.report.results} />
        </section>
      )}

      <section className="mt-14">
        <SectionHead title="Campaign history" note={runs.length ? `${runs.length} recorded` : undefined} />
        {runs.length === 0 ? (
          <p className="font-mono text-[0.8125rem] text-ink-3">NO CAMPAIGNS YET. RUN ONE ABOVE →</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[0.9375rem]">
              <thead>
                <tr className="border-b border-line-strong text-left font-mono text-[0.72rem] uppercase tracking-[0.1em] text-ink-3">
                  <th className="py-2 pr-4 font-medium">Run</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 pr-4 font-medium">Grade</th>
                  <th className="py-2 pr-4 text-right font-medium">At risk</th>
                  <th className="py-2 pr-4 text-right font-medium">Moved</th>
                  <th className="hidden py-2 pr-4 font-medium lg:table-cell">Environment</th>
                  <th className="hidden py-2 font-medium sm:table-cell">Finished</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r) => (
                  <tr key={r.id} className="border-b border-line transition-colors duration-150 hover:bg-paper-raised">
                    <td className="py-2.5 pr-4">
                      <Link href={`/runs/${r.id}`} className="u-draw inline-flex items-center gap-1.5 font-mono text-[0.85rem] font-medium text-ink">
                        {r.id.slice(0, 8)}…
                        <ArrowRight size={13} strokeWidth={1.75} aria-hidden className="text-ink-3" />
                      </Link>
                    </td>
                    <td className="py-2.5 pr-4">
                      <StatusMark status={r.status} kind="run" />
                    </td>
                    <td className="py-2.5 pr-4">
                      {r.gradeLetter ? <GradeMark letter={r.gradeLetter} className="text-[1.35rem]" /> : <span className="text-ink-3">—</span>}
                    </td>
                    <td className="tnum py-2.5 pr-4 text-right font-mono text-[0.9rem]">{weiToEth(r.valueAtRiskWei, unitForEnv(r.environment))}</td>
                    <td className="tnum py-2.5 pr-4 text-right font-mono text-[0.9rem]">{weiToEth(r.valueMovedWei, unitForEnv(r.environment))}</td>
                    <td className="hidden py-2.5 pr-4 lg:table-cell">
                      <span className="font-mono text-[0.72rem] uppercase tracking-[0.08em] text-ink-3">
                        {r.environment === "LOCAL_ANVIL" ? "Local Anvil" : "Diana"}
                      </span>
                    </td>
                    <td className="tnum hidden py-2.5 font-mono text-[0.8rem] text-ink-3 sm:table-cell">
                      {fmtDate(r.finishedAt ?? r.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
