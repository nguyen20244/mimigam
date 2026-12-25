import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const evidenceDir = path.resolve("docs/evidence");
fs.mkdirSync(evidenceDir, { recursive: true });

let browser;
try {
  browser = await chromium.launch({ headless: true, channel: "msedge" });
} catch {
  browser = await chromium.launch({ headless: true });
}
const errors = [];

try {
  // 1. Verify OBS Stream View (clean, no overlay)
  const pageObs = await browser.newPage({ viewport: { width: 540, height: 960 } });
  pageObs.on("pageerror", (err) => errors.push(`OBS pageerror: ${err.message}`));
  pageObs.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`OBS console.error: ${msg.text()}`);
  });

  await pageObs.goto("http://127.0.0.1:5173/?obs=1", { waitUntil: "networkidle" });
  await pageObs.waitForTimeout(3500);

  const obsMetrics = await pageObs.evaluate(() => {
    const dv = window.__DRAGONVERSE__;
    const snap = dv?.getSnapshot();
    return {
      fps: dv?.getFps() ?? 0,
      dragons: snap?.dragons?.length ?? 0,
      phase: snap?.phase?.name ?? "unknown",
      cycle: snap?.cycleNumber ?? 0,
    };
  });

  await pageObs.screenshot({ path: path.join(evidenceDir, "stage1-obs-clean.png") });
  await pageObs.close();

  // 2. Verify Safe-Zone Overlay Preview View
  const pageOverlay = await browser.newPage({ viewport: { width: 540, height: 960 } });
  pageOverlay.on("pageerror", (err) => errors.push(`Overlay pageerror: ${err.message}`));
  await pageOverlay.goto("http://127.0.0.1:5173/?preview=1&overlay=1", { waitUntil: "networkidle" });
  await pageOverlay.waitForTimeout(2000);
  await pageOverlay.screenshot({ path: path.join(evidenceDir, "stage1-safezone-overlay.png") });
  await pageOverlay.close();

  // 3. Verify Dashboard
  const pageDash = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  pageDash.on("pageerror", (err) => errors.push(`Dashboard pageerror: ${err.message}`));
  await pageDash.goto("http://127.0.0.1:5174/", { waitUntil: "networkidle" });
  await pageDash.waitForTimeout(2000);
  await pageDash.screenshot({ path: path.join(evidenceDir, "stage1-dashboard.png") });
  await pageDash.close();

  console.log(JSON.stringify({ obsMetrics, errors }, null, 2));
  if (errors.length > 0) process.exitCode = 1;
} finally {
  await browser.close();
}
