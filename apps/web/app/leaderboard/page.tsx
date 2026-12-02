import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { fetchLeaderboard } from "@/lib/api";
import { fmtDate, targetDisplayName, unitForEnv, weiToEth } from "@/lib/format";
import { EnvTag, GradeMark } from "@/components/marks";

export const dynamic = "force-dynamic";

export default async function Leaderboard() {
  const entries = await fetchLeaderboard();
  return (
    <div className="shell pt-8 md:pt-12">
      <header className="page-header">
        <p className="eyebrow mb-2">Campaign results</p>
        <h1 className="page-title">Leaderboard</h1>
        <p className="page-intro">Compare how much value a stolen classical key moved in each target’s latest attested campaign. Where no attested run exists, the latest completed local result is shown and labelled.</p>
      </header>
      <p className="mb-4 rounded-lg border border-line bg-inset px-4 py-3 text-sm text-ink-2"><strong className="text-ink">Ranking rule:</strong> grade first (A before F), then value moved (ascending), then value at risk (descending), then finished (oldest first), then name. Amounts compare within each environment's own unit (QOR on diana, ETH locally).</p>
      {entries.length ? (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Ranked campaigns">
          <table className="qg-table compact-table">
            <thead><tr><th scope="col">Rank</th><th scope="col">Target</th><th scope="col">Grade</th><th scope="col" className="amount-col whitespace-nowrap">Moved</th><th scope="col" className="amount-col whitespace-nowrap">At risk</th><th scope="col" className="hidden md:table-cell">Environment</th><th scope="col" className="hidden lg:table-cell">Finished</th><th scope="col" className="hidden text-right sm:table-cell">Report</th></tr></thead>
            <tbody>
              {entries.map((entry, index) => {
                const name = targetDisplayName(entry.targetName);
                const unit = unitForEnv(entry.environment);
                return (
                  <tr key={entry.runId}>
                    <td className="tnum text-ink-3">{index + 1}</td>
                    <td className="wrap-anywhere">
                      <Link href={`/runs/${entry.runId}`} className="u-draw font-semibold">{name}</Link>
                      {entry.kind === "self-registry" && <p className="mt-1 max-w-[45ch] text-xs text-ink-3">Self-assessment. The registry holds no funds; its grade measures refusal behaviour.</p>}
                      {entry.kind === "self-pqvault" && <p className="mt-1 text-xs text-ink-3">Self-assessment of the Fix Kit template.</p>}
                      <div className="mt-1.5 md:hidden"><EnvTag environment={entry.environment} /></div>
                    </td>
                    <td><GradeMark letter={entry.gradeLetter} /></td>
                    <td className="amount-col tnum text-xs">{weiToEth(entry.valueMovedWei, unit)}</td>
                    <td className="amount-col tnum text-xs text-ink-2">{weiToEth(entry.valueAtRiskWei, unit)}</td>
                    <td className="hidden md:table-cell"><EnvTag environment={entry.environment} /></td>
                    <td className="tnum hidden text-xs text-ink-3 lg:table-cell">{fmtDate(entry.finishedAt)}</td>
                    <td className="hidden text-right sm:table-cell"><Link href={`/runs/${entry.runId}`} className="qg-icon-button" aria-label={`View ${name} report`}><ArrowUpRight size={17} aria-hidden /></Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <p className="panel panel-pad text-ink-2">No completed campaigns are available. Return to the <Link href="/" className="u-draw font-semibold text-ink">dashboard</Link> to check the current results.</p>}
    </div>
  );
}
