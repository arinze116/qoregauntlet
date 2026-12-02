"use client";

import { useState } from "react";
import { Check, Copy, TriangleAlert } from "lucide-react";

export function CopyButton({ value, label }: { value: string; label?: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }
  const Icon = status === "copied" ? Check : status === "failed" ? TriangleAlert : Copy;
  return (
    <>
      <button type="button" onClick={copy} aria-label={label ?? "Copy value"} title={status === "copied" ? "Copied" : status === "failed" ? "Clipboard unavailable" : "Copy"} className="qg-icon-button">
        <Icon size={16} strokeWidth={1.75} aria-hidden className={status === "copied" ? "text-held" : status === "failed" ? "text-caution" : "text-ink-3"} />
      </button>
      <span className="sr-only" role="status">{status === "copied" ? "Copied to clipboard" : status === "failed" ? "Clipboard unavailable. Select the text to copy it manually." : ""}</span>
    </>
  );
}
