"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

/** Light/dark toggle (design.md v2 §4.2/§7). The initial class is applied
 *  before first paint by the inline script in the root layout; this button
 *  flips it and persists the choice in localStorage (`qg-theme`). */
export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    setMounted(true);
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("qg-theme", next ? "dark" : "light");
    } catch {
      /* storage unavailable — the class still applies for this session */
    }
  }

  const fade = (on: boolean) => ({
    opacity: on ? 1 : 0,
    transform: `scale(${on ? 1 : 0.25})`,
    filter: `blur(${on ? 0 : 4}px)`,
  });

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
      className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-ink-2 transition-colors duration-150 hover:text-ink active:scale-[0.96]"
    >
      <Sun size={18} strokeWidth={1.75} aria-hidden className="copy-icon absolute" style={fade(mounted && dark)} />
      <Moon size={18} strokeWidth={1.75} aria-hidden className="copy-icon absolute" style={fade(!mounted || !dark)} />
    </button>
  );
}
