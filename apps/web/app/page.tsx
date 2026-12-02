import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { fetchLeaderboard, fetchReport, fetchRuns, fetchTargets } from "@/lib/api";
import { weiToEth, fmtDate, unitForEnv } from "@/lib/format";
import { EnvTag, GradeMark, StatusMark } from "@/components/marks";
import { Strip } from "@/components/Strip";
import { SectionHead } from "@/components/Section";
import { WindowFigure } from "@/components/WindowFigure";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [targets, runs, entries] = await Promise.all([fetchTargets(), fetchRuns(), fetchLeaderboard()]);
  const refs = targets.filter(
    (t) => t.kind === "reference-vulnerable" || t.kind === "reference-hardened" || t.kind === "self-pqvault",
  );
  const entryOf = (targetId: string) => entries.find((e) => e.targetId === targetId);
  const refReports = await Promise.all(
    refs.map(async (t) => {
      const e = entryOf(t.id);
      return e ? await fetchReport(e.runId) : null;
    }),
  );
  const recent = runs.slice(0, 8);
  const targetName = (id: string) => targets.find((t) => t.id === id)?.name ?? id;
  const clean = (name: string) =>
    name.replace(" (reference target)", "").replace(" (QoreGauntlet's own contract)", "");

  return (
    <>
      {/* Masthead */}
      <header className="border-b-2 border-line-strong pb-10">
        <h1 className="max-w-[16ch] font-display text-[2.9rem] font-medium leading-[1.04] tracking-[-0.015em] text-balance md:text-[4.25rem]">
          Twelve attacks. One stolen key. Every hole, evidenced.
        </h1>
        <p className="mt-6 max-w-[62ch] text-[1.1875rem] leading-relaxed text-ink-2 text-pretty">
          Hand QoreGauntlet your testnet contract and a &ldquo;stolen&rdquo; classical key. Its attacker runs a
          twelve-attack catalogue against it, and you get a report of every classical-only hole — evidence
          first, explanation second, the fix third.
        </p>
      </header>

      {/* The guarantee — the invariant the whole journal exists to test */}
      <section className="mt-10 border border-line-strong bg-paper-raised px-6 py-6 md:px-8 md:py-7">
        <p className="m-0 font-mono text-[0.72rem] uppercase tracking-[0.12em] text-ink-3">The guarantee</p>
        <p className="mt-3 max-w-[24ch] font-display text-[1.8rem] font-medium leading-[1.15] text-ink md:text-[2.3rem]">
          A stolen classical key must move 0 funds against a PQ-hardened contract.
        </p>
        <p className="mb-0 mt-4 max-w-[68ch] leading-relaxed text-ink-2">
          Measured on diana, not asserted: HardenedVault, PQVault and QoreGauntlet&rsquo;s own Verdict Registry
          each moved <span className="font-mono text-[0.92em] text-ink">0</span> under the full twelve-attack
          catalogue, and every verdict is attested on-chain. The board below is the evidence; the same key
          against the unhardened vault moved <span className="font-mono text-[0.92em] text-ink">0.8 of 1.2 QOR</span>.
        </p>
      </section>

      {/* Verdict board */}
      <section className="mt-12">
        <SectionHead title="The verdict board" note="every attested target, latest campaign" />
        {entries.length === 0 ? (
          <div className="border border-line bg-paper-raised px-5 py-6">
            <p className="m-0 text-ink-2">
              The API is not reachable, so no verdicts can be listed. Start the API (apps/api, port 4020),
              run its seed, then reload.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[0.9375rem]">
              <thead>
                <tr className="border-b border-line-strong text-left font-mono text-[0.72rem] uppercase tracking-[0.1em] text-ink-3">
                  <th className="py-2 pr-4 font-medium">Grade</th>
                  <th className="py-2 pr-4 font-medium">Target</th>
                  <th className="hidden py-2 pr-4 font-medium md:table-cell">Value moved of at risk</th>
                  <th className="py-2 pr-4 text-right font-medium">Moved</th>
                  <th className="hidden py-2 pr-4 font-medium lg:table-cell">Environment</th>
                  <th className="hidden py-2 font-medium sm:table-cell">Finished</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.runId} className="border-b border-line transition-colors duration-150 hover:bg-paper-raised">
                    <td className="py-3 pr-4">
                      <GradeMark letter={e.gradeLetter} className="text-[1.9rem]" />
                    </td>
                    <td className="py-3 pr-4">
                      <Link href={`/runs/${e.runId}`} className="u-draw font-medium text-ink">
                        {clean(e.targetName)}
                      </Link>
                      <div className="mt-1.5 md:hidden">
                        <Strip valueAtRiskWei={e.valueAtRiskWei} valueMovedWei={e.valueMovedWei} size="small" environment={e.environment} />
                      </div>
                    </td>
                    <td className="hidden w-[26%] py-3 pr-4 md:table-cell">
                      <Strip valueAtRiskWei={e.valueAtRiskWei} valueMovedWei={e.valueMovedWei} size="small" environment={e.environment} />
                    </td>
                    <td className="tnum whitespace-nowrap py-3 pr-4 text-right font-mono text-[0.9rem]">
                      {weiToEth(e.valueMovedWei, unitForEnv(e.environment))}
                      <span className="text-ink-3"> / {weiToEth(e.valueAtRiskWei, unitForEnv(e.environment))}</span>
                    </td>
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
      </section>

      {/* The reference targets and the Fix Kit vault, as plates */}
      <section className="mt-14">
        <SectionHead title="Run a campaign yourself" note="reference targets — pre-authorised" />
        <div className="grid gap-px border border-line-strong bg-line md:grid-cols-2 lg:grid-cols-3">
          {refs.map((t, i) => {
            const e = entryOf(t.id);
            const report = refReports[i]?.report;
            const blurb =
              t.kind === "reference-vulnerable"
                ? "The vault with five deliberately planted classical-only holes. The attacker is expected to succeed."
                : t.kind === "reference-hardened"
                  ? "The same vault with the Fix Kit applied. Every classical-only attack is expected to be refused."
                  : "The Fix Kit template itself: PQGuard on every privileged path, a daily instant-withdrawal budget, and a timelock above it.";
            return (
              <article key={t.id} className="flex flex-col bg-paper-raised p-6 md:p-7">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="m-0 font-display text-[1.55rem] font-medium leading-tight">{clean(t.name)}</h3>
                  {e && <GradeMark letter={e.gradeLetter} className="text-[2.6rem]" />}
                </div>
                <p className="mt-3 leading-relaxed text-ink-2">{blurb}</p>
                <div className="mt-5">
                  {report ? (
                    <Strip
                      results={report.results}
                      valueAtRiskWei={report.valueAtRiskWei}
                      valueMovedWei={report.valueMovedWei}
                      size="medium"
                      caption
                      environment={report.manifest.environment}
                    />
                  ) : (
                    <p className="font-mono text-[0.75rem] uppercase tracking-[0.08em] text-ink-3">
                      No campaign yet
                    </p>
                  )}
                </div>
                <p className="mb-0 mt-auto pt-6">
                  <Link
                    href={`/targets/${t.id}`}
                    className="group inline-flex min-h-[44px] items-center gap-2 font-medium text-ink"
                  >
                    <span className="u-draw">Open the target</span>
                    <ArrowRight size={16} strokeWidth={1.75} aria-hidden className="transition-transform duration-150 group-hover:translate-x-0.5" />
                  </Link>
                </p>
              </article>
            );
          })}
          {refs.length === 0 && (
            <p className="m-0 bg-paper-raised p-6 text-ink-2">
              No reference targets are listed while the API is unreachable.
            </p>
          )}
        </div>
      </section>

      {/* Recent campaigns ledger */}
      <section className="mt-14">
        <SectionHead title="Recent campaigns" note={recent.length ? `${recent.length} most recent` : undefined} />
        {recent.length === 0 ? (
          <p className="font-mono text-[0.8125rem] text-ink-3">
            NO CAMPAIGNS YET. RUN ONE AGAINST A REFERENCE TARGET →
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[0.9375rem]">
              <thead>
                <tr className="border-b border-line-strong text-left font-mono text-[0.72rem] uppercase tracking-[0.1em] text-ink-3">
                  <th className="py-2 pr-4 font-medium">Target</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 pr-4 font-medium">Grade</th>
                  <th className="py-2 pr-4 text-right font-medium">Value moved</th>
                  <th className="hidden py-2 pr-4 font-medium lg:table-cell">Environment</th>
                  <th className="hidden py-2 font-medium sm:table-cell">Finished</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((r) => (
                  <tr key={r.id} className="border-b border-line transition-colors duration-150 hover:bg-paper-raised">
                    <td className="py-2.5 pr-4">
                      <Link href={`/runs/${r.id}`} className="u-draw font-medium text-ink">
                        {clean(targetName(r.targetId))}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-4">
                      <StatusMark status={r.status} kind="run" />
                    </td>
                    <td className="py-2.5 pr-4">
                      {r.gradeLetter ? <GradeMark letter={r.gradeLetter} className="text-[1.35rem]" /> : <span className="text-ink-3">—</span>}
                    </td>
                    <td className="tnum py-2.5 pr-4 text-right font-mono text-[0.9rem]">{weiToEth(r.valueMovedWei, unitForEnv(r.environment))}</td>
                    <td className="hidden py-2.5 pr-4 lg:table-cell">
                      <span className="font-mono text-[0.72rem] uppercase tracking-[0.08em] text-ink-3">
                        {r.environment === "LOCAL_ANVIL" ? "Local Anvil" : "Diana testnet"}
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

      {/* Why the application layer */}
      <section className="mt-14">
        <SectionHead title="Why this exists" />
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="max-w-[68ch] leading-relaxed text-ink-2">
            <p className="mt-0">
              QoreChain&rsquo;s Native lane is protected by mandatory hybrid signatures. Its EVM lane is not,
              by itself: inside an open EVM authorisation window, transactions are signed with the classical
              key alone. Any contract that authorises by <span className="font-mono text-[0.9em] text-ink">msg.sender</span>{" "}
              hands full control to whoever holds that key — the key a quantum computer will one day derive,
              and the key that leaks in ordinary theft today.
            </p>
            <p>
              QoreGauntlet tests the application layer, where the protection actually fails. The full
              reasoning is on the <Link href="/methodology" className="u-draw font-medium text-ink">methodology page</Link>.
            </p>
            <p className="mb-0">
              <EnvTag environment="DIANA_TESTNET" />{" "}
              <span className="text-[0.9rem]">
                — the verdict board above is the diana campaign, attested on-chain. Local Anvil campaigns
                also appear (in target histories), always labelled{" "}
                <span className="font-mono text-[0.85em]">LOCAL ANVIL</span>: they validate authorisation
                logic and are not testnet results. Every figure carries its environment&rsquo;s unit —
                QOR on diana, ETH locally.
              </span>
            </p>
          </div>
          <WindowFigure />
        </div>
      </section>
    </>
  );
}
