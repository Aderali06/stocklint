import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkBatch } from "./core/check.js";
import { listProfiles, loadProfile } from "./core/profiles.js";
import { RULES } from "./core/rules.js";
import { runMcpServer } from "./mcp/server.js";

const pkg = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "package.json"), "utf8"));

const HELP = `stocklint ${pkg.version}
Preflight checker for microstock submissions.

Usage:
  stocklint check <folder> --platform <id> [--csv <file>] [--format text|json] [--recursive]
  stocklint platforms [--format text|json]
  stocklint rules [--platform <id>] [--format text|json]
  stocklint mcp
  stocklint --help
  stocklint --version

Platforms: ${listProfiles().map((p) => p.id).join(", ")}

Exit codes: 0 = no errors, 1 = errors found, 2 = usage error.
StockLint is unofficial and not affiliated with any platform. Passing
StockLint does not guarantee acceptance.`;

export async function main(argv) {
  const [command, ...rest] = argv;
  try {
    if (!command || command === "--help" || command === "-h" || command === "help") {
      console.log(HELP);
      return command ? 0 : 2;
    }
    if (command === "--version" || command === "-v") { console.log(pkg.version); return 0; }
    if (command === "platforms") return platformsCommand(rest);
    if (command === "rules") return rulesCommand(rest);
    if (command === "mcp") { await runMcpServer(); return 0; }
    if (command === "check") return checkCommand(rest);
    console.error(`Unknown command: ${command}\n\n${HELP}`);
    return 2;
  } catch (err) {
    console.error(`stocklint: ${err.message}`);
    return 2;
  }
}

function parseFlags(args, allowed) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg.startsWith("--")) {
      const name = arg.slice(2);
      if (!allowed.includes(name)) throw new Error(`Unknown flag --${name}`);
      if (name === "recursive") flags.recursive = true;
      else { flags[name] = args[i + 1]; i += 1; if (flags[name] === undefined) throw new Error(`Flag --${name} needs a value`); }
    } else positional.push(arg);
  }
  return { positional, flags };
}

function checkCommand(args) {
  const { positional, flags } = parseFlags(args, ["platform", "csv", "format", "recursive"]);
  const dir = positional[0];
  if (!dir) throw new Error("check needs a folder: stocklint check <folder> --platform <id>");
  if (!flags.platform) throw new Error("check needs --platform <id>");
  const format = flags.format || "text";
  if (!["text", "json"].includes(format)) throw new Error("--format must be text or json");
  const result = checkBatch({ dir, platform: flags.platform, csvPath: flags.csv || null, recursive: Boolean(flags.recursive) });
  if (format === "json") console.log(JSON.stringify(result, null, 2));
  else console.log(formatText(result));
  return result.ok ? 0 : 1;
}

export function formatText(result) {
  const lines = [
    `StockLint: ${result.platformName} (${result.platform})`,
    `Folder: ${result.dir}  Files: ${result.filesChecked}  CSV rows: ${result.rowsChecked}`,
    "",
  ];
  if (!result.findings.length) lines.push("No findings. Batch looks clean.");
  for (const f of result.findings) {
    lines.push(`${f.severity.toUpperCase().padEnd(7)} ${f.file}  [${f.ruleId}] ${f.message}`);
    if (f.fix) lines.push(`        fix: ${f.fix}`);
  }
  lines.push("", `Summary: ${result.summary.errors} error(s), ${result.summary.warnings} warning(s), ${result.summary.infos} info.`);
  return lines.join("\n");
}

function platformsCommand(args) {
  const { flags } = parseFlags(args, ["format"]);
  const profiles = listProfiles();
  if (flags.format === "json") { console.log(JSON.stringify(profiles, null, 2)); return 0; }
  for (const p of profiles) {
    console.log(`${p.id.padEnd(14)} ${p.name}  (profile last verified ${p.lastVerified})`);
    console.log(`               CSV: ${p.csv.headers.join(",")}`);
    console.log(`               Files: ${p.files.extensions.join(", ")}`);
  }
  return 0;
}

function rulesCommand(args) {
  const { flags } = parseFlags(args, ["platform", "format"]);
  const profile = flags.platform ? loadProfile(flags.platform) : null;
  if (flags.format === "json") {
    console.log(JSON.stringify({ platform: profile, rules: RULES }, null, 2));
    return 0;
  }
  if (profile) {
    console.log(`${profile.name} profile, last verified ${profile.lastVerified}`);
    console.log(`CSV headers: ${profile.csv.headers.join(",")}`);
    console.log(`Title max: ${profile.metadata.titleMaxChars ?? "unverified"}  Keywords: ${profile.metadata.keywordsMin ?? "?"}-${profile.metadata.keywordsMax ?? "unverified"}`);
    for (const note of profile.notes || []) console.log(`note: ${note}`);
    for (const source of profile.sources || []) console.log(`source: ${source.label} ${source.url} (verified ${source.verified})`);
    console.log("");
  }
  for (const rule of RULES) console.log(`${rule.severity.padEnd(7)} ${rule.id.padEnd(24)} ${rule.description}`);
  return 0;
}
