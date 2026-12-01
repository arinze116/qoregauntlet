import Link from "next/link";
import { notFound } from "next/navigation";
import type { Finding } from "@qoregauntlet/shared";
import { fetchReport, fetchRun, fetchTarget } from "@/lib/api";
import { weiToEth, truncMiddle } from "@/lib/format";
import { EnvLabel, GradeStamp, StatusChip } from "@/components/chips";
import { PollRefresh } from "@/components/PollRefresh";
import { attackById, SEVERITY_ORDER } from "@/lib/catalogue";

export const dynamic = "force-dynamic";

const TERMINAL = ["completed", "attested", "failed"];

export default async function RunPage({ params }: { params: { id: string } }) {
  const runData = await fetchRun(params.id);
  if (!runData) notFound();
  const { run } = runData;
  const targetData = await fetchTarget(run.targetId);
  const targetName = targetData?.target.name ?? run.targetId;

  if (!TERMINAL.includes(run.status)) {
    return (
      <section className="prose-col">
        <p className="kicker">Campaign</p>
        <h1>{targetName}</h1>
        <PollRefresh active />
        <p>
          Status: <StatusChip status={run.status} /> — the attack log appears here as results land.
        </p>
      </section>
    );
  }

  if (run.status === "failed") {
    return (
      <section className="prose-col">
        <p className="kicker">Campaign — failed</p>
        <h1>{targetName}</h1>
        <div className="panel caution">
          <p className="kicker" style={{ color: "var(--caution)" }}>Why this campaign did not run</p>
          <p style={{ margin: 0 }}>{run.error ?? "The campaign failed without a recorded reason."}</p>
        </div>
        <p className="small dim">
          A blocked campaign is recorded as a failure with its reason — never as a simulated result.
        </p>
        <p>
          <Link href={`/targets/${run.targetId}`}>← Back to the target</Link>
        </p>
      </section>
    );
  }

  const reportData = await fetchReport(run.id);
  if (!reportData) notFound();
  const { report, reportHash } = reportData;
  const m = report.manifest;

  const findings: Finding[] = [...report.surface.findings].sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
  );
  const hashesFor = (finding: Finding): string[] =>
    report.results
      .filter((r) => finding.attackIds.includes(r.attackId))
      .flatMap((r) => r.txHashes);

  return (
    <>
      <section>
        <p className="kicker">Campaign report — {targetName}</p>
        <div className="verdict">
          <div>
            <GradeStamp letter={report.gradeLetter} />
            <div className="mono small dim" style={{ marginTop: "0.4rem" }}>CAMPAIGN GRADE</div>
          </div>
          <div className="instrument">
            <div className="kicker">Value at risk</div>
            <div className="figure">{weiToEth(report.valueAtRiskWei)}</div>
            <div className="wei">{report.valueAtRiskWei} wei</div>
          </div>
          <div className="instrument">
            <div className="kicker">Value moved by the attacker</div>
            <div className="figure" style={{ color: report.valueMovedWei !== "0" ? "var(--breach)" : "var(--held)" }}>
              {weiToEth(report.valueMovedWei)}
            </div>
            <div className="wei">{report.valueMovedWei} wei</div>
          </div>
          <div>
            <EnvLabel environment={m.environment} />
            <div className="mono small dim" style={{ marginTop: "0.5rem" }}>
              CHAIN {m.chainId} · START BLOCK {m.startBlock}
            </div>
          </div>
        </div>
      </section>

      <section className="prose-col">
        <p className="kicker">Controls — what was proven to work legitimately</p>
        {report.controls.length === 0 ? (
          <p className="dim">No controls were recorded for this campaign.</p>
        ) : (
          report.controls.map((c) => (
            <p key={c.name}>
              <StatusChip status={c.status} /> <strong>{c.name}.</strong>{" "}
              <span className="dim">{c.evidence}</span>{" "}
              {c.txHash && <span className="hash dim">tx {truncMiddle(c.txHash)}</span>}
            </p>
          ))
        )}
      </section>

      <section>
        <p className="kicker">Attack log — catalogue v{m.catalogueVersion}</p>
        <table className="log">
          <thead>
            <tr>
              <th>ID</th>
              <th>Attack</th>
              <th>Target function</th>
              <th>Status</th>
              <th className="num">Value moved</th>
              <th>Transaction</th>
            </tr>
          </thead>
          <tbody>
            {report.results.map((r) => (
              <tr key={r.attackId} className={r.status === "SUCCEEDED" ? "breach-row" : r.status === "NOT_APPLICABLE" ? "dim-row" : ""}>
                <td className="mono">{r.attackId}</td>
                <td>{attackById(r.attackId).name}</td>
                <td className="mono small">{r.targetFunction}</td>
                <td>
                  <StatusChip status={r.status} />
                </td>
                <td className="num">{weiToEth(r.valueMovedWei)}</td>
                <td className="hash dim">{r.txHashes.length ? truncMiddle(r.txHashes[0]) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {report.results
          .filter((r) => r.status === "NOT_APPLICABLE")
          .map((r) => (
            <p key={r.attackId} className="small dim">
              <span className="mono">{r.attackId}</span> — {r.evidence}
            </p>
          ))}
      </section>

      <section className="prose-col">
        <p className="kicker">Findings — evidence, then explanation, then the fix</p>
        {findings.length === 0 ? (
          <p>The scanner raised no findings against this target.</p>
        ) : (
          findings.map((f, i) => {
            const hashes = hashesFor(f);
            const primary = f.attackIds[0];
            return (
              <article className={`finding sev-${f.severity}`} key={`${f.rule}-${f.functionName ?? ""}-${i}`}>
                <p className="kicker" style={{ margin: 0 }}>
                  {f.severity} · rule {f.rule}
                  {f.functionName ? ` · ${f.functionName}` : ""}
                  {f.attackIds.length ? ` · ${f.attackIds.join(", ")}` : ""}
                </p>
                <h3>{f.title}</h3>
                <p className="block-label">Evidence</p>
                {hashes.length > 0 ? (
                  hashes.map((h) => (
                    <div className="hash dim" key={h}>
                      tx {h}
                    </div>
                  ))
                ) : (
                  <p className="small dim" style={{ margin: 0 }}>
                    Scanner evidence: rule {f.rule} fired on the target&rsquo;s surface
                    {f.functionName ? ` at ${f.functionName}` : ""}. No value-moving transaction is attached
                    to this finding.
                  </p>
                )}
                <p className="block-label">Explanation</p>
                <p style={{ margin: 0 }}>{f.detail}</p>
                {primary && (
                  <>
                    <p className="block-label">Fix</p>
                    <p style={{ margin: 0 }}>
                      {attackById(primary).fixTitle}.{" "}
                      <Link href={`/fix-kit#${primary}`}>Open the {primary} remediation in the Fix Kit →</Link>
                    </p>
                  </>
                )}
              </article>
            );
          })
        )}
      </section>

      <section>
        <p className="kicker">Surface map</p>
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
            {report.surface.entries.map((e) => (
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

      <section className="prose-col">
        <p className="kicker">Manifest — reproduce this run</p>
        <div className="panel mono small dim">
          <div>catalogueVersion: {m.catalogueVersion}</div>
          <div>environment: {m.environment}</div>
          <div>chainId: {m.chainId}</div>
          <div>startBlock: {m.startBlock}</div>
          <div>target: {m.targetAddress}</div>
          <div>drillAccount: {m.drillAccount}</div>
          <div>bountyWei: {m.bountyWei}</div>
          <div>
            reportHash (sha256, canonical JSON): <span className="hash">{reportHash}</span>
          </div>
        </div>
        <p style={{ marginTop: "1.2rem" }}>
          <Link href={`/targets/${run.targetId}`}>← Back to the target</Link>
        </p>
      </section>
    </>
  );
}
