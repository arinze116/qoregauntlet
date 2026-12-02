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

/** QoreGauntlet logo: a solid Q whose counter is a keyhole — the Q is the
 *  key's bow, its tail the key's shaft and bit. The keyhole's head is the 0:
 *  a stolen key must move 0 funds. Construction after the negative-space
 *  letterform pattern (cf. Logosystem research, design.md v4.0). */
export function LogoMark({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="currentColor" className={className} aria-hidden="true">
      <path fillRule="evenodd" d="M23 8.5a13.5 13.5 0 1 0 0 27 13.5 13.5 0 1 0 0-27Zm0 6.6a4.4 4.4 0 1 0 0 8.8 4.4 4.4 0 1 0 0-8.8Zm-1.8 7.4h3.6l1.4 7h-6.4Z" />
      <path d="M34.1 29.9l2.7 2.7 2.6-2.6 2.6 2.6-2.6 2.6 3 3-3.2 3.2-8.3-8.3Z" />
    </svg>
  );
}
