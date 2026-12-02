import { Check, Minus, ShieldCheck, ShieldX, TriangleAlert } from "lucide-react";
import { environmentName } from "@/lib/format";

const GRADE_CLASS: Record<string, string> = {
  A: "text-held",
  B: "text-held",
  C: "text-caution",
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
  return <span className={`tnum inline-grid min-w-7 place-items-center rounded-full px-2 py-1 font-semibold leading-none ${gradeClass(letter)} ${fill} ${className}`}>{letter}</span>;
}

type Tone = { icon: typeof ShieldX; cls: string };

function attackTone(status: string): Tone {
  switch (status) {
    case "SUCCEEDED":
      return { icon: ShieldX, cls: "bg-wash-breach text-breach" };
    case "REFUSED":
      return { icon: ShieldCheck, cls: "bg-wash-held text-held" };
    case "NOT_APPLICABLE":
      return { icon: Minus, cls: "pill-neutral" };
    default:
      return { icon: TriangleAlert, cls: "bg-wash-caution text-caution" };
  }
}

function runTone(status: string): Tone {
  switch (status) {
    case "completed":
    case "attested":
      return { icon: Check, cls: "bg-wash-held text-held" };
    case "failed":
      return { icon: TriangleAlert, cls: "bg-wash-caution text-caution" };
    default:
      return { icon: Minus, cls: "pill-neutral" };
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
        ? { icon: Check, cls: "bg-wash-held text-held" }
        : attackTone(s);
  const Icon = tone.icon;
  const live = kind === "run" && !["completed", "attested", "failed"].includes(status);
  return (
    <span className={`pill ${tone.cls} ${className}`}>
      {live ? (
        <span aria-hidden className="inline-block size-1.5 rounded-full bg-current" />
      ) : (
        <Icon size={13} strokeWidth={1.75} aria-hidden />
      )}
      <span className="uppercase tracking-[.025em]">
        {status.replace(/_/g, " ")}
      </span>
    </span>
  );
}

export function EnvTag({ environment }: { environment: string }) {
  return (
    <span className="pill pill-neutral uppercase tracking-[.045em]">
      <span aria-hidden className="size-1 rounded-full bg-current" />{environmentName(environment)}
    </span>
  );
}
