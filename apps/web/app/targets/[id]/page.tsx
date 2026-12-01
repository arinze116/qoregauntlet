import Link from "next/link";
import { notFound } from "next/navigation";
import { fetchReport, fetchTarget } from "@/lib/api";
import { weiToEth, fmtDate } from "@/lib/format";
import { StatusChip } from "@/components/chips";
import { RunCampaignButton } from "@/components/RunCampaignButton";

export const dynamic = "force-dynamic";

export default async function TargetPage({ params }: { params: { id: string } }) {
  const data = await fetchTarget(params.id);
  if (!data) notFound();
  const { target, runs } = data;
  const latest = runs.find((r) => r.status === "completed" || r.status === "attested");
  const latestReport = latest ? await fetchReport(latest.id) : null;
  const surface = latestReport?.report.surface;

  const gradeBefore = runs.filter((r) => r.gradeLetter).map((r) => r.gradeLetter as string);
  const beforeAfter =
    gradeBefore.length >= 2 ? `${gradeBefore[gradeBefore.length - 1]} → ${gradeBefore[0]}` : null;

  return (
    <>
      <section>
        <p className="kicker">Target</p>
        <h1>{target.name}</h1>
        <table className="log" style={{ maxWidth: "44rem" }}>
          <tbody>
            <tr>
              <td className="dim" style={{ width: "12rem" }}>Kind</td>
              <td className="mono">{target.kind}</td>
            </tr>
            {target.evmAddress && (
              <tr>
                <td className="dim">EVM address (diana)</td>
                <td className="hash">{target.evmAddress}</td>
              </tr>
            )}
            {latestReport && (
              <>
                <tr>
                  <td className="dim">Deployed at (latest run)</td>
                  <td className="hash">{latestReport.report.manifest.targetAddress}</td>
                </tr>
                <tr>
                  <td className="dim">Drill account</td>
                  <td className="hash">{latestReport.report.manifest.drillAccount}</td>
                </tr>
              </>
            )}
            <tr>
              <td className="dim">Registered</td>
              <td className="mono">{fmtDate(target.createdAt)}</td>
            </tr>
            {beforeAfter && (
              <tr>
                <td className="dim">Grade history</td>
                <td className="mono">{beforeAfter}</td>
              </tr>
            )}
          </tbody>
        </table>
        <div style={{ marginTop: "1.4rem" }}>
          <RunCampaignButton targetId={target.id} kind={target.kind} />
        </div>
      </section>

      {surface && (
        <section>
          <p className="kicker">Surface map — from the latest completed campaign</p>
          <table className="log">
            <thead>
              <tr>
                <th>Function</th>
                <th>Classification</th>
                <th>Rules fired</th>
                <th>Planned attacks</th>
              </tr>
            </thead>
            <tbody>
              {surface.entries.map((e) => (
                <tr key={e.signature}>
                  <td className="mono small">{e.signature}</td>
                  <td className="mono small">{e.classification.replace(/_/g, " ")}</td>
                  <td className="mono small dim">{e.rulesFired.join(", ") || "—"}</td>
                  <td className="mono small dim">{e.plannedAttacks.join(", ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section>
        <p className="kicker">Campaign history</p>
        {runs.length === 0 ? (
          <p className="mono small dim">NO CAMPAIGNS YET. RUN ONE ABOVE →</p>
        ) : (
          <table className="log">
            <thead>
              <tr>
                <th>Run</th>
                <th>Status</th>
                <th>Grade</th>
                <th className="num">At risk</th>
                <th className="num">Moved</th>
                <th>Environment</th>
                <th>Finished</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link href={`/runs/${r.id}`}>{r.id.slice(0, 8)}…</Link>
                  </td>
                  <td>
                    <StatusChip status={r.status} />
                  </td>
                  <td className="mono">{r.gradeLetter ? <span className={`grade-${r.gradeLetter}`} style={{ fontWeight: 700 }}>{r.gradeLetter}</span> : "—"}</td>
                  <td className="num">{weiToEth(r.valueAtRiskWei)}</td>
                  <td className="num">{weiToEth(r.valueMovedWei)}</td>
                  <td className="mono small dim">{r.environment === "LOCAL_ANVIL" ? "LOCAL ANVIL" : "DIANA"}</td>
                  <td className="mono small dim">{fmtDate(r.finishedAt ?? r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
