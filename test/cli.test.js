import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cli = (...args) => spawnSync("node", [join(root, "bin", "stocklint.js"), ...args], { encoding: "utf8" });

test("CLI --help and --version exit 0", () => {
  assert.equal(cli("--help").status, 0);
  assert.match(cli("--help").stdout, /stocklint check/);
  assert.equal(cli("--version").stdout.trim(), "0.2.0");
});

test("CLI check valid example exits 0, invalid exits 1", () => {
  const valid = cli("check", join(root, "examples", "valid"), "--platform", "adobe-stock");
  assert.equal(valid.status, 0, valid.stdout + valid.stderr);
  const invalid = cli("check", join(root, "examples", "invalid"), "--platform", "adobe-stock");
  assert.equal(invalid.status, 1);
  assert.match(invalid.stdout, /title-too-long/);
});

test("CLI json format is parseable", () => {
  const out = cli("check", join(root, "examples", "valid"), "--platform", "adobe-stock", "--format", "json");
  const parsed = JSON.parse(out.stdout);
  assert.equal(parsed.platform, "adobe-stock");
  assert.equal(parsed.ok, true);
});

test("CLI usage errors exit 2", () => {
  assert.equal(cli("check").status, 2);
  assert.equal(cli("check", root, "--platform", "nope").status, 2);
  assert.equal(cli("bogus").status, 2);
});

test("CLI platforms and rules list output", () => {
  assert.match(cli("platforms").stdout, /miricanvas/);
  assert.match(cli("rules", "--platform", "vecteezy").stdout, /csv-headers/);
});
