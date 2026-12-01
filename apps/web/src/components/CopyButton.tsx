"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** Copy a hash/address to the clipboard. Icons cross-fade (opacity, scale,
 *  blur) rather than toggling visibility (make-interfaces-feel-better §7). */
export function CopyButton({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable — the value itself is printed beside the button */
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={label ?? `Copy ${value}`}
      title={copied ? "Copied" : "Copy"}
      className="relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-ink-3 transition-colors duration-150 hover:text-ink active:scale-[0.96]"
    >
      <Copy
        size={14}
        strokeWidth={1.75}
        aria-hidden
        className="copy-icon absolute"
        style={{
          opacity: copied ? 0 : 1,
          transform: `scale(${copied ? 0.25 : 1})`,
          filter: `blur(${copied ? 4 : 0}px)`,
        }}
      />
      <Check
        size={14}
        strokeWidth={1.75}
        aria-hidden
        className="copy-icon absolute text-held"
        style={{
          opacity: copied ? 1 : 0,
          transform: `scale(${copied ? 1 : 0.25})`,
          filter: `blur(${copied ? 0 : 4}px)`,
        }}
      />
    </button>
  );
}
