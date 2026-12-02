import Link from "next/link";
import { fetchLeaderboard } from "@/lib/api";
import { weiToEth, fmtDate, unitForEnv } from "@/lib/format";
import { GradeMark } from "@/components/marks";
import { Strip } from "@/components/Strip";
import { SectionHead } from "@/components/Section";

export const dynamic = "force-dynamic";

export default async function Leaderboard() {
  const entries = await fetchLeaderboard();
  const clean = (name: string) => name.replace(" (reference target)", "");
  return (
    <>
      <header className="border-b-2 border-line-strong pb-10">
        <h1 className="max-w-[18ch] font-display text-[2.9rem] font-medium leading-[1.04] tracking-[-0.015em] text-balance md:text-[4.25rem]">
          Attested targets, by grade
        </h1>
        <p className="mt-6 max-w-[62ch] text-[1.1875rem] leading-relaxed text-ink-2 text-pretty">
          Every entry is a completed campaign whose report hash is recorded with the run. Grades measure one
          thing: how much value an attacker holding only the classical key could move.
        </p>
      </header>

      <section className="mt-12">
        <SectionHead title="The board" note={entries.length ? `${entries.length} attested targets` : undefined} />
        {entries.length === 0 ? (
          <p className="font-mono text-[0.8125rem] text-ink-3">
            NO COMPLETED CAMPAIGNS YET. RUN ONE AGAINST A REFERENCE TARGET →
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[0.9375rem]">
              <thead>
                <tr className="border-b border-line-strong text-left font-mono text-[0.72rem] uppercase tracking-[0.1em] text-ink-3">
                  <th className="py-2 pr-4 font-medium">Rank</th>
                  <th className="py-2 pr-4 font-medium">Grade</th>
                  <th className="py-2 pr-4 font-medium">Target</th>
                  <th className="hidden py-2 pr-4 font-medium md:table-cell">Value moved of at risk</th>
                  <th className="py-2 pr-4 text-right font-medium">At risk</th>
                  <th className="py-2 pr-4 text-right font-medium">Moved</th>
                  <th className="hidden py-2 pr-4 font-medium lg:table-cell">Environment</th>
                  <th className="hidden py-2 font-medium sm:table-cell">Finished</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e, i) => (
                  <tr key={e.runId} className="border-b border-line transition-colors duration-150 hover:bg-paper-raised">
                    <td className="tnum py-3 pr-4 font-display text-[1.3rem] text-ink-3">{i + 1}</td>
                    <td className="py-3 pr-4">
                      <GradeMark letter={e.gradeLetter} className="text-[2rem]" />
                    </td>
                    <td className="py-3 pr-4">
                      <Link href={`/runs/${e.runId}`} className="u-draw font-medium text-ink">
                        {clean(e.targetName)}
                      </Link>
                      {e.kind === "self-registry" && (
                        <span className="mt-1 block max-w-[36ch] text-[0.8125rem] leading-relaxed text-ink-2">
                          Self-attack record: QoreGauntlet ran the full catalogue against its own verdict
                          registry. The registry holds no funds — 0 at risk — so its grade measures refusal
                          behaviour only.
                        </span>
                      )}
                      {e.kind === "self-pqvault" && (
                        <span className="mt-1 block max-w-[36ch] text-[0.8125rem] leading-relaxed text-ink-2">
                          Self-attack record: the Fix Kit&rsquo;s own template vault, attacked with the same
                          catalogue as any target.
                        </span>
                      )}
                      <div className="mt-1.5 md:hidden">
                        <Strip valueAtRiskWei={e.valueAtRiskWei} valueMovedWei={e.valueMovedWei} size="small" environment={e.environment} />
                      </div>
                    </td>
                    <td className="hidden w-[24%] py-3 pr-4 md:table-cell">
                      <Strip valueAtRiskWei={e.valueAtRiskWei} valueMovedWei={e.valueMovedWei} size="small" environment={e.environment} />
                    </td>
                    <td className="tnum py-3 pr-4 text-right font-mono text-[0.9rem]">{weiToEth(e.valueAtRiskWei, unitForEnv(e.environment))}</td>
                    <td className="tnum py-3 pr-4 text-right font-mono text-[0.9rem]">{weiToEth(e.valueMovedWei, unitForEnv(e.environment))}</td>
                    <td className="hidden py-3 pr-4 lg:table-cell">
                      <span className="font-mono text-[0.72rem] uppercase tracking-[0.08em] text-ink-3">
                        {e.environment === "LOCAL_ANVIL" ? "Local Anvil" : "Diana testnet"}
                      </span>
                    </td>
                    <td className="tnum hidden py-3 font-mono text-[0.8rem] text-ink-3 sm:table-cell">
                      {fmtDate(e.finishedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-6 max-w-[68ch] leading-relaxed text-ink-2">
          Ranking rule: grade first (A before F), then value moved (ascending), then value at risk
          (descending), then name. Each entry is the target&rsquo;s latest attested campaign; where a
          target has no attested run, its latest completed local run is shown and labelled Local Anvil —
          a local result, never a testnet result.
        </p>
      </section>
    </>
  );
}
