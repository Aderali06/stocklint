import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cpSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { HTML_REPORT_FILENAME } from "../src/core/check.js";
import { batchSignature, watchBatch } from "../src/core/watch.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function copyValid() {
  const dir = mkdtempSync(join(tmpdir(), "stocklint-watch-"));
  cpSync(join(root, "examples", "valid"), dir, { recursive: true });
  return dir;
}

async function waitFor(predicate, timeoutMs = 5000) {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) throw new Error("timed out waiting");
    await sleep(25);
  }
}

test("batchSignature changes with files and ignores the HTML report", () => {
  const dir = copyValid();
  const before = batchSignature({ dir });
  writeFileSync(join(dir, HTML_REPORT_FILENAME), "<html></html>");
  assert.equal(batchSignature({ dir }), before);
  writeFileSync(join(dir, "extra.svg"), "<svg/>");
  assert.notEqual(batchSignature({ dir }), before);
});

test("watchBatch calls onChange once per burst of changes", async () => {
  const dir = copyValid();
  let calls = 0;
  const stop = watchBatch({ dir, debounceMs: 100, onChange: () => { calls += 1; } });
  try {
    await sleep(100);
    writeFileSync(join(dir, "a.svg"), "<svg/>");
    writeFileSync(join(dir, "b.svg"), "<svg/>");
    writeFileSync(join(dir, "metadata.csv"), "Filename,Title,Keywords,Category,Releases\n");
    await waitFor(() => calls >= 1);
    await sleep(300);
    assert.equal(calls, 1);
  } finally {
    stop();
  }
});

test("watchBatch does not fire for the HTML report or after stop()", async () => {
  const dir = copyValid();
  let calls = 0;
  const stop = watchBatch({ dir, debounceMs: 50, onChange: () => { calls += 1; } });
  await sleep(100);
  writeFileSync(join(dir, HTML_REPORT_FILENAME), "<html></html>");
  await sleep(300);
  assert.equal(calls, 0);
  stop();
  writeFileSync(join(dir, "late.svg"), "<svg/>");
  await sleep(300);
  assert.equal(calls, 0);
});

test("CLI --watch re-runs the check when the batch changes", async () => {
  const dir = copyValid();
  const child = spawn("node", [join(root, "bin", "stocklint.js"), "check", dir, "--platform", "adobe-stock", "--watch"]);
  let out = "";
  child.stdout.on("data", (d) => { out += d; });
  child.stderr.on("data", (d) => { out += d; });
  try {
    await waitFor(() => out.includes("Watching"));
    assert.match(out, /No findings/);
    writeFileSync(join(dir, "metadata.csv"), `Filename,Title,Keywords,Category,Releases\nsun-icon.svg,${"x".repeat(250)},"sun,icon,flat",8,\n`);
    await waitFor(() => out.includes("Change detected") && /title-too-long/.test(out));
  } finally {
    child.kill();
  }
});
