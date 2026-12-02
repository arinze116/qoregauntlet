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
      <div className="shell grid grid-cols-[minmax(0,1fr)_auto] items-center lg:flex lg:min-h-16 lg:gap-x-10">
        <Link href="/" className="flex min-h-15 w-fit items-center gap-2 text-[.9375rem] font-semibold tracking-[-.035em]">
          <span className="grid size-7 place-items-center rounded-lg bg-action text-on-action">
            <ShieldCheck size={17} strokeWidth={1.75} aria-hidden />
          </span>
          QoreGauntlet
        </Link>
        <nav aria-label="Main navigation" className="order-last col-span-2 -mx-0.5 flex min-w-0 flex-wrap justify-between gap-x-1 border-t border-line sm:justify-start sm:gap-x-2 lg:order-0 lg:flex-1 lg:border-0">
          {navigation.map(({ href, label }) => {
            const active = pathname === href || (href === "/" && /^\/(targets|runs)\/(?!new$)/.test(pathname));
            return (
              <Link key={href} href={href} aria-current={active ? (pathname === href ? "page" : "location") : undefined}
                className="nav-link">
                <span>{label}</span>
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
