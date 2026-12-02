import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const base = process.env.QG_WEB_URL ?? "http://localhost:3020";
const data = process.env.QG_API_URL;
assert.ok(data, "QG_API_URL must point to the recorded campaign API used by the web server");
const out = fileURLToPath(new URL("./redesign-v3-shots/", import.meta.url));
await mkdir(out, { recursive: true });

async function read(path) {
  const response = await fetch(`${data}/api/v1${path}`);
  assert.ok(response.ok, `${path}: ${response.status}`);
  return response.json();
}

const { entries } = await read("/leaderboard");
const reference = entries.find((entry) => entry.kind === "reference-vulnerable" && entry.environment === "DIANA_TESTNET");
assert.ok(reference, "Recorded Diana baseline is required");
const [capabilities, baseline, localHistory] = await Promise.all([read("/capabilities"), read(`/runs/${reference.runId}/report`), read("/runs")]);
assert.equal(capabilities.campaigns, "read-only");
const local = localHistory.runs.find((run) => run.environment === "LOCAL_ANVIL" && run.status === "completed");
assert.ok(local, "Recorded Local Anvil campaign is required");

const routes = [
  ["dashboard", "/", /A stolen classical key must move 0 funds/],
  ["target", `/targets/${reference.targetId}`, /VulnerableVault/],
  ["register", "/targets/new", /Register a target/],
  ["report", `/runs/${reference.runId}`, /VulnerableVault/],
  ["leaderboard", "/leaderboard", /Leaderboard/],
  ["fix-kit", "/fix-kit", /Fix Kit/],
  ["methodology", "/methodology", /Methodology/],
];

const viewports = { 1440: 1000, 768: 960, 390: 844 };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const browserErrors = [];

function watch(page) {
  page.on("pageerror", (error) => browserErrors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") browserErrors.push(`${message.text()} (${message.location().url})`); });
}

async function goto(page, path) {
  const response = await page.goto(`${base}${path}`, { waitUntil: "load" });
  assert.ok(response?.ok(), `${path}: ${response?.status()}`);
  await page.evaluate(() => document.fonts.ready);
}

async function screenshot(page, name) {
  await page.screenshot({ path: `${out}${name}.png`, animations: "disabled" });
}

function contrast(foreground, background) {
  const luminance = (hex) => (hex.length === 4 ? [...hex.slice(1)].map((channel) => channel.repeat(2)).join("") : hex.slice(1)).match(/../g)
    .map((channel) => parseInt(channel, 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    .reduce((total, value, index) => total + value * [0.2126, 0.7152, 0.0722][index], 0);
  const values = [luminance(foreground), luminance(background)].sort((left, right) => right - left);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

try {
  for (const colorScheme of ["light", "dark"]) {
    for (const width of [1440, 768, 390]) {
      const page = await browser.newPage({ colorScheme, viewport: { width, height: viewports[width] }, deviceScaleFactor: 1, reducedMotion: "reduce" });
      watch(page);
      for (const [name, path, title] of width === 768 ? routes.slice(0, 1) : routes) {
        await goto(page, path);
        assert.match(await page.locator("h1").innerText(), title);
        assert.equal(await page.locator("html").evaluate((html) => html.classList.contains("dark")), colorScheme === "dark");
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `Page overflow: ${name} ${width} ${colorScheme}`);

        if (name === "dashboard") {
          await page.locator("time[datetime]").waitFor();
          const proof = page.getByRole("table", { name: "Attested Diana testnet comparison" });
          assert.match(await proof.innerText(), /VulnerableVault.*F.*0\.8 QOR.*1\.2 QOR/s);
          for (const name of ["HardenedVault", "PQVault", "VerdictRegistry"]) {
            assert.match(await proof.getByRole("row", { name: new RegExp(name) }).innerText(), /A\s+0 QOR/);
          }
          const proofBounds = await page.getByText("Attested on-chain in the Verdict Registry").boundingBox();
          assert.ok(proofBounds.y + proofBounds.height <= viewports[width], `Proof does not fit the initial ${width}px view`);
          const tokens = await page.evaluate(() => ["--ink", "--paper", "--paper-raised", "--inset"].map((name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()));
          const [ink, ...surfaces] = tokens;
          const ratio = Math.min(...surfaces.map((surface) => contrast(ink, surface)));
          assert.ok(ratio >= 7);
          if (width === 1440) console.log(`${colorScheme} minimum primary text contrast: ${ratio.toFixed(2)}:1`);
        }
        if (name === "leaderboard") {
          assert.ok(await page.getByRole("region", { name: "Ranked campaigns" }).evaluate((region) => region.scrollWidth === region.clientWidth), "Both value columns must fit without scrolling");
        }
        await screenshot(page, `${name}-${width}-${colorScheme}`);
      }
      await page.close();
    }
  }
  console.log("PASS 30 route/theme/viewport screenshots; no document overflow; all four verdicts above the fold");

  const context = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"], viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  watch(page);
  let writes = 0;
  await page.route("**/api/targets/**", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    writes++;
    await route.abort();
  });
  await goto(page, routes[1][1]);
  await page.getByRole("button", { name: "Run campaign" }).click();
  await page.getByRole("heading", { name: "New campaigns don't start from this hosted site" }).waitFor();
  assert.equal(writes, 0, "Read-only interaction must not send a run request");
  await screenshot(page, "target-read-only-1440-light");

  await goto(page, routes[3][1]);
  const attestation = page.getByRole("region", { name: "On-chain attestation" });
  const links = await attestation.getByRole("link").evaluateAll((nodes) => nodes.map((link) => link.getAttribute("href")));
  const recorded = baseline.run.attestation;
  assert.deepEqual(links, [
    `https://explore.qore.network/address/${recorded.registry}`,
    ...[recorded.recordTx, recorded.recordTxNative, recorded.attestTx, recorded.attestTxNative].map((hash) => `https://explore.qore.network/tx/${hash}`),
  ]);
  await attestation.getByRole("button", { name: "Copy Record transaction · native hash (explorer)" }).click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), recorded.recordTxNative);
  assert.ok(await page.locator("#findings").getByText("Scan basis:", { exact: true }).isVisible());
  assert.ok(await page.locator("#findings").getByRole("heading", { name: /Runtime outcome/ }).count());
  assert.equal(await page.locator("#outcomes tbody tr").count(), baseline.report.results.length);
  await page.getByRole("link", { name: "Attack outcomes", exact: true }).click();
  await screenshot(page, "report-outcomes-1440-light");
  await page.getByRole("link", { name: "Findings", exact: true }).click();
  await screenshot(page, "report-findings-1440-light");
  await goto(page, `/runs/${local.id}`);
  await page.getByRole("heading", { name: "Local record — no testnet attestation" }).waitFor();
  assert.match(await page.locator("main dl").first().innerText(), /ETH/);
  await screenshot(page, "report-local-1440-light");

  await goto(page, "/targets/new");
  await page.getByRole("radio", { name: /My own contract/ }).check();
  const submit = page.getByRole("button", { name: "Register target" });
  assert.ok(await submit.isDisabled());
  const address = page.getByLabel(/Contract address/);
  await address.fill("invalid");
  await address.blur();
  assert.equal(await address.getAttribute("aria-invalid"), "true");
  await page.locator("#addr-error").waitFor();
  await screenshot(page, "register-validation-1440-light");

  await goto(page, "/fix-kit");
  const sources = {
    "PQGuard.sol": "fixkit/PQGuard.sol",
    "QoreChainPQCAdapter.sol": "pqc/QoreChainPQCAdapter.sol",
    "PQVault.sol": "fixkit/PQVault.sol",
  };
  for (const [label, name] of Object.entries(sources)) {
    assert.equal(await page.locator(`pre[aria-label="${label} source code"] code`).textContent(), await readFile(new URL(`../contracts/src/${name}`, import.meta.url), "utf8"));
  }

  await page.clock.install();
  let chainOffline = false;
  await page.route("**/api/chain", (route) => chainOffline ? route.abort() : route.continue());
  await goto(page, "/");
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(":focus").innerText(), "Skip to content");
  await page.keyboard.press("Enter");
  assert.equal(await page.locator(":focus").getAttribute("id"), "main");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await page.reload();
  assert.equal(await page.locator("html").evaluate((html) => html.classList.contains("dark")), true);
  const readTime = page.locator("time[datetime]");
  await readTime.waitFor();
  const timestamp = await readTime.getAttribute("datetime");
  chainOffline = true;
  await page.clock.fastForward(45_000);
  await page.getByText("Stale", { exact: true }).waitFor();
  assert.equal(await readTime.getAttribute("datetime"), timestamp);
  await screenshot(page, "dashboard-stale-1440-dark");
  assert.equal(writes, 0);
  assert.deepEqual(browserErrors.filter((error) => !error.includes("net::ERR_FAILED") || !error.endsWith("/api/chain)")), []);
  console.log("PASS read-only (0 POSTs), dual hashes, clipboard, finding outcomes, local labels, form validation, source fidelity, keyboard, theme persistence and stale timestamp");
} finally {
  await browser.close();
}
