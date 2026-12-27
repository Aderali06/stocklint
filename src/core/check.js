import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { csvToObjects, parseCsv } from "./csv.js";
import { imageSize, jpegHasExifGps } from "./image.js";
import { pngAlphaMargin } from "./png-alpha.js";
import { loadProfile } from "./profiles.js";

// The name `--format html` writes at the batch root. Discovery skips it, so a
// second run does not report the report as an unexpected asset.
export const HTML_REPORT_FILENAME = "report.html";

const VIDEO_EXTS = new Set([".mov", ".mp4", ".mpg", ".mpeg", ".avi", ".webm"]);
const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg", ".eps", ".epsf"]);

export function checkBatch({ dir, platform, csvPath = null, recursive = false }) {
  const profile = typeof platform === "string" ? loadProfile(platform) : platform;
  if (!dir || !existsSync(dir) || !statSync(dir).isDirectory()) {
    throw new Error(`Folder not found: ${dir}`);
  }
  const findings = [];
  const add = (ruleId, severity, file, message, measured = null, fix = null) => {
    findings.push({ ruleId, severity, file, message, measured, fix });
  };

  const assets = listAssets(dir, recursive);
  const assetByKey = new Map();
  for (const asset of assets) {
    assetByKey.set(asset.name.toLowerCase(), asset);
    assetByKey.set(stripExt(asset.name).toLowerCase(), asset);
  }

  const resolvedCsv = resolveCsv(dir, csvPath);
  let records = [];
  if (!resolvedCsv) {
    add("csv-missing", "error", csvPath || dir,
      csvPath ? `Metadata CSV not found: ${csvPath}` : "No metadata CSV found in the folder. Pass --csv <file>.",
      null, "Add a metadata CSV or pass --csv with its path.");
  } else {
    records = checkCsv(resolvedCsv, profile, assetByKey, add);
  }

  const referenced = new Set();
  for (const record of records) {
    const name = record[profile.csv.filenameField] || "";
    const asset = assetByKey.get(name.toLowerCase()) || assetByKey.get(stripExt(name).toLowerCase());
    if (asset) referenced.add(asset.path);
  }
  for (const asset of assets) {
    if (records.length && !referenced.has(asset.path)) {
      add("file-extra", "warning", asset.name,
        "File has no row in the metadata CSV.", null,
        "Add a CSV row for this file or remove it from the batch folder.");
    }
  }

  checkFiles(assets, profile, add);

  const summary = { errors: 0, warnings: 0, infos: 0 };
  for (const f of findings) {
    if (f.severity === "error") summary.errors += 1;
    else if (f.severity === "warning") summary.warnings += 1;
    else summary.infos += 1;
  }
  return {
    platform: profile.id,
    platformName: profile.name,
    dir,
    csv: resolvedCsv,
    filesChecked: assets.length,
    rowsChecked: records.length,
    findings,
    summary,
    ok: summary.errors === 0,
  };
}

function listAssets(dir, recursive) {
  const out = [];
  const walk = (current, prefix) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.name.startsWith(".")) continue;
      const full = join(current, entry.name);
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) { if (recursive) walk(full, rel); continue; }
      if (!entry.isFile()) continue;
      if (extname(entry.name).toLowerCase() === ".csv") continue;
      if (entry.name.toLowerCase() === HTML_REPORT_FILENAME) continue;
      out.push({ name: entry.name, rel, path: full, size: statSync(full).size, ext: extname(entry.name).toLowerCase() });
    }
  };
  walk(dir, "");
  return out.sort((a, b) => a.rel.localeCompare(b.rel));
}

function resolveCsv(dir, csvPath) {
  if (csvPath) {
    const candidate = existsSync(csvPath) ? csvPath : join(dir, csvPath);
    return existsSync(candidate) ? candidate : null;
  }
  const preferred = join(dir, "metadata.csv");
  if (existsSync(preferred)) return preferred;
  const csvs = readdirSync(dir).filter((f) => f.toLowerCase().endsWith(".csv"));
  return csvs.length === 1 ? join(dir, csvs[0]) : null;
}

function checkCsv(csvFile, profile, assetByKey, add) {
  const raw = readFileSync(csvFile);
  if (profile.csv.maxBytes && raw.length > profile.csv.maxBytes) {
    add("csv-too-large", "error", basename(csvFile),
      `CSV is ${raw.length} bytes; the limit is ${profile.csv.maxBytes} bytes.`,
      raw.length, "Split the CSV into smaller files.");
  }
  let rows;
  try {
    rows = parseCsv(raw.toString("utf8"), profile.csv.delimiter || ",");
  } catch (err) {
    add("csv-unreadable", "error", basename(csvFile), `CSV could not be parsed: ${err.message}`, null,
      "Fix quoting in the CSV and save it as UTF-8.");
    return [];
  }
  const { headers, records } = csvToObjects(rows);
  const expected = profile.csv.headers;
  const optional = profile.csv.optionalHeaders || [];
  const headersOk = expected.every((h, i) => headers[i] === h)
    && headers.slice(expected.length).every((h, i) => optional[i] === h);
  if (!headersOk) {
    add("csv-headers", "error", basename(csvFile),
      `CSV headers are "${headers.join(",")}"; expected "${expected.join(",")}"${optional.length ? ` with optional trailing ${optional.join(",")}` : ""}.`,
      headers.join(","), "Rename the header row to match the platform template exactly.");
  }
  if (profile.csv.maxRows && records.length > profile.csv.maxRows) {
    add("csv-too-many-rows", "error", basename(csvFile),
      `CSV has ${records.length} data rows; the limit is ${profile.csv.maxRows}.`,
      records.length, "Split the CSV into smaller files.");
  }

  const seen = new Map();
  for (const record of records) {
    const name = record[profile.csv.filenameField] || "";
    const label = name || `line ${record.__line}`;
    if (!name) {
      add("file-missing", "error", label, "CSV row has an empty filename.", null, "Fill in the filename for this row.");
      continue;
    }
    const key = name.toLowerCase();
    if (seen.has(key)) {
      add("csv-duplicate-row", "error", name,
        `Filename appears again on line ${record.__line} (first on line ${seen.get(key)}).`,
        record.__line, "Keep one CSV row per file.");
    } else seen.set(key, record.__line);

    const asset = assetByKey.get(key) || assetByKey.get(stripExt(name).toLowerCase());
    if (!asset) {
      add("file-missing", "error", name, "CSV row names a file that is not in the folder.", null,
        "Check the filename spelling and extension, or add the file to the folder.");
    }
    if (profile.metadata.filenameMaxChars && [...name].length > profile.metadata.filenameMaxChars) {
      add("filename-too-long", "error", name,
        `Filename is ${[...name].length} characters; the limit is ${profile.metadata.filenameMaxChars}.`,
        [...name].length, "Rename the file and its CSV row to a shorter name.");
    }
    if (name.includes(" ")) {
      add("filename-spaces", "warning", name, "Filename contains spaces.", name,
        "Rename with hyphens or underscores and update the CSV row.");
    }
    checkTitle(record, profile, asset, label, add);
    checkKeywords(record, profile, label, add);
    if (profile.metadata.categoryRequired && profile.csv.categoryField) {
      const category = record[profile.csv.categoryField] || "";
      if (!category) {
        add("category-empty", "error", label,
          `${profile.csv.categoryField} is empty but required on ${profile.name}.`, null,
          `Fill in ${profile.csv.categoryField} for this row.`);
      }
    }
    if (profile.categories && profile.csv.categoryField) {
      const raw = String(record[profile.csv.categoryField] ?? "").trim();
      if (raw && !profile.categories[raw] && !profile.categories[raw.replace(/\.0+$/, "")]) {
        add("category-unknown", "warning", label,
          `Category "${raw}" is not in the published ${profile.name} category list.`, raw,
          "Pick a category id from the platform's published category list.");
      }
    }
  }
  return records;
}

function checkTitle(record, profile, asset, label, add) {
  const title = (record[profile.csv.titleField] || "").trim();
  if (!title) {
    add("title-empty", "error", label, `${profile.csv.titleField} is empty.`, null,
      "Write a short factual title or description.");
    return;
  }
  const chars = [...title].length;
  const titleCapApplies = !profile.metadata.titleMaxCharsExtensions
    || (asset && profile.metadata.titleMaxCharsExtensions.includes(asset.ext));
  if (titleCapApplies && profile.metadata.titleMaxChars && chars > profile.metadata.titleMaxChars) {
    add("title-too-long", "error", label,
      `${profile.csv.titleField} is ${chars} characters; the limit is ${profile.metadata.titleMaxChars}.`,
      chars, "Shorten the title. StockLint never truncates text for you.");
  } else if (profile.metadata.titleWarnChars && chars > profile.metadata.titleWarnChars) {
    add("title-too-long", "warning", label,
      `${profile.csv.titleField} is ${chars} characters; platform sources disagree above ${profile.metadata.titleWarnChars}.`,
      chars, "Consider shortening to the safer limit.");
  }
  if (profile.metadata.titleMinWords) {
    const words = title.split(/\s+/).filter(Boolean).length;
    if (words < profile.metadata.titleMinWords) {
      add("title-too-short", "warning", label,
        `${profile.csv.titleField} has ${words} word(s); guidance is at least ${profile.metadata.titleMinWords}.`,
        words, "Write a fuller factual sentence.");
    }
  }
  const entries = title.split(",").map((entry) => entry.trim()).filter(Boolean);
  const singleWordCount = entries.filter((entry) => !/\s/.test(entry) && /[\p{L}\p{N}]/u.test(entry)).length;
  if (singleWordCount >= 3 && singleWordCount > entries.length / 2) {
    add("title-keyword-list", "warning", label,
      `${profile.csv.titleField} looks like a keyword list (${singleWordCount} of ${entries.length} entries are single words).`,
      singleWordCount, `Describe the asset in a sentence and move the list to the ${profile.csv.keywordsField} column.`);
  }
}

// A crude English stem, enough to pair "sunset"/"sunsets", "bus"/"buses",
// "dance"/"dancing" and "study"/"studied" without a dictionary: strip a plural,
// consonant-y past, "-ing" or "-ed", and keep the literal word as one candidate
// so a base that itself ends in "-ed"/"-ing" ("speed"/"speeding") still pairs.
// Keep word boundaries, digits and symbols so "green house"/"greenhouse",
// "C++"/"C#" and "2d"/"3d" stay distinct. A final "e" is never stripped from an
// uninflected word ("plan"/"plane", "cap"/"cape" stay apart). An inflected
// single-syllable consonant-vowel-consonant stem keeps its silent-e spelling
// only, so "hoping" matches "hope" and not "hop" while "hopping" matches "hop";
// only a final w/x/y root ("box"/"boxing", "play"/"playing") skips that path,
// so "wining" still matches "wine" and not "winch"-style roots. A doubled final
// consonant after a vowel digraph ("earring" -> "earr") does not lose one copy.
// Only one plural suffix is removed ("tenses" -> "tens", not "ten"). "-oes"
// plurals offer both the "-o" and "-oe" singular candidates ("hero"/"heroes",
// "potato"/"potatoes" and "shoe"/"shoes"). Four-letter silent-e pasts ("age"/"aged", "use"/"used", "ice"/"iced", "dye"/"dyed") are
// handled, while "see"/"seed"-style words keep their double vowel. Other stems
// also offer the silent-e spelling ("dancing" matches "dance"), and "-ies" plurals
// offer both the consonant-y and "-ie" singular candidates
// ("cookie"/"cookies", "study"/"studies"), as do "-ied" pasts
// ("study"/"studied", "untie"/"untied"). A doubled final consonant keeps both
// spellings ("filling" matches "fill", "called" matches "call"). Regular
// five-letter "-ing" forms with a vowel-initial dropped-e stem ("age"/"aging",
// "ice"/"icing", "use"/"using") keep the silent-e candidate, and "-ed" pasts
// of "-ee" bases ("free"/"freed", "agree"/"agreed") keep their extra-e stem.
// Ambiguous "-ses" plurals keep both the "-es" and "-s" singular candidates
// ("rose"/"roses", "case"/"cases"), while lexical "-s" words such as "news"
// are not treated as plurals. Short "-ying" forms reach the "-ie" recovery
// ("tie"/"tying", "die"/"dying", "lie"/"lying") without opening lexical
// "-ing" words such as "thing" or generating unrelated "-ye" words
// ("dye,dying" and "lye,lying" stay distinct).
const LEXICAL_S_WORDS = new Set(["news"]);
function keywordStems(word) {
  const literal = word.trim().toLowerCase().replace(/\s+/g, " ");
  let w = literal;
  if (w.length > 4 && w.endsWith("ies")) {
    return [`${w.slice(0, -3)}y`, w.slice(0, -1), literal];
  }
  let pluralStripped = false;
  if (w.length > 4 && w.endsWith("sses")) { w = w.slice(0, -1); pluralStripped = true; }
  else if (w.length > 4 && w.endsWith("ouses")) { w = w.slice(0, -1); pluralStripped = true; }
  else if (w.length > 4 && w.endsWith("ses")) { return [w.slice(0, -2), w.slice(0, -1), literal]; }
  else if (w.length > 4 && /(?:s|x|z|ch|sh)es$/.test(w)) { w = w.slice(0, -2); pluralStripped = true; }
  else if (w.length > 4 && w.endsWith("oes")) { return [w.slice(0, -2), w.slice(0, -1), literal]; }
  else if (w.length > 4 && w.endsWith("es")) { w = w.slice(0, -1); pluralStripped = true; }
  if (!pluralStripped && w.length > 3 && w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us") && !LEXICAL_S_WORDS.has(w)) w = w.slice(0, -1);
  let inflected = null;
  if (w.length > 3 && w.endsWith("ied")) {
    return [`${w.slice(0, -3)}y`, w.slice(0, -2), w.slice(0, -1), literal];
  }
  else if (
    w.endsWith("ing") &&
    (w.length > 5 || w.endsWith("ying") || (w.length === 5 && /^[aeiou]/.test(w.slice(0, -3))))
  ) {
    w = w.slice(0, -3);
    inflected = "ing";
  }
  else if (
    w.endsWith("ed") &&
    (w.length > 4 || (w.length === 4 && /^\p{L}[^aeiou]e$/u.test(w.slice(0, -1))))
  ) { w = w.slice(0, -2); inflected = "ed"; }
  if (inflected) {
    const last = w.at(-1);
    const doubled = w.length > 3 && /\p{L}/u.test(last) && last === w.at(-2);
    if (doubled) {
      const before = w.at(-4) || "";
      const quU = before === "u" && w.at(-5) === "q";
      const vowelDigraph = !quU && /[aeiou]/.test(w.at(-3) || "") && /[aeiou]/.test(before);
      if (vowelDigraph) return [w, literal];
      return [w.slice(0, -1), w, literal];
    }
    if (w && /\p{L}/u.test(last)) {
      const yToIe = inflected === "ing" && w.endsWith("y")
        ? [`${w.slice(0, -1)}ie`]
        : [];
      const lastWord = w.slice(w.lastIndexOf(" ") + 1);
      const singleVowelCvc = /[bcdfghjklmnpqrstvwxyz][aeiou][bcdfghjklmnpqrstvz]$/.test(w)
        && (lastWord.match(/[aeiouy]+/g) || []).length === 1;
      if (singleVowelCvc) return [`${w}e`, ...yToIe, literal];
      if (yToIe.length) return [w, ...yToIe, literal];
      return [w, `${w}e`, literal];
    }
  }
  return [w, literal];
}

function checkKeywords(record, profile, label, add) {
  const raw = record[profile.csv.keywordsField] || "";
  const parts = raw.split(",");
  const keywords = parts.map((k) => k.trim()).filter(Boolean);
  if (!keywords.length) {
    add("keywords-empty", "error", label, "Keyword list is empty.", 0, "Add relevant keywords, most important first.");
    return;
  }
  if (parts.some((p) => p.trim() === "")) {
    add("keywords-empty-entry", "warning", label, "Keyword list contains an empty entry.", raw,
      "Remove double commas or trailing commas.");
  }
  const seen = new Set(); const dupes = [];
  for (const kw of keywords) {
    const key = kw.toLowerCase();
    if (seen.has(key)) dupes.push(kw); else seen.add(key);
  }
  if (dupes.length) {
    add("keywords-duplicate", "warning", label,
      `Duplicate keywords: ${[...new Set(dupes)].join(", ")}.`, dupes.length,
      "Keep each keyword once.");
  }
  const stemGroups = new Map();
  for (const kw of keywords) {
    const keys = new Set(keywordStems(kw).filter(Boolean));
    for (const key of keys) {
      const group = stemGroups.get(key) || [];
      if (!group.some((seenKw) => seenKw.toLowerCase() === kw.toLowerCase())) group.push(kw);
      stemGroups.set(key, group);
    }
  }
  const pairMap = new Map();
  for (const group of stemGroups.values()) {
    if (group.length < 2) continue;
    const pairKey = group.map((kw) => kw.toLowerCase()).sort().join("\u0000");
    if (!pairMap.has(pairKey)) pairMap.set(pairKey, group);
  }
  const stemPairs = [...pairMap.values()];
  if (stemPairs.length) {
    add("keywords-stem-duplicate", "warning", label,
      `Keywords share a word stem: ${stemPairs.map((group) => group.join(" / ")).join("; ")}.`,
      stemPairs.length, "Use one form of the word; agencies fold the rest together.");
  }
  if (profile.metadata.keywordsMin && keywords.length < profile.metadata.keywordsMin) {
    add("keywords-too-few", "error", label,
      `${keywords.length} keywords; the minimum is ${profile.metadata.keywordsMin}.`,
      keywords.length, "Add more relevant keywords.");
  }
  if (profile.metadata.keywordsMax && keywords.length > profile.metadata.keywordsMax) {
    add("keywords-too-many", "error", label,
      `${keywords.length} keywords; the maximum is ${profile.metadata.keywordsMax}.`,
      keywords.length, "Remove the least relevant keywords.");
  } else if (profile.metadata.keywordsWarnAt && keywords.length >= profile.metadata.keywordsWarnAt) {
    add("keywords-near-limit", "warning", label,
      `${keywords.length} keywords; platform sources disagree at this count.`,
      keywords.length, "Check the current platform guidance before submitting.");
  }
}

function checkFiles(assets, profile, add) {
  const hashes = new Map();
  let ffprobeWarned = false;
  for (const asset of assets) {
    if (!profile.files.extensions.includes(asset.ext)) {
      add("file-extension", "error", asset.name,
        `Extension ${asset.ext || "(none)"} is not in the ${profile.name} profile (${profile.files.extensions.join(", ")}).`,
        asset.ext, "Convert the file to an accepted format or remove it from the batch.");
      continue;
    }
    const cap = profile.files.maxBytesByExtension?.[asset.ext] ?? profile.files.maxBytes;
    if (cap && asset.size > cap) {
      add("file-too-large", "error", asset.name,
        `File is ${asset.size} bytes; the cap is ${cap} bytes.`, asset.size,
        "Re-export at a smaller size or lower quality setting.");
    }
    const buf = readFileSync(asset.path);
    const hash = createHash("sha256").update(buf).digest("hex");
    if (hashes.has(hash)) {
      add("duplicate-file", "error", asset.name,
        `Byte-identical to ${hashes.get(hash)} (same SHA-256).`, hash.slice(0, 12),
        "Remove the duplicate or replace it with a genuinely different asset.");
    } else hashes.set(hash, asset.name);

    if (IMAGE_EXTS.has(asset.ext)) checkImage(asset, buf, profile, add);
    if (asset.ext === ".jpg" || asset.ext === ".jpeg") {
      if (jpegHasExifGps(buf) === true) {
        add("exif-gps", "warning", asset.name,
          "JPEG EXIF contains a GPS location pointer.", null,
          "Strip location metadata before upload.");
      }
    }
    if (VIDEO_EXTS.has(asset.ext)) {
      const result = checkVideo(asset, profile, add);
      if (result === "ffprobe-missing" && !ffprobeWarned) {
        ffprobeWarned = true;
        add("ffprobe-missing", "warning", asset.name,
          "ffprobe is not available, so video checks were skipped.", null,
          "Install ffmpeg to enable video metadata checks.");
      }
    }
  }
}

function checkImage(asset, buf, profile, add) {
  const size = imageSize(buf, asset.ext);
  if (!size) {
    add("image-unreadable", "warning", asset.name,
      "Image dimensions could not be read from the file header.", null,
      "Open the file to confirm it is not corrupt.");
    return;
  }
  const perExt = profile.files.byExtension?.[asset.ext] || {};
  const image = profile.files.image || {};
  const shortest = Math.min(size.width, size.height);
  const longest = Math.max(size.width, size.height);
  const megapixels = (size.width * size.height) / 1e6;

  const mpExts = image.megapixelExtensions || [];
  if (mpExts.includes(asset.ext)) {
    if (image.minMegapixels && megapixels < image.minMegapixels) {
      add("image-megapixels", "error", asset.name,
        `${size.width}x${size.height} is ${megapixels.toFixed(2)} MP; the minimum is ${image.minMegapixels} MP.`,
        Number(megapixels.toFixed(2)), "Export at a larger resolution. Do not upscale a small file just to pass.");
    }
    if (image.maxMegapixels && megapixels > image.maxMegapixels) {
      add("image-megapixels", "error", asset.name,
        `${size.width}x${size.height} is ${megapixels.toFixed(2)} MP; the maximum is ${image.maxMegapixels} MP.`,
        Number(megapixels.toFixed(2)), "Export at a smaller resolution.");
    }
  }
  if (asset.ext === ".svg" && profile.files.svg) {
    const svg = profile.files.svg;
    if (svg.minMegapixels && megapixels < svg.minMegapixels) {
      add("image-megapixels", "error", asset.name,
        `SVG artboard ${size.width}x${size.height} is ${megapixels.toFixed(2)} MP; the minimum is ${svg.minMegapixels} MP.`,
        Number(megapixels.toFixed(2)), "Enlarge the artboard before export.");
    }
    if (svg.maxMegapixels && megapixels > svg.maxMegapixels) {
      add("image-megapixels", "error", asset.name,
        `SVG artboard ${size.width}x${size.height} is ${megapixels.toFixed(2)} MP; the maximum is ${svg.maxMegapixels} MP.`,
        Number(megapixels.toFixed(2)), "Reduce the artboard before export.");
    }
    const text = buf.toString("utf8");
    if (svg.warnEmbeddedRaster && /<image\b/i.test(text)) {
      add("svg-embedded-raster", "warning", asset.name, "SVG embeds a raster <image> element.", null,
        "Replace embedded rasters with vector paths.");
    }
    if (svg.warnText && /<text\b/i.test(text)) {
      add("svg-text", "warning", asset.name, "SVG contains live <text> elements.", null,
        "Convert text to outlines before upload.");
    }
    if (svg.warnFonts && /font-family|@font-face/i.test(text)) {
      add("svg-font", "warning", asset.name, "SVG references fonts.", null,
        "Convert text to outlines so no font is needed.");
    }
  }
  const minShortest = perExt.minShortestSide ?? image.minShortestSide;
  if (minShortest && shortest < minShortest) {
    add("image-too-small", "error", asset.name,
      `${size.width}x${size.height}; shortest side ${shortest}px is below the ${minShortest}px minimum.`,
      shortest, "Export larger. Do not upscale a small file just to pass.");
  }
  const maxSide = perExt.maxSide ?? image.maxSide;
  if (maxSide && longest > maxSide) {
    add("image-too-big", "error", asset.name,
      `${size.width}x${size.height}; longest side ${longest}px exceeds the ${maxSide}px maximum.`,
      longest, "Export at a smaller size.");
  }
  if (perExt.expectSquare && size.width !== size.height) {
    add("image-not-square", "warning", asset.name,
      `${size.width}x${size.height} is not square.`, `${size.width}x${size.height}`,
      "Crop or export square for this content type.");
  }
  if (asset.ext === ".png" && perExt.alphaMarginMax !== undefined) {
    const margin = pngAlphaMargin(buf);
    if (!margin.supported) {
      add("png-alpha-skipped", "info", asset.name,
        `Alpha margin check skipped: ${margin.reason}.`, null,
        "Check transparent padding manually.");
    } else if (margin.empty) {
      add("png-empty", "error", asset.name, "PNG is fully transparent.", null,
        "Replace it with the real asset.");
    } else {
      const worst = Math.max(margin.margin.left, margin.margin.top, margin.margin.right, margin.margin.bottom);
      if (worst > perExt.alphaMarginMax) {
        add("png-alpha-margin", "error", asset.name,
          `Transparent margin left ${margin.margin.left}, top ${margin.margin.top}, right ${margin.margin.right}, bottom ${margin.margin.bottom}px; allowed maximum is ${perExt.alphaMarginMax}px.`,
          worst, "Crop to the alpha bounding box with zero padding.");
      }
    }
  }
}

function checkVideo(asset, profile, add) {
  let out;
  try {
    out = execFileSync("ffprobe", [
      "-v", "error", "-show_streams", "-show_format", "-of", "json", asset.path,
    ], { encoding: "utf8", timeout: 30000 });
  } catch (err) {
    if (err.code === "ENOENT") return "ffprobe-missing";
    add("video-unreadable", "warning", asset.name,
      "ffprobe could not read this video file.", null, "Open the file to confirm it is not corrupt.");
    return "unreadable";
  }
  let probe;
  try { probe = JSON.parse(out); } catch {
    add("video-unreadable", "warning", asset.name, "ffprobe output could not be parsed.", null, null);
    return "unreadable";
  }
  const streams = probe.streams || [];
  const video = streams.find((s) => s.codec_type === "video");
  const audio = streams.find((s) => s.codec_type === "audio");
  if (!video) {
    add("video-no-stream", "error", asset.name, "File has no video stream.", null,
      "Re-export the clip with a video stream.");
    return "no-stream";
  }
  const fps = parseFps(video.avg_frame_rate || video.r_frame_rate);
  const duration = Number(probe.format?.duration || video.duration || 0);
  const bitrate = Number(probe.format?.bit_rate || video.bit_rate || 0);
  const measured = `${video.width}x${video.height}, ${video.codec_name}, ${fps ? `${fps.toFixed(2)} fps` : "fps unknown"}, ${duration ? `${duration.toFixed(2)}s` : "duration unknown"}, ${bitrate ? `${(bitrate / 1e6).toFixed(2)} Mbps` : "bitrate unknown"}, audio ${audio ? audio.codec_name : "none"}`;
  add("video-metadata", "info", asset.name, `Video: ${measured}.`, measured, null);
  if (bitrate && bitrate < 1_000_000) {
    add("video-bitrate-low", "warning", asset.name,
      `Video bitrate is ${(bitrate / 1e6).toFixed(2)} Mbps, below the 1 Mbps floor.`,
      Number((bitrate / 1e6).toFixed(2)), "Re-export at a higher bitrate.");
  }
  checkVideoDuration(asset, duration, profile.files.video, add);
  return "ok";
}

export function checkVideoDuration(asset, duration, range, add) {
  // Only profiles with an officially verified range set these; a missing duration is skipped.
  if (!range || !(duration > 0)) return;
  const seconds = Number(duration.toFixed(2));
  if (range.minSeconds != null && duration < range.minSeconds) {
    add("video-too-short", "warning", asset.name,
      `Clip is ${seconds}s; the platform minimum is ${range.minSeconds}s.`, seconds,
      "Use a longer take or extend the clip before uploading.");
  }
  if (range.maxSeconds != null && duration > range.maxSeconds) {
    add("video-too-long", "warning", asset.name,
      `Clip is ${seconds}s; the platform maximum is ${range.maxSeconds}s.`, seconds,
      "Trim the clip or split it into shorter clips.");
  }
}

function parseFps(value) {
  if (!value) return null;
  const [num, den] = String(value).split("/").map(Number);
  if (!den) return num || null;
  return num / den;
}

function stripExt(name) {
  const ext = extname(name);
  return ext ? name.slice(0, -ext.length) : name;
}
