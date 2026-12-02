import type { AttackResult, SurfaceEntry } from "@qoregauntlet/shared";

/** The surface map: every function on the target, how the scanner
 *  classified it, which rules fired, which attacks were planned — and,
 *  when a run's results are supplied, which attacks actually executed
 *  against it in that run. Planned comes from the pre-campaign scan;
 *  executed comes from the recorded results, so the two can be checked
 *  against each other line by line. */
export function SurfaceTable({
  entries,
  results,
  note,
}: {
  entries: SurfaceEntry[];
  results?: AttackResult[];
  /** A data-specific caveat rendered with the map itself — e.g. why a
   *  superseded scan's classifications disagree with the corrected one. */
  note?: string;
}) {
  const executedFor = (e: SurfaceEntry): string[] => {
    if (!results) return [];
    const ids = results
      .filter((r) => {
        const tf = r.targetFunction;
        return tf === e.signature || tf.startsWith(`${e.name}(`) || tf.split(" / ").some((p) => p.trim().startsWith(e.name));
      })
      .map((r) => r.attackId);
    return [...new Set(ids)].sort();
  };

  return (
    <>
      {note && (
        <p className="mb-5 max-w-[72ch] rounded-[10px] border border-caution bg-paper-raised p-4 leading-relaxed">
          {note}
        </p>
      )}
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Contract surface table">
      <table className="qg-table">
        <thead>
          <tr className="border-b border-line-strong text-left font-mono text-[0.72rem] uppercase tracking-[0.1em] text-ink-3">
            <th className="py-2 pr-4 font-medium">Function</th>
            <th className="py-2 pr-4 font-medium">Classification</th>
            <th className="py-2 pr-4 font-medium">Rules fired</th>
            <th className="py-2 pr-4 font-medium">Planned attacks</th>
            {results && <th className="py-2 font-medium">Executed in this run</th>}
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => {
            const executed = executedFor(e);
            return (
              <tr key={e.signature} className="border-b border-line transition-colors duration-150 hover:bg-paper-raised">
                <td className="py-2.5 pr-4 font-mono text-[0.83rem]">{e.signature}</td>
                <td className="py-2.5 pr-4 font-mono text-[0.83rem]">{e.classification.replace(/_/g, " ")}</td>
                <td className="py-2.5 pr-4 font-mono text-[0.83rem] text-ink-2">{e.rulesFired.join(", ") || "—"}</td>
                <td className="py-2.5 pr-4 font-mono text-[0.83rem] text-ink-2">{e.plannedAttacks.join(", ") || "—"}</td>
                {results && (
                  <td className="py-2.5 font-mono text-[0.83rem] text-ink-2">{executed.join(", ") || "—"}</td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
    </>
  );
}
