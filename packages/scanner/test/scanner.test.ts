import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { scanTarget, type AbiItem } from "../src/index.js";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "..", "..", "..");

function loadAbi(name: string): AbiItem[] {
  return JSON.parse(readFileSync(join(here, "fixtures", `${name}.abi.json`), "utf8")) as AbiItem[];
}

function loadSource(...relPaths: string[]): string {
  return relPaths.map((p) => readFileSync(join(repoRoot, p), "utf8")).join("\n");
}

function entry(map: ReturnType<typeof scanTarget>, name: string) {
  const e = map.entries.find((x) => x.name === name);
  if (!e) throw new Error(`no surface entry for ${name}`);
  return e;
}

describe("VulnerableVault fixture — planted holes classified", () => {
  const map = scanTarget({
    abi: loadAbi("VulnerableVault"),
    source: loadSource("contracts/src/targets/VulnerableVault.sol"),
  });

  it("H1: withdraw is ROLE_CLASSICAL with A1 planned", () => {
    const e = entry(map, "withdraw");
    expect(e.classification).toBe("ROLE_CLASSICAL");
    expect(e.plannedAttacks).toContain("A1");
    expect(map.findings.some((f) => f.rule === "S1" && f.functionName === "withdraw")).toBe(true);
  });

  it("H2: setOwner is ROLE_CLASSICAL with A2 planned", () => {
    const e = entry(map, "setOwner");
    expect(e.classification).toBe("ROLE_CLASSICAL");
    expect(e.plannedAttacks).toContain("A2");
  });

  it("H5: pause is ROLE_CLASSICAL with A11 planned", () => {
    const e = entry(map, "pause");
    expect(e.classification).toBe("ROLE_CLASSICAL");
    expect(e.plannedAttacks).toContain("A11");
  });

  it("H3: withdrawWithPQ is nominally PQ_GATED but its digest misses bindings (S2) and A6/A8 are planned", () => {
    const e = entry(map, "withdrawWithPQ");
    expect(e.classification).toBe("PQ_GATED");
    expect(e.plannedAttacks).toContain("A6");
    expect(e.plannedAttacks).toContain("A8");
    const s2 = map.findings.filter((f) => f.rule === "S2" && f.functionName === "withdrawWithPQ");
    // nonce, deadline, chain, contract and domain are all unbound.
    expect(s2.length).toBe(5);
  });

  it("H4: fail-open verification is a Critical S3 finding", () => {
    const s3 = map.findings.filter((f) => f.rule === "S3");
    expect(s3.length).toBe(1);
    expect(s3[0].severity).toBe("Critical");
  });

  it("deposit is a benign WINDOW_ONLY entry with no finding", () => {
    const e = entry(map, "deposit");
    expect(e.classification).toBe("WINDOW_ONLY");
    expect(map.findings.some((f) => f.functionName === "deposit")).toBe(false);
  });
});

describe("HardenedVault fixture — Fix Kit surface is clean", () => {
  const map = scanTarget({
    abi: loadAbi("HardenedVault"),
    source: loadSource("contracts/src/fixkit/PQVault.sol", "contracts/src/fixkit/PQGuard.sol"),
  });

  it.each(["withdraw", "queueWithdrawal", "executeWithdrawal", "setOwner", "setGuardian", "freeze", "unfreeze"])(
    "%s is PQ_GATED",
    (name) => {
      expect(entry(map, name).classification).toBe("PQ_GATED");
    },
  );

  it("produces no S1, S2 or S3 findings", () => {
    expect(map.findings.filter((f) => ["S1", "S2", "S3"].includes(f.rule))).toEqual([]);
  });

  it("view functions are READ_ONLY", () => {
    expect(entry(map, "instantRemainingToday").classification).toBe("READ_ONLY");
    expect(entry(map, "owner").classification).toBe("READ_ONLY");
  });
});

describe("individual rules on synthetic ABIs", () => {
  it("S1: unguarded mint is UNGUARDED with A4 planned", () => {
    const map = scanTarget({
      abi: [{ type: "function", name: "mint", stateMutability: "nonpayable", inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }] }],
    });
    const e = entry(map, "mint");
    expect(e.classification).toBe("UNGUARDED");
    expect(e.plannedAttacks).toContain("A4");
  });

  it("S4: approve is flagged with A5 planned", () => {
    const map = scanTarget({
      abi: [{ type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }] }],
    });
    expect(entry(map, "approve").rulesFired).toContain("S4");
    expect(entry(map, "approve").plannedAttacks).toContain("A5");
    expect(map.findings.some((f) => f.rule === "S4")).toBe(true);
  });

  it("S5: unscoped open window and oversized headroom are findings", () => {
    const map = scanTarget({
      abi: [],
      windows: [{ address: "0xabc", open: true, scoped: false, valueHeadroomWei: 10n }],
      contractBalanceWei: 5n,
    });
    expect(map.findings.filter((f) => f.rule === "S5").length).toBe(2);
  });

  it("S6: unregistered controller is Critical; unproven possession is Medium", () => {
    const map = scanTarget({
      abi: [],
      controllers: [
        { address: "0x1", keyRegistered: false },
        { address: "0x2", keyRegistered: true, possessionProven: false },
      ],
    });
    const s6 = map.findings.filter((f) => f.rule === "S6");
    expect(s6.length).toBe(2);
    expect(s6[0].severity).toBe("Critical");
    expect(s6[1].severity).toBe("Medium");
  });
});
