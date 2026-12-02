import { unitForEnv, weiToEth } from "@/lib/format";
import { EnvTag, GradeMark } from "./marks";

export function ResultMetrics({ environment, grade, moved, risk }: { environment: string; grade?: string; moved?: string; risk?: string }) {
  const unit = unitForEnv(environment);
  return (
    <div className="panel">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-6"><span className="text-sm font-semibold">Campaign verdict</span><EnvTag environment={environment} /></div>
      <dl className="grid grid-cols-[auto_1fr_1fr] divide-x divide-line sm:grid-cols-3">
        <div className="min-w-0 px-4 py-4 sm:px-6"><dt className="text-xs font-medium text-ink-3">Grade</dt><dd className="mt-2">{grade ? <GradeMark letter={grade} className="text-xl" /> : "—"}</dd></div>
        <div className="min-w-0 px-4 py-4 sm:px-6"><dt className="text-xs font-medium text-ink-3">Funds moved</dt><dd className={`tnum mt-2 wrap-anywhere text-lg font-semibold tracking-tight sm:text-2xl ${moved === undefined ? "text-ink-3" : BigInt(moved) > 0n ? "text-breach" : "text-held"}`}>{weiToEth(moved, unit)}</dd></div>
        <div className="min-w-0 px-4 py-4 sm:px-6"><dt className="text-xs font-medium text-ink-3">Funds at risk</dt><dd className="tnum mt-2 wrap-anywhere text-lg font-semibold tracking-tight sm:text-2xl">{weiToEth(risk, unit)}</dd></div>
      </dl>
    </div>
  );
}
