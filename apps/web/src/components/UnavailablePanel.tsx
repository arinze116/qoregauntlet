import Link from "next/link";

/**
 * The unavailable state (never a raw fetch error): what happened, why,
 * and the working path. Shown when the campaign runner cannot be
 * reached or an action cannot be carried out right now — the recorded
 * campaigns stay readable, and the panel says exactly what failed.
 */
export function UnavailablePanel({ title, cause }: { title: string; cause?: string }) {
  return (
    <div role="alert" className="panel panel-pad mt-4 max-w-[38rem] text-sm text-ink-2">
      <h3 className="text-sm font-semibold text-caution">{title}</h3>
      <p className="mt-2.5 leading-relaxed">
        {cause ?? "The campaign runner could not be reached from this site."} Nothing was started and
        nothing was recorded. The campaigns already recorded stay readable — try again in a moment.
      </p>
      <p className="mt-3 leading-relaxed">
        For how campaigns execute, read{" "}
        <Link href="/methodology" className="u-draw font-medium text-ink">
          the methodology
        </Link>{" "}
        or the{" "}
        <a
          href="https://github.com/arinze116/qoregauntlet#reproduce--with-expected-output"
          className="u-draw font-medium text-ink"
          target="_blank"
          rel="noreferrer"
        >
          reproduce steps in the README
        </a>
        . The recorded verdicts are on the{" "}
        <Link href="/leaderboard" className="u-draw font-medium text-ink">
          leaderboard
        </Link>
        .
      </p>
    </div>
  );
}
