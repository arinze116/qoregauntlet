import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { TargetForm } from "@/components/TargetForm";
import { fetchCapabilities } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function NewTarget() {
  const capabilities = await fetchCapabilities();
  return (
    <div className="shell pt-6 md:pt-8">
      <Link href="/" className="u-draw mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-ink-2"><ArrowLeft size={16} aria-hidden /> Dashboard</Link>
      <header className="page-header">
        <p className="eyebrow mb-2">Contract targets</p>
        <h1 className="page-title">Register a target</h1>
        <p className="page-intro">Choose a pre-authorised reference contract or register a Diana testnet contract that you control.</p>
      </header>
      <div className="grid max-w-[60rem] items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="panel panel-pad">
          {capabilities ? (
            <TargetForm targetsReadOnly={capabilities.targets === "read-only"} />
          ) : (
            <p className="text-sm text-caution">Registration controls are unavailable. The API could not confirm whether this deployment can keep a registered target.</p>
          )}
        </div>
        <aside className="panel panel-pad">
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight"><ShieldCheck size={18} className="text-ink-3" aria-hidden /> Before you register</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-2">
            <li>Only register contracts whose controller authorises the test.</li>
            <li>Use a testnet address and the registration signature for your own contract. Never paste a private key.</li>
            <li>Registration does not start a campaign.</li>
          </ul>
          <Link href="/methodology" className="u-draw mt-3 inline-flex min-h-11 items-center text-sm font-medium">Read the methodology</Link>
        </aside>
      </div>
    </div>
  );
}
