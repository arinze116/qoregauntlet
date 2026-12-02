"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Github, Plus, ShieldCheck } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";

const navigation = [
  { href: "/", label: "Dashboard" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/fix-kit", label: "Fix Kit" },
  { href: "/methodology", label: "Methodology" },
];

export function Header() {
  const pathname = usePathname();

  return (
    <header className="border-b border-line bg-paper-raised">
      <div className="shell grid grid-cols-[minmax(0,1fr)_auto] items-center lg:flex lg:min-h-17 lg:gap-x-6">
        <Link href="/" className="flex min-h-15 w-fit items-center gap-2.5 font-semibold tracking-[-.035em] lg:text-lg">
          <span className="grid size-8 place-items-center rounded-[7px] bg-action text-on-action">
            <ShieldCheck size={20} strokeWidth={1.75} aria-hidden />
          </span>
          QoreGauntlet
        </Link>
        <nav aria-label="Main navigation" className="order-last col-span-2 flex min-w-0 justify-between border-t border-line md:justify-start md:gap-4 lg:order-0 lg:flex-1 lg:gap-5 lg:border-0">
          {navigation.map(({ href, label }) => {
            const active = pathname === href || (href === "/" && /^\/(targets|runs)\/(?!new$)/.test(pathname));
            return (
              <Link key={href} href={href} aria-current={active ? (pathname === href ? "page" : "location") : undefined}
                className={`inline-flex min-h-11 items-center border-b-2 px-0.5 text-[.8125rem] font-medium transition-colors md:px-1 lg:min-h-17 ${active ? "border-held text-ink" : "border-transparent text-ink-3 hover:text-ink"}`}>
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
          <a href="https://github.com/arinze116/qoregauntlet" aria-label="QoreGauntlet on GitHub" title="GitHub" className="qg-icon-button hidden! sm:inline-flex!">
            <Github size={18} strokeWidth={1.75} aria-hidden />
          </a>
          <ThemeToggle />
          <Link href="/targets/new" aria-label="Register target" aria-current={pathname === "/targets/new" ? "page" : undefined} className="qg-button qg-button-primary whitespace-nowrap">
            <Plus size={16} aria-hidden className="hidden sm:block" /><span>Register<span className="hidden sm:inline"> target</span></span>
          </Link>
        </div>
      </div>
    </header>
  );
}
