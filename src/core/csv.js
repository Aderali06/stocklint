// Minimal RFC 4180 style CSV parser: quoted fields, embedded commas,
// embedded newlines, escaped quotes ("") and a leading UTF-8 BOM.
export function parseCsv(text) {
  if (typeof text !== "string") throw new TypeError("parseCsv expects a string");
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  let i = 0;
  const pushField = () => { row.push(field); field = ""; };
  const pushRow = () => { pushField(); rows.push(row); row = []; };
  while (i < src.length) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i += 2; continue; }
        inQuotes = false; i += 1; continue;
      }
      field += ch; i += 1; continue;
    }
    if (ch === '"' && field === "") { inQuotes = true; i += 1; continue; }
    if (ch === ",") { pushField(); i += 1; continue; }
    if (ch === "\r") { if (src[i + 1] === "\n") i += 1; pushRow(); i += 1; continue; }
    if (ch === "\n") { pushRow(); i += 1; continue; }
    field += ch; i += 1;
  }
  if (inQuotes) throw new Error("Unterminated quoted field in CSV");
  if (field !== "" || row.length > 0) pushRow();
  // Drop fully empty trailing rows produced by a final newline.
  while (rows.length && rows[rows.length - 1].every((c) => c.trim() === "")) rows.pop();
  return rows;
}

export function csvToObjects(rows) {
  if (!rows.length) return { headers: [], records: [] };
  const headers = rows[0].map((h) => h.trim());
  const records = rows.slice(1).map((cells, idx) => {
    const record = { __line: idx + 2 };
    headers.forEach((h, j) => { record[h] = (cells[j] ?? "").trim(); });
    record.__cells = cells;
    return record;
  });
  return { headers, records };
}
