import Link from "next/link";
import { fetchLeaderboard } from "@/lib/api";
import { weiToEth, fmtDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Leaderboard() {
  const entries = await fetchLeaderboard();
  return (
    <>
      <section>
        <p className="kicker">Leaderboard</p>
        <h1>Attested targets, by grade</h1>
        <p className="lede">
          Every entry is a completed campaign whose report hash is recorded with the run. Grades measure
          one thing: how much value an attacker holding only the classical key could move.
        </p>
      </section>
      <section>
        {entries.length === 0 ? (
          <p className="mono small dim">NO COMPLETED CAMPAIGNS YET. RUN ONE AGAINST A REFERENCE TARGET →</p>
        ) : (
          <table className="log">
            <thead>
              <tr>
                <th>Grade</th>
                <th>Target</th>
                <th className="num">Value at risk</th>
                <th className="num">Value moved</th>
                <th>Environment</th>
                <th>Finished</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.runId}>
                  <td>
                    <span className={`grade-${e.gradeLetter}`} style={{ fontSize: "1.5rem", fontWeight: 700 }}>
                      {e.gradeLetter}
                    </span>
                  </td>
                  <td>
                    <Link href={`/runs/${e.runId}`}>{e.targetName}</Link>
                  </td>
                  <td className="num">{weiToEth(e.valueAtRiskWei)}</td>
                  <td className="num">{weiToEth(e.valueMovedWei)}</td>
                  <td className="mono small dim">{e.environment === "LOCAL_ANVIL" ? "LOCAL ANVIL" : "DIANA"}</td>
                  <td className="mono small dim">{fmtDate(e.finishedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="small dim" style={{ marginTop: "1rem" }}>
          Local Anvil entries are local results: they validate authorisation logic and value flow on a
          local chain. They are not testnet results and are never presented as such.
        </p>
      </section>
    </>
  );
}
