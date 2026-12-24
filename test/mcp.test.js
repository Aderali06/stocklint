import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { handleMessage } from "../src/mcp/server.js";
import { listProfiles } from "../src/core/profiles.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("all profiles carry sources and verification dates", () => {
  const profiles = listProfiles();
  assert.deepEqual(profiles.map((p) => p.id), ["123rf", "adobe-stock", "alamy", "artgrid", "depositphotos", "dreamstime", "envato-elements", "freepik", "istock", "miricanvas", "motion-array", "pond5", "rawpixel", "shutterstock", "storyblocks", "vecteezy", "vectorstock", "wirestock"]);
  for (const p of profiles) {
    assert.ok(p.lastVerified, p.id);
    assert.ok(p.sources.length >= 1, p.id);
    for (const s of p.sources) assert.match(s.url, /^https:\/\//);
  }
});

test("MCP initialize and tools/list", () => {
  const init = handleMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
  assert.equal(init.result.serverInfo.name, "stocklint");
  const list = handleMessage({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  assert.deepEqual(list.result.tools.map((t) => t.name),
    ["stocklint_check", "stocklint_platforms", "stocklint_rules"]);
  assert.equal(handleMessage({ jsonrpc: "2.0", method: "notifications/initialized" }), null);
});

test("MCP tools/call check runs the same core", () => {
  const res = handleMessage({
    jsonrpc: "2.0", id: 3, method: "tools/call",
    params: { name: "stocklint_check", arguments: { dir: join(root, "examples", "valid"), platform: "adobe-stock" } },
  });
  const payload = JSON.parse(res.result.content[0].text);
  assert.equal(payload.ok, true);
});

test("MCP server smoke test over stdio", () => {
  const input = [
    JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
    JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
    JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
  ].join("\n") + "\n";
  const out = spawnSync("node", [join(root, "bin", "stocklint-mcp.js")], { input, encoding: "utf8", timeout: 10000 });
  assert.equal(out.status, 0, out.stderr);
  const lines = out.stdout.trim().split("\n").map((l) => JSON.parse(l));
  assert.equal(lines.length, 2);
  assert.equal(lines[1].result.tools.length, 3);
});
