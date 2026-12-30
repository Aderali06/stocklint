import { lstatSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { HTML_REPORT_FILENAME, checkBatch } from "./core/check.js";
import { listProfiles, loadProfile } from "./core/profiles.js";
import { RULES } from "./core/rules.js";
import { watchBatch } from "./core/watch.js";
import { runMcpServer } from "./mcp/server.js";

const pkg = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "package.json"), "utf8"));

const HELP = `stocklint ${pkg.version}
Preflight checker for microstock submissions.

Usage:
  stocklint check <folder> --platform <id> [--csv <file>] [--format text|json|html] [--recursive] [--watch]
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
    if (command === "check") return await checkCommand(rest);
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
      if (name === "recursive" || name === "watch") flags[name] = true;
      else { flags[name] = args[i + 1]; i += 1; if (flags[name] === undefined) throw new Error(`Flag --${name} needs a value`); }
    } else positional.push(arg);
  }
  return { positional, flags };
}

function checkCommand(args) {
  const { positional, flags } = parseFlags(args, ["platform", "csv", "format", "recursive", "watch"]);
  const dir = positional[0];
  if (!dir) throw new Error("check needs a folder: stocklint check <folder> --platform <id>");
  if (!flags.platform) throw new Error("check needs --platform <id>");
  const format = flags.format || "text";
  if (!["text", "json", "html"].includes(format)) throw new Error("--format must be text, json or html");
  const options = { dir, platform: flags.platform, csvPath: flags.csv || null, recursive: Boolean(flags.recursive) };
  if (flags.watch) return watchCommand(options, format);
  return runCheck(options, format);
}

function runCheck(options, format) {
  const { dir } = options;
  const result = checkBatch(options);
  if (format === "json") console.log(JSON.stringify(result, null, 2));
  else if (format === "html") {
    const file = join(dir, HTML_REPORT_FILENAME);
    // Writing through a link would replace whatever it points at, and
    // listAssets() skips links, so a check could pass and then lose a file.
    let existing = null;
    try { existing = lstatSync(file); } catch (e) { if (e.code !== "ENOENT") throw e; }
    if (existing && existing.isSymbolicLink()) throw new Error(`Refusing to write the report through the symlink ${file}`);
    writeFileSync(file, formatHtml(result));
    console.log(`Wrote ${file}`);
  } else console.log(formatText(result));
  return result.ok ? 0 : 1;
}

// Re-runs the check whenever the batch changes, until Ctrl+C. Resolves with
// the exit code of the last run, so scripts still see whether it was clean.
function watchCommand(options, format) {
  const status = (message) => { if (format === "text") console.log(message); else console.error(message); };
  let code = runCheck(options, format);
  return new Promise((resolveExit) => {
    let stop = null;
    const finish = (exitCode) => {
      if (stop) stop();
      process.off("SIGINT", onSigint);
      resolveExit(exitCode);
    };
    const onSigint = () => finish(code);
    stop = watchBatch({
      dir: options.dir,
      recursive: options.recursive,
      csvPath: options.csvPath,
      onChange: () => {
        status(`\n[${new Date().toLocaleTimeString()}] Change detected, checking again.\n`);
        try { code = runCheck(options, format); } catch (err) { console.error(`stocklint: ${err.message}`); code = 2; }
      },
      onError: (err) => { console.error(`stocklint: ${err.message}`); finish(2); },
    });
    process.on("SIGINT", onSigint);
    status(`\nWatching ${options.dir} for changes. Press Ctrl+C to stop.`);
  });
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

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// One file, no script and no external asset, so it opens from an inbox or an
// artifact upload. The rows match formatText() so the two never disagree.
export function formatHtml(result) {
  const rows = result.findings.map((f) => `      <tr class="sev-${escapeHtml(f.severity)}">
        <td>${escapeHtml(f.severity)}</td>
        <td>${escapeHtml(f.file)}</td>
        <td><code>${escapeHtml(f.ruleId)}</code></td>
        <td>${escapeHtml(f.message)}${f.fix ? `<div class="fix">fix: ${escapeHtml(f.fix)}</div>` : ""}</td>
      </tr>`).join("\n");
  const body = rows || '      <tr><td colspan="4" class="clean">No findings. Batch looks clean.</td></tr>';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>StockLint: ${escapeHtml(result.platformName)}</title>
<style>
  body { font: 14px/1.5 system-ui, sans-serif; margin: 2rem; color: #1b1b1b; }
  h1 { font-size: 1.3rem; margin: 0 0 .25rem; }
  p.meta { color: #555; margin: 0 0 1rem; }
  table { border-collapse: collapse; width: 100%; }
  th, td { text-align: left; padding: .4rem .6rem; border-bottom: 1px solid #ddd; vertical-align: top; }
  tr.sev-error td:first-child { color: #b00020; font-weight: 600; }
  tr.sev-warning td:first-child { color: #8a5a00; font-weight: 600; }
  .fix { color: #555; font-size: .9em; }
  .clean { color: #0a6b2d; }
</style>
</head>
<body>
<h1>StockLint: ${escapeHtml(result.platformName)}</h1>
<p class="meta">Folder: ${escapeHtml(result.dir)} &middot; Files: ${result.filesChecked} &middot; CSV rows: ${result.rowsChecked} &middot; ${result.summary.errors} error(s), ${result.summary.warnings} warning(s), ${result.summary.infos} info</p>
<table>
  <thead><tr><th>Severity</th><th>File</th><th>Rule</th><th>Message</th></tr></thead>
  <tbody>
${body}
  </tbody>
</table>
</body>
</html>
`;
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
    const titleCap = profile.metadata.titleMaxCharsExtensions
      ? `${profile.metadata.titleMaxChars} (${profile.metadata.titleMaxCharsExtensions.join(", ")} only)`
      : profile.metadata.titleMaxChars ?? "unverified";
    console.log(`Title max: ${titleCap}  Keywords: ${profile.metadata.keywordsMin ?? "?"}-${profile.metadata.keywordsMax ?? "unverified"}`);
    for (const note of profile.notes || []) console.log(`note: ${note}`);
    for (const source of profile.sources || []) console.log(`source: ${source.label} ${source.url} (verified ${source.verified})`);
    console.log("");
  }
  for (const rule of RULES) console.log(`${rule.severity.padEnd(7)} ${rule.id.padEnd(24)} ${rule.description}`);
  return 0;
}
