import { Check, Minus, ShieldCheck, ShieldX, TriangleAlert } from "lucide-react";
import { environmentName } from "@/lib/format";

const GRADE_CLASS: Record<string, string> = {
  A: "text-held",
  B: "text-held",
  C: "text-grade-c",
  D: "text-breach",
  F: "text-breach",
};

export function gradeClass(letter: string | undefined): string {
  return letter ? (GRADE_CLASS[letter] ?? "text-ink") : "text-ink-3";
}

export function GradeMark({
  letter,
  className = "text-sm",
}: {
  letter: string;
  className?: string;
}) {
  const fill = /^[AB]$/.test(letter) ? "bg-wash-held" : /^[DF]$/.test(letter) ? "bg-wash-breach" : letter === "C" ? "bg-wash-caution" : "bg-inset";
  return <span className={`inline-grid min-w-7 place-items-center rounded-sm px-1.5 py-1 font-mono font-semibold leading-none ${gradeClass(letter)} ${fill} ${className}`}>{letter}</span>;
}

type Tone = { icon: typeof ShieldX; cls: string };

function attackTone(status: string): Tone {
  switch (status) {
    case "SUCCEEDED":
      return { icon: ShieldX, cls: "text-breach" };
    case "REFUSED":
      return { icon: ShieldCheck, cls: "text-held" };
    case "NOT_APPLICABLE":
      return { icon: Minus, cls: "text-ink-3" };
    default:
      return { icon: TriangleAlert, cls: "text-caution" };
  }
}

function runTone(status: string): Tone {
  switch (status) {
    case "completed":
    case "attested":
      return { icon: Check, cls: "text-held" };
    case "failed":
      return { icon: TriangleAlert, cls: "text-caution" };
    default:
      return { icon: Minus, cls: "text-ink-2" };
  }
}

/** Status of an attack result, a control, or a run. `kind` selects the
 *  vocabulary: a control that SUCCEEDED is a pass (held), an attack that
 *  SUCCEEDED is a breach. */
export function StatusMark({
  status,
  kind = "attack",
  className = "",
}: {
  status: string;
  kind?: "attack" | "control" | "run";
  className?: string;
}) {
  const s = kind === "run" ? status : status.toUpperCase();
  const tone =
    kind === "run"
      ? runTone(status)
      : kind === "control" && s === "SUCCEEDED"
        ? { icon: Check, cls: "text-held" }
        : attackTone(s);
  const Icon = tone.icon;
  const live = kind === "run" && !["completed", "attested", "failed"].includes(status);
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap font-semibold ${tone.cls} ${className}`}>
      {live ? (
        <span aria-hidden className="inline-block size-1.5 rounded-full bg-current" />
      ) : (
        <Icon size={15} strokeWidth={1.75} aria-hidden />
      )}
      <span className="text-[0.72rem] uppercase tracking-[0.045em]">
        {status.replace(/_/g, " ")}
      </span>
    </span>
  );
}

export function EnvTag({ environment }: { environment: string }) {
  const tone = environment === "LOCAL_ANVIL" ? "bg-wash-caution text-caution" : environment === "DIANA_TESTNET" ? "bg-wash-held text-held" : "bg-inset text-ink-2";
  return (
    <span className={`inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-sm px-2 py-1 text-[0.6875rem] font-semibold uppercase tracking-[0.065em] ${tone}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />{environmentName(environment)}
    </span>
  );
}
