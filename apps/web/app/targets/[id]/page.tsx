import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { fetchCapabilities, fetchReport, fetchTarget } from "@/lib/api";
import { fmtDate, targetDisplayName, truncMiddle, unitForEnv, weiToEth } from "@/lib/format";
import { EnvTag, GradeMark, StatusMark } from "@/components/marks";
import { SectionHead } from "@/components/Section";
import { ResultMetrics } from "@/components/ResultMetrics";
import { SurfaceTable } from "@/components/SurfaceTable";
import { CopyButton } from "@/components/CopyButton";
import { RunCampaignButton } from "@/components/RunCampaignButton";

export const dynamic = "force-dynamic";

const targetKinds: Record<string, string> = {
  "reference-vulnerable": "Vulnerable reference contract",
  "reference-hardened": "Hardened reference contract",
  "self-registry": "QoreGauntlet’s own Verdict Registry",
  "self-pqvault": "QoreGauntlet’s Fix Kit vault",
  evm: "Registered QoreChain contract",
};

export default async function TargetPage({ params }: { params: { id: string } }) {
  const [data, capabilities] = await Promise.all([fetchTarget(params.id), fetchCapabilities()]);
  if (!data) notFound();
  const { target, runs } = data;
  const latest = runs.find((run) => run.status === "attested") ?? runs.find((run) => run.status === "completed");
  const latestReport = latest ? await fetchReport(latest.id) : null;
  const report = latestReport?.report;
  const address = target.evmAddress ?? target.nativeAddress;

  return (
    <div className="shell pt-6 md:pt-8">
      <Link href="/" className="u-draw mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-ink-2"><ArrowLeft size={16} aria-hidden /> Dashboard</Link>
      <header className="page-header">
        <p className="eyebrow mb-2">Contract target</p>
        <h1 className="page-title">{targetDisplayName(target.name)}</h1>
        <p className="page-intro">{targetKinds[target.kind]}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {latest && <EnvTag environment={latest.environment} />}
          {address && <span className="inline-flex min-w-0 items-center gap-1"><code title={address} className="text-xs text-ink-2">{truncMiddle(address)}</code><CopyButton value={address} label="Copy the registered address" /></span>}
        </div>
        <div className="mt-3">
          {capabilities ? <RunCampaignButton targetId={target.id} kind={target.kind} campaignsReadOnly={capabilities.campaigns === "read-only"} /> : <p className="text-sm text-caution">Campaign controls are unavailable. The API could not confirm whether this deployment can start campaigns.</p>}
        </div>
      </header>

      {latest && (
        <section>
          <SectionHead title="Latest recorded result" note={<Link href={`/runs/${latest.id}`} className="qg-button">Open report <ArrowRight size={16} aria-hidden /></Link>} />
          <ResultMetrics environment={latest.environment} grade={latest.gradeLetter} moved={latest.valueMovedWei} risk={latest.valueAtRiskWei} />
          {report && <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-ink-2">
            <span className="inline-flex items-center gap-1">Run address <code>{truncMiddle(report.manifest.targetAddress)}</code><CopyButton value={report.manifest.targetAddress} label="Copy the deployed address" /></span>
            <span className="inline-flex items-center gap-1">Drill account <code>{truncMiddle(report.manifest.drillAccount)}</code><CopyButton value={report.manifest.drillAccount} label="Copy the drill account" /></span>
          </div>}
        </section>
      )}

      {report && (
        <section className="mt-8 md:mt-10">
          <SectionHead title="Contract surface" note="Static scan and recorded runtime coverage" />
          <SurfaceTable entries={report.surface.entries} results={report.results} />
        </section>
      )}

      <section className="mt-8 md:mt-10">
        <SectionHead title="Campaign history" note={`Registered ${fmtDate(target.createdAt)}`} />
        {runs.length ? (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Campaign history table">
            <table className="qg-table">
              <thead><tr><th scope="col">Run</th><th scope="col" className="hidden sm:table-cell">Status</th><th scope="col">Grade</th><th scope="col" className="text-right">Moved</th><th scope="col" className="text-right">At risk</th><th scope="col" className="hidden md:table-cell">Environment</th><th scope="col" className="hidden lg:table-cell">Finished</th></tr></thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id}>
                    <td><Link href={`/runs/${run.id}`} className="u-draw font-mono text-xs font-semibold">{run.id.slice(0, 8)}…</Link><div className="mt-1.5 md:hidden"><EnvTag environment={run.environment} /></div><div className="mt-1 sm:hidden"><StatusMark status={run.status} kind="run" /></div></td>
                    <td className="hidden sm:table-cell"><StatusMark status={run.status} kind="run" /></td>
                    <td>{run.gradeLetter ? <GradeMark letter={run.gradeLetter} /> : "—"}</td>
                    <td className="tnum text-right text-xs whitespace-nowrap">{weiToEth(run.valueMovedWei, unitForEnv(run.environment))}</td>
                    <td className="tnum text-right text-xs whitespace-nowrap text-ink-2">{weiToEth(run.valueAtRiskWei, unitForEnv(run.environment))}</td>
                    <td className="hidden md:table-cell"><EnvTag environment={run.environment} /></td>
                    <td className="tnum hidden text-xs text-ink-3 lg:table-cell">{fmtDate(run.finishedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="panel panel-pad text-ink-2">No campaigns have been recorded for this target.</p>}
        {runs.length > 0 && (
          <p className="mt-3 text-sm text-ink-3">Amounts are stated in each run&rsquo;s own unit: QOR on the diana testnet, ETH on local (anvil) runs — the environment column says which.</p>
        )}
      </section>
    </div>
  );
}
