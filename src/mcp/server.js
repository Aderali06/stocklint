import { createInterface } from "node:readline";
import { checkBatch } from "../core/check.js";
import { listProfiles, loadProfile } from "../core/profiles.js";
import { RULES } from "../core/rules.js";

// Minimal MCP server over stdio: newline-delimited JSON-RPC 2.0, no deps.
export const TOOLS = [
  {
    name: "stocklint_check",
    description: "Run StockLint preflight checks on a microstock batch folder and return findings as JSON.",
    inputSchema: {
      type: "object",
      properties: {
        dir: { type: "string", description: "Path to the batch folder" },
        platform: { type: "string", description: "Platform profile id: adobe-stock, shutterstock, vecteezy, miricanvas" },
        csv: { type: "string", description: "Optional path to the metadata CSV" },
        recursive: { type: "boolean", description: "Scan subfolders too" },
      },
      required: ["dir", "platform"],
    },
  },
  {
    name: "stocklint_platforms",
    description: "List StockLint platform profiles with their CSV headers, limits, sources and verification dates.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "stocklint_rules",
    description: "List StockLint rules, optionally with one platform profile in detail.",
    inputSchema: {
      type: "object",
      properties: { platform: { type: "string", description: "Optional platform profile id" } },
    },
  },
];

export function handleMessage(message) {
  const { id, method, params } = message || {};
  const reply = (result) => ({ jsonrpc: "2.0", id, result });
  const fail = (code, text) => ({ jsonrpc: "2.0", id, error: { code, message: text } });
  try {
    if (method === "initialize") {
      return reply({
        protocolVersion: params?.protocolVersion || "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "stocklint", version: "0.2.0" },
      });
    }
    if (method === "notifications/initialized" || method?.startsWith("notifications/")) return null;
    if (method === "ping") return reply({});
    if (method === "tools/list") return reply({ tools: TOOLS });
    if (method === "tools/call") {
      const name = params?.name;
      const args = params?.arguments || {};
      let payload;
      if (name === "stocklint_check") {
        payload = checkBatch({ dir: args.dir, platform: args.platform, csvPath: args.csv || null, recursive: Boolean(args.recursive) });
      } else if (name === "stocklint_platforms") {
        payload = listProfiles();
      } else if (name === "stocklint_rules") {
        payload = { platform: args.platform ? loadProfile(args.platform) : null, rules: RULES };
      } else {
        return fail(-32602, `Unknown tool: ${name}`);
      }
      return reply({ content: [{ type: "text", text: JSON.stringify(payload, null, 2) }] });
    }
    return fail(-32601, `Method not found: ${method}`);
  } catch (err) {
    if (id === undefined) return null;
    return reply({ content: [{ type: "text", text: `Error: ${err.message}` }], isError: true });
  }
}

export function runMcpServer(input = process.stdin, output = process.stdout) {
  const rl = createInterface({ input });
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let message;
    try { message = JSON.parse(trimmed); } catch { return; }
    const response = handleMessage(message);
    if (response) output.write(`${JSON.stringify(response)}\n`);
  });
  return new Promise((resolve) => rl.on("close", resolve));
}
