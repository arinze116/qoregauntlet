"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenText, Crosshair, Github, LayoutDashboard, Trophy, Wrench } from "lucide-react";
import { ChainStatus } from "./ChainStatus";
import { ThemeToggle } from "./ThemeToggle";

const ENTRIES = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, match: (p: string) => p === "/" || p.startsWith("/runs") || (p.startsWith("/targets") && p !== "/targets/new") },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy, match: (p: string) => p.startsWith("/leaderboard") },
  { href: "/fix-kit", label: "Fix Kit", icon: Wrench, match: (p: string) => p.startsWith("/fix-kit") },
  { href: "/methodology", label: "Methodology", icon: BookOpenText, match: (p: string) => p.startsWith("/methodology") },
];

/** The journal's index: a left rail on desktop, a masthead + index row on
 *  mobile (design.md v2 §4). The active entry carries a 3px ink bar. */
export function IndexRail() {
  const pathname = usePathname() ?? "/";
  return (
    <aside className="shrink-0 border-b border-line bg-paper-raised lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[17rem] lg:flex-col lg:border-b-0 lg:border-r">
      <div className="flex items-baseline justify-between gap-4 px-5 pt-5 lg:block lg:px-6 lg:pt-7">
        <Link href="/" className="text-ink no-underline" aria-label="QoreGauntlet — dashboard">
          <span className="font-display text-[1.45rem] italic leading-none">Qore</span>
          <span className="ml-1 align-baseline font-sans text-[1.05rem] font-bold tracking-[0.22em]">GAUNTLET</span>
        </Link>
        <div className="flex items-center gap-1 lg:hidden">
          <ChainStatus />
          <ThemeToggle />
        </div>
        <p className="mt-3 hidden max-w-[13rem] text-[0.8125rem] leading-relaxed text-ink-2 lg:block">
          A Q-Day attack simulator for QoreChain dApps. Twelve attacks, one stolen classical key, every hole
          evidenced.
        </p>
      </div>

      <nav aria-label="Index" className="flex gap-1 overflow-x-auto px-3 pb-3 pt-3 lg:flex-col lg:gap-0.5 lg:px-4 lg:pt-8">
        {ENTRIES.map((e) => {
          const active = e.match(pathname);
          const Icon = e.icon;
          return (
            <Link
              key={e.href}
              href={e.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-md px-3 py-2.5 text-[0.95rem] transition-colors duration-150 ${
                active ? "font-semibold text-ink" : "text-ink-2 hover:text-ink"
              }`}
            >
              <span
                aria-hidden
                className={`absolute bg-ink transition-all duration-200 ease-out max-lg:bottom-0.5 max-lg:left-3 max-lg:h-[3px] lg:left-0 lg:top-1/2 lg:h-5 lg:w-[3px] lg:-translate-y-1/2 ${
                  active ? "max-lg:w-6 lg:opacity-100" : "max-lg:w-0 lg:opacity-0"
                }`}
              />
              <Icon size={17} strokeWidth={1.75} aria-hidden />
              {e.label}
            </Link>
          );
        })}
        <Link
          href="/targets/new"
          aria-current={pathname === "/targets/new" ? "page" : undefined}
          className={`mt-1 flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-md border px-3 py-2.5 text-[0.95rem] transition-colors duration-150 lg:mt-4 ${
            pathname === "/targets/new"
              ? "border-ink font-semibold text-ink"
              : "border-line-strong text-ink-2 hover:border-ink hover:text-ink"
          }`}
        >
          <Crosshair size={17} strokeWidth={1.75} aria-hidden />
          Register a target
        </Link>
        <a
          href="https://github.com/arinze116/qoregauntlet"
          target="_blank"
          rel="noreferrer"
          className="mt-1 flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-md px-3 py-2.5 text-[0.95rem] text-ink-2 transition-colors duration-150 hover:text-ink lg:mt-0.5"
        >
          <Github size={17} strokeWidth={1.75} aria-hidden />
          GitHub
        </a>
      </nav>

      <div className="mt-auto hidden border-t border-line px-6 py-5 lg:block">
        <div className="flex items-center justify-between gap-2">
          <ChainStatus />
          <ThemeToggle />
        </div>
        <p className="mt-2 text-[0.75rem] leading-relaxed text-ink-3">
          Evidence journal — campaigns, grades and proofs, as recorded.
        </p>
      </div>
    </aside>
  );
}
