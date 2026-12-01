import Link from "next/link";
import { fetchLeaderboard, fetchRuns, fetchTargets } from "@/lib/api";
import { weiToEth, fmtDate } from "@/lib/format";
import { StatusChip } from "@/components/chips";
import { ChainStatus } from "@/components/ChainStatus";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [targets, runs, entries] = await Promise.all([fetchTargets(), fetchRuns(), fetchLeaderboard()]);
  const refs = targets.filter((t) => t.kind !== "evm");
  const gradeOf = (targetId: string) => entries.find((e) => e.targetId === targetId);
  const recent = runs.slice(0, 8);
  const targetName = (id: string) => targets.find((t) => t.id === id)?.name ?? id;

  return (
    <>
      <section>
        <p className="kicker">Q-Day attack simulator · QoreChain</p>
        <h1>Try to steal from your own dApp, before a quantum attacker does.</h1>
        <p className="lede">
          Hand QoreGauntlet your testnet contract and a &ldquo;stolen&rdquo; classical key. Its attacker runs a
          twelve-attack catalogue against it, and you get a report of every classical-only hole — evidence
          first, explanation second, the fix third.
        </p>
        <p>
          <ChainStatus />
        </p>
      </section>

      <section>
        <p className="kicker">Reference targets — run a campaign yourself</p>
        <div className="target-cards">
          {refs.map((t) => {
            const g = gradeOf(t.id);
            return (
              <div className="target-card" key={t.id}>
                <h3 style={{ marginTop: 0 }}>{t.name.replace(" (reference target)", "")}</h3>
                <p className="dim small">
                  {t.kind === "reference-vulnerable"
                    ? "The same vault with five deliberately planted classical-only holes. The attacker is expected to succeed."
                    : "The same vault with the Fix Kit applied. Every classical-only attack is expected to be refused."}
                </p>
                {g ? (
                  <p className="mono small">
                    LATEST GRADE <span className={`grade-${g.gradeLetter}`} style={{ fontSize: "1.3rem", fontWeight: 700 }}>{g.gradeLetter}</span>
                    {" · "}moved {weiToEth(g.valueMovedWei)} of {weiToEth(g.valueAtRiskWei)} at risk
                  </p>
                ) : (
                  <p className="mono small dim">NO CAMPAIGN YET</p>
                )}
                <p>
                  <Link href={`/targets/${t.id}`}>Open target →</Link>
                </p>
              </div>
            );
          })}
          {refs.length === 0 && (
            <div className="panel caution">
              The API is not reachable, so no targets can be listed. Start the API (apps/api, port 4020) and
              run its seed, then reload.
            </div>
          )}
        </div>
      </section>

      <section>
        <p className="kicker">Recent campaigns</p>
        {recent.length === 0 ? (
          <p className="mono small dim">NO CAMPAIGNS YET. RUN ONE AGAINST A REFERENCE TARGET →</p>
        ) : (
          <table className="log">
            <thead>
              <tr>
                <th>Target</th>
                <th>Status</th>
                <th>Grade</th>
                <th className="num">Value moved</th>
                <th>Environment</th>
                <th>Finished</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link href={`/runs/${r.id}`}>{targetName(r.targetId)}</Link>
                  </td>
                  <td>
                    <StatusChip status={r.status} />
                  </td>
                  <td className="mono">{r.gradeLetter ? <span className={`grade-${r.gradeLetter}`} style={{ fontWeight: 700 }}>{r.gradeLetter}</span> : "—"}</td>
                  <td className="num">{weiToEth(r.valueMovedWei)}</td>
                  <td className="mono small dim">{r.environment === "LOCAL_ANVIL" ? "LOCAL ANVIL" : "DIANA"}</td>
                  <td className="mono small dim">{fmtDate(r.finishedAt ?? r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="prose-col">
        <p className="kicker">Why this exists</p>
        <p>
          QoreChain&rsquo;s Native lane is protected by mandatory hybrid signatures. Its EVM lane is not, by
          itself: inside an open EVM authorisation window, transactions are signed with the classical key
          alone. Any contract that authorises by <span className="mono">msg.sender</span> hands full control
          to whoever holds that key — the key a quantum computer will one day derive, and the key that leaks
          in ordinary theft today. QoreGauntlet tests the application layer, where the protection actually
          fails. The full reasoning is on the <Link href="/methodology">methodology page</Link>.
        </p>
      </section>
    </>
  );
}
