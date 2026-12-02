"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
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

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="qg-icon-button"
    >
      <Sun size={18} strokeWidth={1.75} aria-hidden className="hidden dark:block" />
      <Moon size={18} strokeWidth={1.75} aria-hidden className="dark:hidden" />
    </button>
  );
}
