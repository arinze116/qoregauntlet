import { Check, Minus, ShieldCheck, ShieldX, TriangleAlert } from "lucide-react";

/** Outcome and status marks (design.md v2 §7): icon + text, never colour
 *  alone. One stroke weight (1.75) across the whole product. */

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

const PLATE_GRADE_CLASS: Record<string, string> = {
  A: "text-[#3fa97c]",
  B: "text-[#3fa97c]",
  C: "text-[#c9a83c]",
  D: "text-[#e5604d]",
  F: "text-[#e5604d]",
};

/** A grade letter set in the display serif — the journal's printed verdict.
 *  `plate` uses the lighter annotation inks that hold contrast on the dark
 *  verdict plate. */
export function GradeMark({
  letter,
  className = "text-[2rem]",
  plate = false,
}: {
  letter: string;
  className?: string;
  plate?: boolean;
}) {
  const cls = plate ? (PLATE_GRADE_CLASS[letter] ?? "text-paper") : gradeClass(letter);
  return <span className={`font-display font-semibold leading-none ${cls} ${className}`}>{letter}</span>;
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
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${tone.cls} ${className}`}>
      {live ? (
        <span aria-hidden className="pulse-dot inline-block h-[7px] w-[7px] rounded-full bg-current" />
      ) : (
        <Icon size={15} strokeWidth={1.75} aria-hidden />
      )}
      <span className="font-mono text-[0.72rem] font-medium uppercase tracking-[0.08em]">
        {status.replace(/_/g, " ")}
      </span>
    </span>
  );
}

/** Environment tag: a local result is never dressed as a testnet result. */
export function EnvTag({ environment }: { environment: string }) {
  if (environment === "LOCAL_ANVIL") {
    return (
      <span className="inline-flex items-center gap-2 border border-caution px-2 py-1 font-mono text-[0.72rem] font-medium uppercase tracking-[0.08em] text-caution">
        <span aria-hidden className="h-[7px] w-[7px] bg-caution" />
        Local Anvil — not a testnet result
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 border border-held px-2 py-1 font-mono text-[0.72rem] font-medium uppercase tracking-[0.08em] text-held">
      <span aria-hidden className="h-[7px] w-[7px] bg-held" />
      qorechain-diana testnet
    </span>
  );
}
