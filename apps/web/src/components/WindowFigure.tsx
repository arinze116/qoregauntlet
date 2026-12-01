/**
 * Figure: the EVM-window gap (design.md v2 §6). Geometry only — three lanes
 * showing where the chain's hybrid guarantee stops and the contract's own
 * authorisation begins. Colours come from the design tokens so the figure
 * follows both themes; all labels are the product's documented facts.
 */
export function WindowFigure() {
  const ink = { fill: "var(--ink)" } as const;
  const ink2 = { fill: "var(--ink-2)" } as const;
  const lineStrong = { stroke: "var(--line-strong)" } as const;
  return (
    <figure className="m-0">
      <svg viewBox="0 0 720 236" className="w-full" role="img" aria-label="Diagram: the Native lane requires a hybrid ML-DSA-87 and classical signature. Inside an open EVM authorisation window, transactions are signed with the classical key alone, so a contract that authorises by msg.sender is exactly as strong as its classical key.">
        {/* Lane 1 — Native */}
        <rect x="8" y="14" width="704" height="56" fill="none" style={lineStrong} />
        <text x="24" y="38" fontFamily="Archivo, sans-serif" fontSize="12" fontWeight="600" letterSpacing="1.5" style={ink}>NATIVE LANE</text>
        <text x="24" y="58" fontFamily="Spline Sans Mono, monospace" fontSize="11.5" style={ink2}>every transaction hybrid-signed — ML-DSA-87 + classical</text>
        <rect x="592" y="30" width="104" height="24" style={{ fill: "var(--held)" }} />
        <text x="644" y="46" textAnchor="middle" fontFamily="Spline Sans Mono, monospace" fontSize="11" fill="#F6F3EC">HELD</text>

        {/* Lane 2 — EVM window */}
        <rect x="8" y="90" width="704" height="56" style={{ fill: "var(--breach)", fillOpacity: 0.05, stroke: "var(--breach)" }} strokeDasharray="5 4" />
        <text x="24" y="114" fontFamily="Archivo, sans-serif" fontSize="12" fontWeight="600" letterSpacing="1.5" style={ink}>EVM WINDOW</text>
        <text x="24" y="134" fontFamily="Spline Sans Mono, monospace" fontSize="11.5" style={ink2}>inside an open window — classical key alone</text>
        <rect x="592" y="106" width="104" height="24" style={{ fill: "var(--breach)" }} />
        <text x="644" y="122" textAnchor="middle" fontFamily="Spline Sans Mono, monospace" fontSize="11" fill="#F6F3EC">EXPOSED</text>

        {/* Lane 3 — Contract */}
        <rect x="8" y="166" width="704" height="56" fill="none" style={lineStrong} />
        <text x="24" y="190" fontFamily="Archivo, sans-serif" fontSize="12" fontWeight="600" letterSpacing="1.5" style={ink}>THE CONTRACT</text>
        <text x="24" y="210" fontFamily="Spline Sans Mono, monospace" fontSize="11.5" style={ink2}>authorises by msg.sender — inherits the window's strength, not the chain's</text>
      </svg>
      <figcaption className="mt-2 font-mono text-[0.75rem] leading-relaxed text-ink-3">
        Fig. — Where the guarantee stops. QoreChain enforces hybrid signing on the Native lane; a contract
        that trusts msg.sender inside an EVM window is exactly as strong as its classical key.
      </figcaption>
    </figure>
  );
}
