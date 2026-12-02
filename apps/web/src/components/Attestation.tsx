import { ArrowUpRight, BadgeCheck } from "lucide-react";
import type { RunAttestation } from "@/lib/api";
import { explorerAddress, explorerTx, explorerTxNative } from "@/lib/format";
import { CopyButton } from "./CopyButton";

function EvidenceField({ label, value, href }: { label: string; value?: string; href?: string }) {
  return (
    <div className="min-w-0 px-4 py-2.5 sm:px-5">
      <dt className="text-xs font-semibold text-ink-3">{label}</dt>
      <dd className="flex items-center gap-1">
        {value ? <>
          {href ? <a href={href} target="_blank" rel="noreferrer" className="u-draw break-all font-mono text-xs text-ink">{value}<ArrowUpRight size={13} className="ml-1 inline text-ink-3" aria-hidden /></a> : <code className="break-all text-xs">{value}</code>}
          <CopyButton value={value} label={`Copy ${label}`} />
        </> : <span className="py-2 text-xs text-ink-3">Not recorded</span>}
      </dd>
    </div>
  );
}

export function Attestation({ attestation, reportHash, environment }: { attestation?: RunAttestation; reportHash: string; environment: string }) {
  if (environment === "LOCAL_ANVIL") {
    return <section className="panel panel-pad mt-6"><h2 className="text-lg font-semibold">Local record — no testnet attestation</h2><p className="mt-1 text-sm text-ink-2">This Local Anvil campaign is recorded in the platform store only. There is no Diana VerdictRegistry entry; its transaction hashes are local.</p></section>;
  }
  if (!attestation) {
    return <section className="panel panel-pad mt-6"><h2 className="text-lg font-semibold">Attestation unavailable</h2><p className="mt-1 text-sm text-ink-2">This report has no available on-chain record.</p></section>;
  }
  return (
    <section className="panel mt-6" aria-labelledby="attestation-title">
      <div className="border-b border-line px-4 py-3 sm:px-5">
        <h2 id="attestation-title" className="flex items-center gap-2 text-lg font-semibold"><BadgeCheck size={19} className="text-held" aria-hidden /> On-chain attestation</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-2">Recorded on Diana testnet and attested with the operator’s ML-DSA-87 signature. Switch the explorer to Testnet; it shows the native hash for each transaction.</p>
      </div>
      <dl className="grid gap-px bg-line [&>div]:bg-paper-raised sm:grid-cols-2">
        <EvidenceField label="VerdictRegistry address" value={attestation.registry} href={explorerAddress(attestation.registry)} />
        <EvidenceField label="Registry run ID" value={attestation.registryRunId} />
        <EvidenceField label="Record transaction · EVM hash" value={attestation.recordTx} href={explorerTx(attestation.recordTx)} />
        <EvidenceField label="Record transaction · native hash (explorer)" value={attestation.recordTxNative} href={attestation.recordTxNative && explorerTxNative(attestation.recordTxNative)} />
        <EvidenceField label="Attest transaction · EVM hash" value={attestation.attestTx} href={explorerTx(attestation.attestTx)} />
        <EvidenceField label="Attest transaction · native hash (explorer)" value={attestation.attestTxNative} href={attestation.attestTxNative && explorerTxNative(attestation.attestTxNative)} />
      </dl>
      <dl className="rounded-b-[.8125rem] border-t border-line bg-inset"><EvidenceField label="On-chain report hash (SHA-256)" value={`0x${reportHash}`} /></dl>
    </section>
  );
}
