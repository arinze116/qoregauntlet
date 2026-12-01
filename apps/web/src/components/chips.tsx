export function StatusChip({ status }: { status: string }) {
  return <span className={`chip ${status.toLowerCase()}`}>{status.replace(/_/g, " ")}</span>;
}

export function GradeStamp({ letter }: { letter: string }) {
  return <span className={`grade-stamp grade-${letter}`}>{letter}</span>;
}

export function EnvLabel({ environment }: { environment: string }) {
  if (environment === "LOCAL_ANVIL") {
    return (
      <span className="chip error" title="This run executed against a local Anvil chain, not the QoreChain testnet">
        Local Anvil — not a testnet result
      </span>
    );
  }
  return <span className="chip completed">qorechain-diana testnet</span>;
}
