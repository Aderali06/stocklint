import { existsSync, readdirSync, statSync, watch } from "node:fs";
import { join, resolve, sep } from "node:path";
import { HTML_REPORT_FILENAME } from "./check.js";

// Everything a re-check depends on, as one string: name, size and mtime of
// each file (the HTML report excluded, so writing it never triggers a run).
export function batchSignature({ dir, recursive = false, csvPath = null }) {
  const parts = [];
  const walk = (current, prefix) => {
    let entries;
    try { entries = readdirSync(current, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      if (entry.name.startsWith(".")) continue;
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      const full = join(current, entry.name);
      if (entry.isDirectory()) { if (recursive) walk(full, rel); continue; }
      if (!entry.isFile() || entry.name.toLowerCase() === HTML_REPORT_FILENAME) continue;
      try {
        const s = statSync(full);
        parts.push(`${rel}\t${s.size}\t${s.mtimeMs}`);
      } catch { /* removed between readdir and stat */ }
    }
  };
  walk(dir, "");
  if (csvPath) {
    const csv = existsSync(csvPath) ? csvPath : join(dir, csvPath);
    try { const s = statSync(csv); parts.push(`csv:${resolve(csv)}\t${s.size}\t${s.mtimeMs}`); } catch { parts.push("csv:missing"); }
  }
  return parts.sort().join("\n");
}

// Calls onChange once per burst of changes in the batch folder (and the
// --csv file, when it lives elsewhere). Returns a function that stops it.
export function watchBatch({ dir, recursive = false, csvPath = null, debounceMs = 300, onChange, onError = () => {} }) {
  const watchers = [];
  let last = batchSignature({ dir, recursive, csvPath });
  let timer = null;
  let closed = false;

  const settle = () => {
    timer = null;
    if (closed) return;
    const next = batchSignature({ dir, recursive, csvPath });
    if (next === last) return;
    last = next;
    try { onChange(); } catch (err) { onError(err); }
  };
  const poke = () => {
    if (closed) return;
    clearTimeout(timer);
    timer = setTimeout(settle, debounceMs);
  };

  try {
    watchers.push(watch(dir, { recursive }, poke));
  } catch (err) {
    if (recursive && err.code === "ERR_FEATURE_UNAVAILABLE_ON_PLATFORM") {
      throw new Error("--watch with --recursive needs Node.js 20 or newer on this platform");
    }
    throw err;
  }
  if (csvPath && existsSync(csvPath) && !resolve(csvPath).startsWith(resolve(dir) + sep)) {
    watchers.push(watch(csvPath, poke));
  }
  for (const w of watchers) w.on("error", onError);

  return () => {
    closed = true;
    clearTimeout(timer);
    for (const w of watchers) w.close();
  };
}
