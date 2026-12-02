import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const web = process.env.QG_WEB_URL ?? "http://localhost:3020";
const api = process.env.QG_API_URL;
assert.ok(api, "QG_API_URL must match the recorded campaign API used by the web server");
const out = fileURLToPath(new URL("./redesign-v4-shots/", import.meta.url));
await mkdir(out, { recursive: true });

async function read(path) {
  const response = await fetch(`${api}/api/v1${path}`);
  assert.ok(response.ok, `${path}: ${response.status}`);
  return response.json();
}

const [{ entries }, capabilities, { runs }] = await Promise.all([read("/leaderboard"), read("/capabilities"), read("/runs")]);
assert.equal(capabilities.campaigns, "read-only");
const diana = entries.find((entry) => entry.kind === "reference-vulnerable" && entry.environment === "DIANA_TESTNET");
const local = runs.find((run) => run.environment === "LOCAL_ANVIL" && run.status === "completed");
assert.ok(diana && local, "Both historical environments must be present");
const recorded = await read(`/runs/${diana.runId}/report`);
const routes = [
  ["dashboard", "/", /A stolen classical key must move 0 funds/],
  ["target", `/targets/${diana.targetId}`, /VulnerableVault/],
  ["register", "/targets/new", /Register a target/],
  ["report", `/runs/${diana.runId}`, /VulnerableVault/],
  ["leaderboard", "/leaderboard", /Leaderboard/],
  ["fix-kit", "/fix-kit", /Fix Kit/],
  ["methodology", "/methodology", /Methodology/],
];
const viewports = [[1440, 1000], [768, 960], [390, 844]];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const errors = [];
const posts = [];

async function openContext(options) {
  const context = await browser.newContext({ deviceScaleFactor: 1, reducedMotion: "reduce", ...options });
  await context.route("**/*", (route) => {
    if (route.request().method() !== "POST") return route.continue();
    posts.push(new URL(route.request().url()).pathname);
    return route.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(`${message.text()} (${message.location().url})`); });
  return [context, page];
}

async function goto(page, path, base = web) {
  const response = await page.goto(`${base}${path}`, { waitUntil: "load" });
  assert.ok(response?.ok(), `${path}: ${response?.status()}`);
  await page.evaluate(() => document.fonts.ready);
}

function screenshot(page, name) {
  return page.screenshot({ path: join(out, `${name}.png`), animations: "disabled" });
}

function contrast(foreground, background) {
  const luminance = (hex) => hex.slice(1).match(hex.length === 4 ? /./g : /../g)
    .map((channel) => channel.length === 1 ? channel.repeat(2) : channel)
    .map((channel) => parseInt(channel, 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    .reduce((total, value, index) => total + value * [0.2126, 0.7152, 0.0722][index], 0);
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((left, right) => right - left);
  return (lighter + 0.05) / (darker + 0.05);
}

async function inspectTokens(page, theme) {
  const tokens = await page.evaluate(() => {
    const styles = getComputedStyle(document.documentElement);
    return Object.fromEntries(["ink", "ink-2", "ink-3", "paper", "paper-raised", "inset", "held", "breach", "caution", "wash-held", "wash-breach", "wash-caution", "action", "on-action"].map((name) => [name, styles.getPropertyValue(`--${name}`).trim()]));
  });
  const surfaces = [tokens.paper, tokens["paper-raised"], tokens.inset];
  const primary = Math.min(...surfaces.map((surface) => contrast(tokens.ink, surface)));
  const other = Math.min(...surfaces.flatMap((surface) => ["ink-2", "ink-3", "held", "breach", "caution"].map((name) => contrast(tokens[name], surface))),
    ...["held", "breach", "caution"].map((name) => contrast(tokens[name], tokens[`wash-${name}`])));
  assert.ok(primary >= 7 && other >= 4.5 && contrast(tokens.action, tokens["on-action"]) >= 7, `${theme} contrast: primary ${primary}, secondary/state ${other}`);
  assert.ok(await page.evaluate(() => [...document.fonts].some((font) => font.family.replaceAll('"', "") === "Inter Variable" && font.status === "loaded")));
  console.log(`${theme}: minimum primary ${primary.toFixed(2)}:1, secondary/state ${other.toFixed(2)}:1; bundled Inter loaded`);
}

async function verifyChain(context, page) {
  try {
    const isChain = (response) => response.url() === `${web}/api/chain`;
    const firstPoll = page.waitForResponse(isChain);
    await goto(page, "/");
    const firstResponse = await firstPoll;
    const nextResponse = await page.waitForResponse(isChain, { timeout: 35_000 });
    const [first, next] = await Promise.all([firstResponse.json(), nextResponse.json()]);
    for (const response of [firstResponse, nextResponse]) assert.match(response.headers()["cache-control"], /no-store/);
    assert.equal(first.chainId, next.chainId);
    assert.ok(Date.parse(next.readAt) > Date.parse(first.readAt), "Chain reads must get a fresh timestamp");
    assert.ok(BigInt(next.height) > BigInt(first.height), "Diana height must advance over the polling interval");
    await page.locator(`time[datetime="${next.readAt}"]`).waitFor();
    assert.ok(await page.getByText(`Block ${next.height}`, { exact: true }).isVisible());
    console.log(`PASS advancing no-store browser polls: ${first.chainId} ${first.height} at ${first.readAt} → ${next.height} at ${next.readAt}`);
  } finally {
    await context.close();
  }
}

try {
  const [chainContext, chainPage] = await openContext({ viewport: { width: 1440, height: 1000 } });
  const chainCheck = verifyChain(chainContext, chainPage).then(() => null, (error) => error);
  for (const colorScheme of ["light", "dark"]) {
    for (const [width, height] of viewports) {
      const [context, page] = await openContext({ colorScheme, viewport: { width, height }, hasTouch: width === 390 });
      for (const [name, path, heading] of routes) {
        await goto(page, path);
        assert.match(await page.locator("h1").innerText(), heading);
        assert.equal(await page.locator("html").evaluate((element) => element.classList.contains("dark")), colorScheme === "dark");
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Document overflow: ${name} ${width} ${colorScheme}`);
        if (name === "dashboard") {
          await page.locator("time[datetime]").waitFor();
          const proof = page.getByRole("table", { name: "Attested Diana testnet comparison" });
          assert.equal(await proof.locator("tbody tr").count(), 4);
          assert.match(await proof.getByRole("row", { name: /VulnerableVault/ }).innerText(), /F\s+0\.8 QOR\s+1\.2 QOR/);
          for (const contract of ["HardenedVault", "PQVault", "VerdictRegistry"]) {
            assert.match(await proof.getByRole("row", { name: new RegExp(contract) }).innerText(), /A\s+0 QOR/);
          }
          const footnote = await page.getByText("Attested on-chain in the Verdict Registry").boundingBox();
          assert.ok(footnote.y + footnote.height <= height, `First view clips proof at ${width}`);
          if (width === 390) assert.ok(await page.locator("h1").evaluate((heading) => heading.clientHeight <= 4 * parseFloat(getComputedStyle(heading).lineHeight) + 1), "Mobile headline exceeds four lines");
          if (width === 1440) await inspectTokens(page, colorScheme);
          assert.ok(await page.getByRole("link", { name: "View source on GitHub" }).count());
          for (const link of await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link").all()) {
            const bounds = await link.boundingBox();
            assert.ok(bounds.height >= 44 && bounds.x >= 0 && bounds.x + bounds.width <= width);
          }
        }
        if (name === "leaderboard") {
          assert.match(await page.getByText("Ranking rule:", { exact: true }).locator("..").innerText(), /grade first.*value moved.*value at risk.*name/);
          assert.ok(await page.getByRole("region", { name: "Ranked campaigns" }).evaluate((region) => region.scrollWidth === region.clientWidth));
          assert.ok(await page.locator(".amount-col").evaluateAll((cells) => cells.filter((cell) => cell.textContent.length <= 9).every((cell) => {
            const text = document.createRange();
            text.selectNodeContents(cell);
            return text.getClientRects().length === 1;
          })), `Leaderboard amount wraps at ${width}`);
        }
        await screenshot(page, `${name}-${width}-${colorScheme}`);
      }
      await context.close();
    }
  }
  console.log("PASS 42 route × viewport × theme captures; no document overflow; dashboard proof above fold");

  const [context, page] = await openContext({ colorScheme: "light", viewport: { width: 1440, height: 1000 }, permissions: ["clipboard-read", "clipboard-write"] });
  await goto(page, routes[1][1]);
  await page.getByRole("button", { name: "Run campaign" }).click();
  await page.getByRole("heading", { name: "New campaigns don't start from this hosted site" }).waitFor();
  assert.deepEqual(posts, []);
  await screenshot(page, "target-read-only-1440-light");

  await goto(page, routes[3][1]);
  const attestation = page.getByRole("region", { name: "On-chain attestation" });
  const evidence = recorded.run.attestation;
  assert.ok(evidence);
  assert.match(await attestation.innerText(), new RegExp(evidence.registryRunId));
  assert.ok(await attestation.getByText(`0x${recorded.reportHash}`, { exact: true }).isVisible());
  const hashes = [evidence.recordTx, evidence.recordTxNative, evidence.attestTx, evidence.attestTxNative];
  const explorer = "https://explore.qore.network";
  assert.deepEqual(await attestation.getByRole("link").evaluateAll((links) => links.map((link) => [link.textContent, link.getAttribute("href")])), [
    [evidence.registry, `${explorer}/address/${evidence.registry}`],
    ...hashes.map((hash) => [hash, `${explorer}/tx/${hash}`]),
  ]);
  await attestation.getByRole("button", { name: "Copy Record transaction · native hash (explorer)" }).click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), evidence.recordTxNative);
  await page.setViewportSize({ width: 390, height: 844 });
  await attestation.evaluate((region) => region.scrollIntoView({ block: "start" }));
  assert.ok(await attestation.evaluate((region) => region.scrollWidth === region.clientWidth));
  await screenshot(page, "report-attestation-390-light");
  await page.setViewportSize({ width: 1440, height: 1000 });
  assert.ok(await page.locator("#findings").getByText("Scan basis:", { exact: true }).isVisible());
  assert.ok(await page.locator("#findings").getByRole("heading", { name: /Runtime outcome/ }).count());
  assert.equal(await page.locator("#outcomes tbody tr").count(), recorded.report.results.length);
  await page.getByRole("link", { name: "Attack outcomes", exact: true }).click();
  await screenshot(page, "report-outcomes-1440-light");
  await page.getByRole("link", { name: "Findings", exact: true }).click();
  await screenshot(page, "report-findings-1440-light");
  await goto(page, `/runs/${local.id}`);
  await page.getByRole("heading", { name: "Local record — no testnet attestation" }).waitFor();
  assert.match(await page.locator("main dl").first().innerText(), /ETH/);
  await screenshot(page, "report-local-1440-light");

  await page.setViewportSize({ width: 390, height: 844 });
  await goto(page, "/targets/new");
  await page.getByRole("radio", { name: /My own contract/ }).check();
  const submit = page.getByRole("button", { name: "Register target" });
  assert.ok(await submit.isDisabled());
  const address = page.getByLabel(/Contract address/);
  await address.fill("invalid");
  await address.blur();
  assert.equal(await address.getAttribute("aria-invalid"), "true");
  await page.locator("#addr-error").waitFor();
  await page.locator("#addr-error").scrollIntoViewIfNeeded();
  assert.ok(await submit.isDisabled());
  await screenshot(page, "register-validation-390-light");

  await goto(page, "/fix-kit");
  for (const [label, path] of [["PQGuard.sol", "fixkit/PQGuard.sol"], ["QoreChainPQCAdapter.sol", "pqc/QoreChainPQCAdapter.sol"], ["PQVault.sol", "fixkit/PQVault.sol"]]) {
    assert.equal(await page.locator(`pre[aria-label="${label} source code"] code`).textContent(), await readFile(new URL(`../contracts/src/${path}`, import.meta.url), "utf8"));
  }
  await page.locator('pre[aria-label="PQGuard.sol source code"]').scrollIntoViewIfNeeded();
  await screenshot(page, "fix-kit-code-390-light");

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.clock.install();
  let chainOffline = false;
  await page.route("**/api/chain", (route) => chainOffline ? route.abort() : route.continue());
  await goto(page, "/");
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(":focus").innerText(), "Skip to content");
  await screenshot(page, "dashboard-focus-1280-light");
  await page.keyboard.press("Enter");
  assert.equal(await page.locator(":focus").getAttribute("id"), "main");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await page.reload();
  assert.equal(await page.locator("html").evaluate((element) => element.classList.contains("dark")), true);
  const readTime = page.locator("time[datetime]");
  await readTime.waitFor();
  const timestamp = await readTime.getAttribute("datetime");
  chainOffline = true;
  await page.clock.fastForward(45_000);
  await page.getByText("Stale", { exact: true }).waitFor();
  assert.equal(await readTime.getAttribute("datetime"), timestamp);
  await screenshot(page, "dashboard-stale-1440-dark");
  await context.close();

  if (process.env.QG_EMPTY_WEB_URL) {
    const [offline, offlinePage] = await openContext({ colorScheme: "light", viewport: { width: 390, height: 844 } });
    await goto(offlinePage, "/", process.env.QG_EMPTY_WEB_URL);
    assert.ok(await offlinePage.getByText("No attested Diana results are available.", { exact: false }).isVisible());
    assert.equal(await offlinePage.getByRole("table").count(), 0);
    await screenshot(offlinePage, "dashboard-unavailable-390-light");
    await offline.close();
  }

  assert.deepEqual(posts, []);
  assert.deepEqual(errors.filter((error) => !error.includes("net::ERR_FAILED") || !error.endsWith("/api/chain)")), []);
  const chainError = await chainCheck;
  if (chainError) throw chainError;
  console.log("PASS hosted Run (0 POSTs), API-matched attestation and clipboard, outcomes, local label, form validation, exact bundled sources, keyboard, persisted theme and stale timestamp");
} finally {
  await browser.close();
}
