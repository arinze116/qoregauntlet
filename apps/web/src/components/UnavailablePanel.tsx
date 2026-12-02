import Link from "next/link";

/**
 * The hosted-demo unavailable state (never a raw fetch error): what
 * happened, why, and the working path. Campaigns execute on a local
 * runner — it spawns a local chain for reference targets and needs a
 * funded diana account for live ones — so the hosted site's job is to
 * serve the recorded campaigns and say exactly this when a live action
 * cannot be carried out.
 */
export function UnavailablePanel({ title, cause }: { title: string; cause?: string }) {
  return (
    <div role="alert" className="mt-4 max-w-[38rem] rounded-[10px] border border-caution bg-paper-raised p-5">
      <h3 className="m-0 text-[0.8rem] font-semibold uppercase tracking-[0.14em] text-caution">{title}</h3>
      <p className="mb-0 mt-2.5 leading-relaxed">
        {cause ?? "The campaign API could not be reached from this hosted site."} Executing a campaign
        needs the local runner: it spawns a local chain for the reference targets, and a live diana
        campaign needs a funded testnet account. This hosted site serves the campaigns already recorded —
        it cannot start new ones.
      </p>
      <p className="mb-0 mt-3 leading-relaxed">
        To run one yourself, follow the{" "}
        <a
          href="https://github.com/arinze116/qoregauntlet#reproduce--with-expected-output"
          className="u-draw font-medium text-ink"
          target="_blank"
          rel="noreferrer"
        >
          reproduce steps in the README
        </a>{" "}
        or read{" "}
        <Link href="/methodology" className="u-draw font-medium text-ink">
          how campaigns execute
        </Link>
        . The recorded verdicts are on the{" "}
        <Link href="/leaderboard" className="u-draw font-medium text-ink">
          leaderboard
        </Link>
        .
      </p>
    </div>
  );
}
