import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { checkBatch } from "../src/core/check.js";
import { loadProfile } from "../src/core/profiles.js";
import { encodePng } from "../src/core/png-encode.js";
import { jpegFixture } from "./helpers.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function batch(files) {
  const dir = mkdtempSync(join(tmpdir(), "stocklint-"));
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
  return dir;
}
const ruleIds = (result) => result.findings.map((f) => f.ruleId);

test("valid Adobe SVG batch passes", () => {
  const dir = batch({
    "sun.svg": '<svg xmlns="http://www.w3.org/2000/svg" width="5000" height="5000"><circle cx="2500" cy="2500" r="1000" fill="#f5a623"/></svg>',
    "metadata.csv": 'Filename,Title,Keywords,Category,Releases\nsun.svg,Flat sun icon,"sun,icon,flat",8,\n',
  });
  const result = checkBatch({ dir, platform: "adobe-stock" });
  assert.equal(result.ok, true);
  assert.equal(result.findings.length, 0);
});

test("keyword-list titles need at least three single-word entries and a strict majority", () => {
  for (const [title, expectedSeverities] of [
    ["海,砂浜,青空", ["warning"]],
    ["sea, sand, , dunes,, blue sky,", ["warning"]],
    ["Paris, France,", []],
    ["Red, white, and blue flags fly overhead", []],
    ["sand, sea, dunes, blue sky, tall grass, low tide", []],
    ["sea, ?, !", []],
  ]) {
    const dir = batch({
      "a.jpg": jpegFixture({ width: 3000, height: 2000 }),
      "metadata.csv": `Filename,Title,Keywords,Category,Releases\na.jpg,"${title}","sea,sand,dunes",8,\n`,
    });
    const result = checkBatch({ dir, platform: "adobe-stock" });
    const findings = result.findings.filter((f) => f.ruleId === "title-keyword-list");
    assert.deepEqual(findings.map((f) => f.severity), expectedSeverities, title);
    assert.equal(result.ok, true, title);
  }
});

test("Adobe metadata and file rules fire", () => {
  const dir = batch({
    "a.jpg": jpegFixture({ width: 100, height: 100, gps: true }),
    "metadata.csv": 'Filename,Title,Keywords,Category,Releases\na.jpg,'
      + `${"x".repeat(80)},"sun,sun,,icon",8,\n`
      + 'ghost.jpg,Ghost title,"ghost,missing",8,\n',
  });
  const result = checkBatch({ dir, platform: "adobe-stock" });
  const ids = ruleIds(result);
  for (const id of ["title-too-long", "keywords-duplicate", "keywords-empty-entry", "file-missing", "image-megapixels", "exif-gps"]) {
    assert.ok(ids.includes(id), `expected ${id} in ${ids.join(",")}`);
  }
  assert.equal(result.ok, false);
});

test("wrong headers and missing CSV are errors", () => {
  const dir = batch({ "a.jpg": jpegFixture({}), "metadata.csv": "Name,Title\na.jpg,Sun\n" });
  assert.ok(ruleIds(checkBatch({ dir, platform: "adobe-stock" })).includes("csv-headers"));
  const bare = batch({ "a.jpg": jpegFixture({}) });
  assert.ok(ruleIds(checkBatch({ dir: bare, platform: "adobe-stock" })).includes("csv-missing"));
});

test("Shutterstock keyword minimum and category requirement", () => {
  const dir = batch({
    "a.jpg": jpegFixture({ width: 3000, height: 2000 }),
    "metadata.csv": 'Filename,Description,Keywords,Categories\na.jpg,A factual sentence about a sunny field today,"sun,field",\n',
  });
  const ids = ruleIds(checkBatch({ dir, platform: "shutterstock" }));
  assert.ok(ids.includes("keywords-too-few"));
  assert.ok(ids.includes("category-empty"));
});

test("Vecteezy matches filenames without extension", () => {
  const dir = batch({
    "flat-icons.svg": '<svg width="1000" height="1000"><rect width="1000" height="1000" fill="#000"/></svg>',
    "metadata.csv": 'Filename,Title,Description,Keywords\nflat-icons,Flat Icons Set,,"icons,flat,set,vector,design"\n',
  });
  const result = checkBatch({ dir, platform: "vecteezy" });
  assert.ok(!ruleIds(result).includes("file-missing"));
});


test("Freepik parses semicolon-separated CSV with comma-separated keywords", () => {
  const dir = batch({
    "sunset.jpg": jpegFixture({ width: 3000, height: 2000 }),
    "metadata.csv":
      "File name;Title;Keywords;Prompt;Model\n" +
      'sunset.jpg;Mountain sunset;"sunset,mountains,nature,sky,landscape";;\n',
  });

  const result = checkBatch({ dir, platform: "freepik" });

  assert.equal(result.ok, true, JSON.stringify(result.findings));
  assert.equal(result.findings.length, 0);
});

test("valid Pond5 batch passes", () => {
  const dir = batch({
    "sunset.jpg": jpegFixture({ width: 3000, height: 2000 }),
    "metadata.csv": 'OriginalFilename,Title,Description,Keywords\nsunset.jpg,Aerial view of a mountain lake at sunrise,Calm water reflects the morning light,"lake,sunrise,mountains,aerial,nature,water,reflection,morning,landscape,drone"\n',
  });
  const result = checkBatch({ dir, platform: "pond5" });
  assert.equal(result.ok, true, JSON.stringify(result.findings));
  assert.equal(result.findings.length, 0);
});

test("Pond5 title, keyword and photo size limits fire", () => {
  const dir = batch({
    "a.jpg": jpegFixture({ width: 100, height: 100 }),
    "metadata.csv": 'OriginalFilename,Title,Description,Keywords\na.jpg,'
      + `${"x".repeat(81)},A short description,"sun,field"\n`,
  });
  const ids = ruleIds(checkBatch({ dir, platform: "pond5" }));
    assert.ok(ids.includes("title-too-long"));
    assert.ok(ids.includes("keywords-too-few"));
    assert.ok(ids.includes("image-megapixels"));
});

test("iStock ESP headers, keyword range and 3MP floor", () => {
  const headers = "file name,created date,description,country,brief code,title,keywords";
  const valid = batch({
    "a.jpg": jpegFixture({ width: 3000, height: 2000 }),
    "metadata.csv": `${headers}\na.jpg,2026-01-05,A sunny field in summer.,United States,,A sunny field,"sun,field,grass,sky,summer"\n`,
  });
  const validResult = checkBatch({ dir: valid, platform: "istock" });
  assert.equal(validResult.ok, true);
  assert.equal(validResult.findings.length, 0);

  const bad = batch({
    "a.jpg": jpegFixture({ width: 100, height: 100 }),
    "metadata.csv": `${headers}\na.jpg,2026-01-05,A sunny field in summer.,United States,,${"x".repeat(256)},"sun,field"\n`,
  });
  const ids = ruleIds(checkBatch({ dir: bad, platform: "istock" }));
  for (const id of ["title-too-long", "keywords-too-few", "image-megapixels"]) {
    assert.ok(ids.includes(id), `expected ${id} in ${ids.join(",")}`);
  }
});

test("iStock accepts an optional trailing releases column and rejects wrong headers", () => {
  const headers = "file name,created date,description,country,brief code,title,keywords,releases";
  const dir = batch({
    "a.jpg": jpegFixture({ width: 3000, height: 2000 }),
    "metadata.csv": `${headers}\na.jpg,2026-01-05,A sunny field in summer.,United States,,A sunny field,"sun,field,grass,sky,summer",\n`,
  });
  assert.ok(!ruleIds(checkBatch({ dir, platform: "istock" })).includes("csv-headers"));
  const wrong = batch({
    "a.jpg": jpegFixture({ width: 3000, height: 2000 }),
    "metadata.csv": 'Filename,Title,Keywords\na.jpg,A sunny field,"sun,field,grass,sky,summer"\n',
  });
  assert.ok(ruleIds(checkBatch({ dir: wrong, platform: "istock" })).includes("csv-headers"));
});

test("123RF headers, 7-keyword minimum and 6MP floor", () => {
  const headers = "oldfilename,123rf_filename,description,keywords,country";
  const valid = batch({
    "a.jpg": jpegFixture({ width: 4000, height: 3000 }),
    "metadata.csv": `${headers}\na.jpg,,A sunny field in summer.,"sun,field,grass,sky,summer,clouds,meadow",US\n`,
  });
  const validResult = checkBatch({ dir: valid, platform: "123rf" });
  assert.equal(validResult.ok, true);
  assert.equal(validResult.findings.length, 0);

  const bad = batch({
    "a.jpg": jpegFixture({ width: 100, height: 100 }),
    "metadata.csv": `${headers}\na.jpg,,A sunny field in summer.,"sun,field",US\n`,
  });
  const ids = ruleIds(checkBatch({ dir: bad, platform: "123rf" }));
  for (const id of ["image-megapixels", "keywords-too-few"]) {
    assert.ok(ids.includes(id), `expected ${id} in ${ids.join(",")}`);
  }

  const wrong = batch({
    "a.jpg": jpegFixture({ width: 4000, height: 3000 }),
    "metadata.csv": 'Filename,Title,Keywords\na.jpg,A sunny field,"sun,field,grass,sky,summer,clouds,meadow"\n',
  });
  assert.ok(ruleIds(checkBatch({ dir: wrong, platform: "123rf" })).includes("csv-headers"));
});

test("MiriCanvas PNG alpha margin and minimum side", () => {
  const png = encodePng(800, 800, (x, y) => (x >= 50 && x < 750 && y >= 50 && y < 750 ? [0, 0, 0, 255] : [0, 0, 0, 0]));
  const dir = batch({
    "icon.png": png,
    "metadata.csv": 'fileName,uniqueId,elementName,keywords,tier,contentType\nicon,u1,Sun icon,"sun,icon",free,icon\n',
  });
  const ids = ruleIds(checkBatch({ dir, platform: "miricanvas" }));
  assert.ok(ids.includes("png-alpha-margin"));
  assert.ok(!ids.includes("image-too-small"));
});

test("Depositphotos CSV headers, description cap, keyword cap and 3.8MP floor", () => {
  const headers = "Filename,Description,Keywords,Editorial,Nudity";
  const valid = batch({
    "a.jpg": jpegFixture({ width: 2400, height: 1600 }),
    "metadata.csv": `${headers}\na.jpg,A sunny field in summer.,"sun,field,grass,sky,summer",no,no\n`,
  });
  const validResult = checkBatch({ dir: valid, platform: "depositphotos" });
  assert.equal(validResult.ok, true);
  assert.equal(validResult.findings.length, 0);

  const bad = batch({
    "a.jpg": jpegFixture({ width: 1000, height: 1000 }),
    "metadata.csv": `${headers}\na.jpg,${"x".repeat(251)},"${Array.from({ length: 51 }, (_, i) => `k${i}`).join(",")}",no,no\n`,
  });
  const ids = ruleIds(checkBatch({ dir: bad, platform: "depositphotos" }));
  for (const id of ["title-too-long", "keywords-too-many", "image-megapixels"]) {
    assert.ok(ids.includes(id), `expected ${id} in ${ids.join(",")}`);
  }
});

test("exact duplicates are errors and extra files are warnings", () => {
  const png = encodePng(50, 50, () => [255, 0, 0, 255]);
  const dir = batch({
    "a.png": png, "b.png": png,
    "metadata.csv": 'Filename,Title,Keywords,Category,Releases\na.png,Red square,"red,square",8,\n',
  });
  const result = checkBatch({ dir, platform: "adobe-stock" });
  assert.ok(ruleIds(result).includes("duplicate-file"));
  assert.ok(result.findings.some((f) => f.ruleId === "file-extra" && f.severity === "warning"));
});

test("unsupported extension is an error", () => {
  const dir = batch({
    "notes.txt": "hello",
    "metadata.csv": 'Filename,Title,Keywords,Category,Releases\nnotes.txt,Notes file,"notes,text",8,\n',
  });
  assert.ok(ruleIds(checkBatch({ dir, platform: "adobe-stock" })).includes("file-extension"));
});


test("MiriCanvas example batch passes", () => {
  const result = checkBatch({ dir: join(root, "examples", "miricanvas"), platform: "miricanvas" });
  assert.equal(result.ok, true, JSON.stringify(result.findings));
  assert.equal(result.findings.length, 0);
});

test("Vecteezy limits match the official pages", () => {
  const p = loadProfile("vecteezy");
  assert.equal(p.files.image.minMegapixels, 4);
  assert.equal(p.files.image.maxMegapixels, 50);
  assert.equal(p.files.maxBytesByExtension[".jpg"], 50 * 1024 ** 2);
  assert.equal(p.files.maxBytesByExtension[".jpeg"], 50 * 1024 ** 2);
  assert.equal(p.files.maxBytesByExtension[".png"], 50 * 1024 ** 2);
  assert.equal(p.files.maxBytesByExtension[".eps"], 50 * 1024 ** 2);
  assert.equal(p.files.maxBytesByExtension[".mov"], 8 * 1024 ** 3);
  assert.equal(p.files.maxBytesByExtension[".mp4"], 8 * 1024 ** 3);
  assert.equal(p.metadata.keywordsMax, 30);
  assert.equal(p.metadata.keywordsWarnAt, 26);
  assert.equal(p.lastVerified, "2026-12-11");
  assert.ok(p.sources.some((s) => s.url.startsWith("https://www.vecteezy.com/blog/contributor/contributor-checklist")));
  assert.ok(p.sources.some((s) => s.url.startsWith("https://eezycontributors.zendesk.com/")));
});

test("Vecteezy keyword maximum is enforced at 30", () => {
  const dir = batch({
    "a.jpg": jpegFixture({ width: 3000, height: 2000 }),
    "metadata.csv": 'Filename,Title,Description,Keywords\n'
      + `a.jpg,A sunny field,"A sunny field in summer.","${Array.from({ length: 31 }, (_, i) => `k${i}`).join(",")}"\n`,
  });
  const result = checkBatch({ dir, platform: "vecteezy" });
  const finding = result.findings.find((f) => f.ruleId === "keywords-too-many");
  assert.ok(finding, JSON.stringify(result.findings));
  assert.equal(finding.severity, "error");
});

test("Vecteezy example batch with the optional License column passes", () => {
  const result = checkBatch({ dir: join(root, "examples", "vecteezy"), platform: "vecteezy" });
  assert.equal(result.ok, true, JSON.stringify(result.findings));
  assert.equal(result.findings.length, 0);
});

test("Dreamstime profile carries the official template headers and limits", () => {
  const p = loadProfile("dreamstime");
  assert.deepEqual(p.csv.headers, [
    "Filename", "Image Name", "Description",
    "Category 1", "Category 2", "Category 3",
    "keywords", "Free", "W-EL", "P-EL", "SR-EL", "SR-Price",
    "Editorial", "MR doc Ids",
  ]);
  assert.equal(p.files.image.minMegapixels, 3);
  assert.equal(p.files.image.maxMegapixels, 70);
  assert.equal(p.files.maxBytes, 1024 ** 3);
  assert.equal(p.categories["165"], "Abstract -> Planetarium");
  assert.ok(p.sources.some((s) => s.url.startsWith("https://www.dreamstime.com/upload-csv-tutorial")));
  assert.ok(p.sources.some((s) => s.url.startsWith("https://www.dreamstime.com/faqs-detail-2")));
});

test("Dreamstime batch with official template headers passes", () => {
  const dir = batch({
    "dream.jpg": jpegFixture({ width: 3000, height: 2000 }),
    "metadata.csv": 'Filename,Image Name,Description,Category 1,Category 2,Category 3,keywords,Free,W-EL,P-EL,SR-EL,SR-Price,Editorial,MR doc Ids\n'
      + 'dream.jpg,A dream start,A dreamy description,165,0,0,"test1,test2,test3",1,0,0,0,0,0,\n',
  });
  const result = checkBatch({ dir, platform: "dreamstime" });
  assert.equal(result.ok, true, JSON.stringify(result.findings));
  const wrong = batch({
    "dream.jpg": jpegFixture({ width: 3000, height: 2000 }),
    "metadata.csv": 'File,Title,Keywords\ndream.jpg,Hi,"a,b"\n',
  });
  assert.ok(ruleIds(checkBatch({ dir: wrong, platform: "dreamstime" })).includes("csv-headers"));
});

test("Shutterstock example batch with a video placeholder passes", () => {
  const result = checkBatch({ dir: join(root, "examples", "shutterstock"), platform: "shutterstock" });
  assert.equal(result.ok, true, JSON.stringify(result.findings));
  assert.ok(result.findings.every((f) => f.severity !== "error"));
});

test("Shutterstock limits match the official pages", () => {
  const p = loadProfile("shutterstock");
  assert.equal(p.files.image.minMegapixels, 4);
  assert.equal(p.files.image.maxMegapixels, 150);
  assert.equal(p.files.maxBytesByExtension[".jpg"], 50 * 1024 ** 2);
  assert.equal(p.files.maxBytesByExtension[".jpeg"], 50 * 1024 ** 2);
  assert.equal(p.files.maxBytesByExtension[".eps"], 100 * 1024 ** 2);
  assert.equal(p.files.maxBytesByExtension[".mov"], 10 * 1024 ** 3);
  assert.equal(p.files.maxBytesByExtension[".mp4"], 10 * 1024 ** 3);
  assert.equal(p.lastVerified, "2026-12-11");
  assert.ok(p.sources.some((s) => s.url.startsWith("https://submit.shutterstock.com/help/")));
});

test("Adobe category id outside the published list warns", () => {
  const bad = batch({
    "a.jpg": jpegFixture({ width: 3000, height: 2000 }),
    "metadata.csv": 'Filename,Title,Keywords,Category,Releases\na.jpg,A photo,"sun,sky",99,\n',
  });
  const finding = checkBatch({ dir: bad, platform: "adobe-stock" }).findings.find((f) => f.ruleId === "category-unknown");
  assert.ok(finding, "expected category-unknown finding");
  assert.equal(finding.severity, "warning");
  assert.match(finding.message, /99/);

  const valid = batch({
    "a.jpg": jpegFixture({ width: 3000, height: 2000 }),
    "metadata.csv": 'Filename,Title,Keywords,Category,Releases\na.jpg,A photo,"sun,sky",8,\n',
  });
  const ids = ruleIds(checkBatch({ dir: valid, platform: "adobe-stock" }));
  assert.ok(!ids.includes("category-unknown"), ids.join(","));
});

test("VectorStock profile matches verified official uploading guidelines", () => {
  const p = loadProfile("vectorstock");
  assert.equal(p.id, "vectorstock");
  assert.equal(p.name, "VectorStock");
  assert.deepEqual([...p.files.extensions].sort(), [".eps", ".jpg"]);
  assert.deepEqual(p.csv.headers, ["Filename", "Title", "Keywords", "Category"]);
  assert.equal(p.csv.filenameField, "Filename");
  assert.equal(p.csv.titleField, "Title");
  assert.equal(p.csv.keywordsField, "Keywords");
  assert.equal(p.csv.categoryField, "Category");
  assert.equal(p.metadata.categoryRequired, true);
  assert.equal(p.metadata.keywordsMax, 60);
  assert.equal(p.metadata.keywordsMin, null);
  assert.equal(p.metadata.keywordsWarnAt, null);
  assert.equal(p.metadata.titleMaxChars, null);
  assert.equal(p.metadata.titleMinWords, null);
  assert.equal(p.metadata.titleWarnChars, null);
  assert.equal(p.metadata.filenameMaxChars, null);
  assert.equal(p.files.maxBytes, null);
  assert.equal(p.files.maxBytesByExtension[".jpg"], 25 * 1024 ** 2);
  assert.equal(p.files.maxBytesByExtension[".jpg"], 26214400);
  assert.equal(p.files.maxBytesByExtension[".eps"], undefined);
  assert.equal(p.files.maxBytesByExtension[".zip"], undefined);
  assert.equal(p.files.image.minMegapixels, null);
  assert.equal(p.files.image.maxMegapixels, null);
  assert.equal(p.files.image.minShortestSide, null);
  assert.equal(p.files.image.maxSide, null);
  assert.equal(p.lastVerified, "2026-12-12");

  const officialUploading = "https://www.vectorstock.com/faq/uploading-guidelines-281122";
  const approvalTimelines = "https://www.vectorstock.com/faq/approval-timelines-281125";
  assert.ok(p.sources.some((s) => s.url === officialUploading && s.verified === p.lastVerified));
  assert.ok(p.sources.some((s) => s.url === approvalTimelines && s.verified === p.lastVerified));
  assert.ok(p.sources.every((s) => s.url.startsWith("https://") && s.label && s.verified));

  const notes = p.notes.join("\n").toLowerCase();
  for (const required of [
    "eps",
    "vector",
    "raster",
    "outlines",
    "preview format to none",
    "rgb jpeg",
    "1,000 pixels",
    "same base filename",
    "150 mb",
    "25 mb",
    "category",
    "ai",
  ]) {
    assert.ok(notes.includes(required.toLowerCase()), `expected notes to mention ${required}`);
  }
});

test("VectorStock valid example batch passes", () => {
  const dir = join(root, "examples", "vectorstock-valid");
  const result = checkBatch({ dir, platform: "vectorstock" });
  assert.equal(result.ok, true, JSON.stringify(result.findings));
  assert.equal(result.findings.length, 0, JSON.stringify(result.findings));
  assert.equal(result.rowsChecked, 2);
  assert.equal(result.filesChecked, 2);
});

test("VectorStock invalid example batch fails with verified checks", () => {
  const dir = join(root, "examples", "vectorstock-invalid");
  const result = checkBatch({ dir, platform: "vectorstock" });
  assert.equal(result.ok, false);
  const ids = ruleIds(result);
  for (const id of ["title-empty", "keywords-too-many", "category-empty"]) {
    assert.ok(ids.includes(id), `expected ${id} in ${ids.join(",")}`);
  }
});

test("VectorStock JPEG preview size cap is enforced", () => {
  const cap = 25 * 1024 ** 2;
  const dir = batch({
    "a.jpg": Buffer.alloc(cap + 1),
    "metadata.csv": 'Filename,Title,Keywords,Category\na.jpg,Orange square vector illustration,"orange,square,vector",Abstract\n',
  });
  const result = checkBatch({ dir, platform: "vectorstock" });
  const finding = result.findings.find((f) => f.ruleId === "file-too-large");
  assert.ok(finding, JSON.stringify(result.findings));
  assert.equal(finding.severity, "error");
  assert.match(finding.message, new RegExp(String(cap + 1)));
});

test("VectorStock rejects non-EPS artwork and non-JPEG previews", () => {
  const dir = batch({
    "a.svg": '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000"><rect width="1000" height="1000"/></svg>',
    "a.png": encodePng(1000, 1000, () => [255, 255, 255, 255]),
    "metadata.csv": 'Filename,Title,Keywords,Category\na.svg,Orange square vector illustration,"orange,square,vector",Abstract\na.png,Orange square vector illustration,"orange,square,vector",Abstract\n',
  });
  const result = checkBatch({ dir, platform: "vectorstock" });
  const extensionFindings = result.findings.filter((f) => f.ruleId === "file-extension");
  assert.equal(extensionFindings.length, 2, JSON.stringify(result.findings));
  assert.ok(extensionFindings.some((f) => f.file === "a.svg"));
  assert.ok(extensionFindings.some((f) => f.file === "a.png"));
});

test("Wirestock profile matches the verified official submission guidelines", () => {
  const p = loadProfile("wirestock");
  assert.equal(p.id, "wirestock");
  assert.equal(p.name, "Wirestock");
  assert.deepEqual([...p.files.extensions].sort(), [".avi", ".eps", ".jpeg", ".jpg", ".mov", ".mp4"]);
  assert.deepEqual(p.csv.headers, ["Filename", "Title", "Description", "Keywords"]);
  assert.equal(p.csv.categoryField, null);
  assert.equal(p.metadata.categoryRequired, false);
  assert.equal(p.files.image.minMegapixels, 6);
  assert.deepEqual(p.files.image.megapixelExtensions, [".jpg", ".jpeg"]);
  // Not published on Wirestock's official pages, so left unset rather than guessed.
  for (const key of ["keywordsMin", "keywordsMax", "keywordsWarnAt", "titleMaxChars", "titleMinWords", "titleWarnChars", "filenameMaxChars"]) {
    assert.equal(p.metadata[key], null, key);
  }
  assert.equal(p.files.maxBytes, null);
  assert.deepEqual(p.files.maxBytesByExtension, {});
  assert.equal(p.files.image.maxMegapixels, null);
  assert.equal(p.files.image.maxSide, null);
  assert.equal(p.csv.maxBytes, null);
  assert.equal(p.csv.maxRows, null);
  assert.equal(p.lastVerified, "2026-12-13");

  const guidelines = "https://wirestock.io/docs/submission-guidelines";
  const terms = "https://wirestock.io/docs/terms-of-use";
  assert.ok(p.sources.some((s) => s.url === guidelines && s.verified === p.lastVerified));
  assert.ok(p.sources.some((s) => s.url === terms && s.verified === p.lastVerified));
  assert.ok(p.sources.every((s) => s.url.startsWith("https://") && s.label && s.verified));

  const notes = p.notes.join("\n").toLowerCase();
  for (const required of ["3000 pixels", "6 megapixels", "eps 8 or eps 10", "mp4, mov, or avi", "at least 5 seconds", "720p", "ai-generated", "marketplace", "january 20, 2026"]) {
    assert.ok(notes.includes(required), `expected notes to mention ${required}`);
  }
});

test("Wirestock valid example batch passes", () => {
  const dir = join(root, "examples", "wirestock-valid");
  const result = checkBatch({ dir, platform: "wirestock" });
  assert.equal(result.ok, true, JSON.stringify(result.findings));
  assert.equal(result.findings.length, 0, JSON.stringify(result.findings));
  assert.equal(result.rowsChecked, 2);
  assert.equal(result.filesChecked, 2);
});

test("Wirestock invalid example batch fails with verified checks", () => {
  const dir = join(root, "examples", "wirestock-invalid");
  const result = checkBatch({ dir, platform: "wirestock" });
  assert.equal(result.ok, false);
  const ids = ruleIds(result);
  for (const id of ["title-empty", "image-megapixels", "file-extension", "keywords-duplicate"]) {
    assert.ok(ids.includes(id), `expected ${id} in ${ids.join(",")}`);
  }
  const extensionFiles = result.findings.filter((f) => f.ruleId === "file-extension").map((f) => f.file).sort();
  assert.deepEqual(extensionFiles, ["badge.png", "badge.svg"]);
});

test("Wirestock enforces the 6 MP photo floor at the boundary", () => {
  const csv = 'Filename,Title,Description,Keywords\na.jpg,"Harbor at dusk with boats","Boats in a harbor.","harbor,boats,dusk"\n';
  const atFloor = checkBatch({ dir: batch({ "a.jpg": jpegFixture({ width: 3000, height: 2000 }), "metadata.csv": csv }), platform: "wirestock" });
  assert.ok(!ruleIds(atFloor).includes("image-megapixels"), JSON.stringify(atFloor.findings));
  const below = checkBatch({ dir: batch({ "a.jpg": jpegFixture({ width: 2999, height: 2000 }), "metadata.csv": csv }), platform: "wirestock" });
  assert.ok(ruleIds(below).includes("image-megapixels"), JSON.stringify(below.findings));
});

test("Storyblocks profile matches the verified official contributor FAQ", () => {
  const p = loadProfile("storyblocks");
  assert.equal(p.id, "storyblocks");
  assert.equal(p.name, "Storyblocks");
  assert.deepEqual([...p.files.extensions].sort(), [".mov", ".mp4", ".r3d", ".zip"]);
  assert.deepEqual(p.csv.headers, ["OriginalFilename", "Title", "Description", "Keywords"]);
  assert.equal(p.csv.titleField, "Title");
  assert.equal(p.csv.categoryField, null);
  assert.equal(p.metadata.categoryRequired, false);
  assert.equal(p.metadata.titleMaxChars, 140);
  assert.equal(p.metadata.keywordsMin, 6);
  assert.equal(p.metadata.keywordsMax, 100);
  // Not published as a single number (size depends on resolution) or not
  // expressible in a profile field, so left unset rather than guessed.
  for (const key of ["keywordsWarnAt", "titleMinWords", "titleWarnChars", "filenameMaxChars"]) {
    assert.equal(p.metadata[key], null, key);
  }
  assert.equal(p.files.maxBytes, null);
  assert.deepEqual(p.files.maxBytesByExtension, {});
  assert.equal(p.csv.maxBytes, null);
  assert.equal(p.csv.maxRows, null);
  assert.equal(p.lastVerified, "2026-12-14");

  for (const url of [
    "https://contribute-faq.storyblocks.com/en/articles/4543771-what-are-the-submission-requirements-for-video-and-animations",
    "https://contribute-faq.storyblocks.com/en/articles/12685225-vertical-video-submission-faqs",
    "https://contribute-faq.storyblocks.com/en/articles/4543732-what-are-the-metadata-submission-requirements",
    "https://contribute-faq.storyblocks.com/en/articles/4571000-how-do-i-tag-my-content",
  ]) {
    assert.ok(p.sources.some((s) => s.url === url && s.verified === p.lastVerified), url);
  }
  assert.ok(p.sources.every((s) => s.url.startsWith("https://") && s.label && s.verified));

  const notes = p.notes.join("\n").toLowerCase();
  for (const required of ["must be submitted as an mov file", "1920x1080", "23.98", "50,000 kbps", "at most 3 minutes", "4 gb", "6 gb", "vertical", "16 characters", "shutterstock or pond5", "diegetic"]) {
    assert.ok(notes.includes(required), `expected notes to mention ${required}`);
  }
});

test("Storyblocks valid example batch passes", () => {
  const result = checkBatch({ dir: join(root, "examples", "storyblocks-valid"), platform: "storyblocks" });
  assert.equal(result.ok, true, JSON.stringify(result.findings));
  assert.ok(result.findings.every((f) => f.severity !== "error"), JSON.stringify(result.findings));
  assert.equal(result.rowsChecked, 1);
  assert.equal(result.filesChecked, 1);
});

test("Storyblocks invalid example batch fails with verified checks", () => {
  const result = checkBatch({ dir: join(root, "examples", "storyblocks-invalid"), platform: "storyblocks" });
  assert.equal(result.ok, false);
  const ids = ruleIds(result);
  for (const id of ["file-extension", "title-too-long", "keywords-too-few"]) {
    assert.ok(ids.includes(id), `expected ${id} in ${ids.join(",")}`);
  }
  const extensionFiles = result.findings.filter((f) => f.ruleId === "file-extension").map((f) => f.file).sort();
  assert.deepEqual(extensionFiles, ["skyline.jpg", "traffic.avi"]);
});

test("Storyblocks enforces the 140-character title cap and the 6 to 100 keyword range at the boundaries", () => {
  const kw = (n) => Array.from({ length: n }, (_, i) => `tag${i + 1}`).join(",");
  const run = (title, keywords) => ruleIds(checkBatch({
    dir: batch({ "a.mp4": Buffer.alloc(0), "metadata.csv": `OriginalFilename,Title,Description,Keywords\na.mp4,"${title}","A clip.","${keywords}"\n` }),
    platform: "storyblocks",
  }));
  const ok = run("x".repeat(140), kw(6));
  assert.ok(!ok.includes("title-too-long") && !ok.includes("keywords-too-few"), ok.join(","));
  assert.ok(run("x".repeat(141), kw(6)).includes("title-too-long"));
  assert.ok(run("A short clip title here", kw(5)).includes("keywords-too-few"));
  assert.ok(!run("A short clip title here", kw(100)).includes("keywords-too-many"));
  assert.ok(run("A short clip title here", kw(101)).includes("keywords-too-many"));
});

test("Alamy profile carries the official photo, vector and tag limits", () => {
  const p = loadProfile("alamy");
  assert.deepEqual(p.csv.headers, ["Filename", "Caption", "Tags"]);
  assert.equal(p.csv.titleField, "Caption");
  assert.equal(p.csv.keywordsField, "Tags");
  assert.deepEqual(p.files.extensions, [".jpg", ".jpeg", ".eps"]);
  assert.equal(p.files.image.minMegapixels, 5.7);
  assert.equal(p.metadata.keywordsMin, 5);
  assert.equal(p.metadata.keywordsMax, 50);
  assert.equal(p.lastVerified, "2026-12-12");
  const notes = p.notes.join("\n");
  assert.match(notes, /AI-generated/);
  assert.match(notes, /IPTC Description becomes the caption/);
  assert.match(notes, /supertags/);
  assert.ok(p.sources.some((s) => s.url.startsWith("https://www.alamy.com/help/contributor-uploading/")));
  assert.ok(p.sources.some((s) => s.url.startsWith("https://www.alamy.com/myupload/help/AIM-InstructionManual.pdf")));
  assert.ok(p.sources.some((s) => s.url.startsWith("https://acontribhelp.wpengine.com/how-to-sell-vectors/")));
});

test("Alamy caption, tag range, megapixel floor and EPS-only vectors are enforced", () => {
  const headers = "Filename,Caption,Tags";
  const eps = "%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 1000 1000\nshowpage\n%%EOF\n";
  const valid = batch({
    "lake.jpg": jpegFixture({ width: 4000, height: 3000 }),
    "flat-sun.eps": eps,
    "metadata.csv": `${headers}\n`
      + 'lake.jpg,A calm mountain lake at sunrise,"lake,sunrise,mountains,reflection,water,landscape,nature,morning,calm,scenic"\n'
      + 'flat-sun.eps,Flat sun icon in warm tones,"sun,icon,flat,summer,weather,sunshine,warm,minimal,vector,illustration"\n',
  });
  const validResult = checkBatch({ dir: valid, platform: "alamy" });
  assert.equal(validResult.ok, true, JSON.stringify(validResult.findings));
  assert.equal(validResult.findings.length, 0);

  const bad = batch({
    "small.jpg": jpegFixture({ width: 100, height: 100 }),
    "graphic.svg": '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000"></svg>',
    "metadata.csv": `${headers}\n`
      + 'small.jpg,,"sun,field"\n'
      + `graphic.svg,Flat sun graphic,"${Array.from({ length: 51 }, (_, i) => `tag${i + 1}`).join(",")}"\n`,
  });
  const ids = ruleIds(checkBatch({ dir: bad, platform: "alamy" }));
  for (const id of ["title-empty", "keywords-too-few", "keywords-too-many", "image-megapixels", "file-extension"]) {
    assert.ok(ids.includes(id), `expected ${id} in ${ids.join(",")}`);
  }

  const wrong = batch({
    "a.jpg": jpegFixture({ width: 4000, height: 3000 }),
    "metadata.csv": 'Filename,Title,Keywords\na.jpg,A sunny field,"sun,field,grass,sky,summer"\n',
  });
  assert.ok(ruleIds(checkBatch({ dir: wrong, platform: "alamy" })).includes("csv-headers"));
});

test("Alamy example batches: valid passes and invalid fails", () => {
  const valid = checkBatch({ dir: join(root, "examples", "alamy"), platform: "alamy" });
  assert.equal(valid.ok, true, JSON.stringify(valid.findings));
  assert.equal(valid.findings.length, 0);

  const invalid = checkBatch({ dir: join(root, "examples", "alamy-invalid"), platform: "alamy" });
  assert.equal(invalid.ok, false);
  const ids = ruleIds(invalid);
  for (const id of ["title-empty", "keywords-too-few", "keywords-too-many", "image-megapixels", "file-extension"]) {
    assert.ok(ids.includes(id), `expected ${id} in ${ids.join(",")}`);
  }
});

test("Envato Elements profile carries the verified limits", () => {
  const p = loadProfile("envato-elements");
  assert.equal(p.id, "envato-elements");
  assert.deepEqual(p.files.extensions, [".jpg", ".jpeg"]);
  assert.equal(p.files.image.minMegapixels, 4);
  assert.equal(p.files.image.maxMegapixels, 80);
  assert.deepEqual(p.files.image.megapixelExtensions, [".jpg", ".jpeg"]);
  assert.equal(p.metadata.titleMaxChars, 100);
  assert.equal(p.metadata.keywordsMax, 50);
  assert.equal(p.metadata.keywordsMin, 1);
  assert.deepEqual(p.csv.headers, ["File name", "Item Title", "Tags", "Description", "Location"]);
  assert.equal(p.csv.filenameField, "File name");
  assert.equal(p.csv.titleField, "Item Title");
  assert.equal(p.csv.keywordsField, "Tags");
  assert.equal(p.lastVerified, "2026-12-12");
  assert.ok(p.sources.some((s) => s.url.startsWith("https://help.author.envato.com/hc/en-us/articles/360000470846")));
  assert.ok(p.sources.some((s) => s.url.startsWith("https://help.author.envato.com/hc/en-us/articles/360000471066")));
});

test("Envato Elements valid example batch passes", () => {
  const result = checkBatch({ dir: join(root, "examples", "envato-elements", "valid"), platform: "envato-elements" });
  assert.equal(result.ok, true, JSON.stringify(result.findings));
  assert.equal(result.findings.length, 0);
});

test("Envato Elements invalid batch fires title, keyword, size and extension rules", () => {
  const result = checkBatch({ dir: join(root, "examples", "envato-elements", "invalid"), platform: "envato-elements" });
  const ids = ruleIds(result);
  for (const id of ["title-too-long", "keywords-too-many", "image-megapixels", "file-extension"]) {
    assert.ok(ids.includes(id), `expected ${id} in ${ids.join(",")}`);
  }
  assert.equal(result.ok, false);
});

test("Envato Elements accepts 50 tags and rejects 51", () => {
  const fifty = Array.from({ length: 50 }, (_, i) => `k${i}`).join(",");
  const fiftyOne = Array.from({ length: 51 }, (_, i) => `k${i}`).join(",");
  const okDir = batch({
    "photo.jpg": jpegFixture({ width: 3000, height: 2000 }),
    "metadata.csv": `File name,Item Title,Tags,Description,Location\nphoto.jpg,Sunny field,"${fifty}",,\n`,
  });
  assert.equal(checkBatch({ dir: okDir, platform: "envato-elements" }).ok, true, JSON.stringify(checkBatch({ dir: okDir, platform: "envato-elements" }).findings));
  const badDir = batch({
    "photo.jpg": jpegFixture({ width: 3000, height: 2000 }),
    "metadata.csv": `File name,Item Title,Tags,Description,Location\nphoto.jpg,Sunny field,"${fiftyOne}",,\n`,
  });
  assert.ok(ruleIds(checkBatch({ dir: badDir, platform: "envato-elements" })).includes("keywords-too-many"));
});

test("Envato Elements rejects images below 4 and above 80 megapixels", () => {
  const small = batch({
    "photo.jpg": jpegFixture({ width: 100, height: 100 }),
    "metadata.csv": "File name,Item Title,Tags,Description,Location\nphoto.jpg,Small,\"sun,field\",,\n",
  });
  assert.ok(ruleIds(checkBatch({ dir: small, platform: "envato-elements" })).includes("image-megapixels"));
  const large = batch({
    "photo.jpg": jpegFixture({ width: 10000, height: 9000 }),
    "metadata.csv": "File name,Item Title,Tags,Description,Location\nphoto.jpg,Big panorama,\"sun,field\",,\n",
  });
  assert.ok(ruleIds(checkBatch({ dir: large, platform: "envato-elements" })).includes("image-megapixels"));
});

test("Motion Array profile carries the verified photo and footage limits", () => {
  const p = loadProfile("motion-array");
  assert.equal(p.id, "motion-array");
  assert.equal(p.name, "Motion Array");
  assert.deepEqual([...p.files.extensions].sort(), [".jpeg", ".jpg", ".mov", ".mp4", ".png"]);
  assert.deepEqual(p.csv.headers, ["Filename", "Title", "Description", "Keywords"]);
  assert.equal(p.csv.filenameField, "Filename");
  assert.equal(p.csv.titleField, "Title");
  assert.equal(p.csv.keywordsField, "Keywords");
  assert.equal(p.metadata.titleMaxChars, 40);
  assert.deepEqual(p.metadata.titleMaxCharsExtensions, [".mov", ".mp4"]);
  assert.equal(p.metadata.keywordsMax, 20);
  assert.equal(p.metadata.keywordsMin, null);
  assert.equal(p.files.image.minMegapixels, null);
  assert.equal(p.files.image.maxMegapixels, null);
  assert.equal(p.lastVerified, "2026-12-24");
  assert.ok(p.sources.some((s) => s.url === "https://www.motionartistshub.com/helpcenter/motion-array-upload-rules" && s.verified === p.lastVerified));
  assert.ok(p.sources.some((s) => s.url === "https://www.motionartistshub.com/footage/best-practices-when-creating-footage-submissions" && s.verified === p.lastVerified));
  assert.ok(p.sources.some((s) => s.url === "https://www.motionartistshub.com/photos/get-your-submissions-noticed---10-tips-for-tags" && s.verified === p.lastVerified));
  assert.ok(p.sources.every((s) => s.url.startsWith("https://") && s.label && s.verified));
  assert.match(p.notes.join("\n"), /3840/);
  assert.match(p.notes.join("\n"), /20 tags/);
});

test("Motion Array valid example batch passes", () => {
  const result = checkBatch({ dir: join(root, "examples", "motion-array", "valid"), platform: "motion-array" });
  assert.equal(result.ok, true, JSON.stringify(result.findings));
  assert.equal(result.findings.length, 0, JSON.stringify(result.findings));
});

test("Motion Array invalid example batch fails with verified checks", () => {
  const result = checkBatch({ dir: join(root, "examples", "motion-array", "invalid"), platform: "motion-array" });
  assert.equal(result.ok, false);
  const ids = ruleIds(result);
  for (const id of ["title-too-long", "keywords-too-many", "file-extension"]) {
    assert.ok(ids.includes(id), `expected ${id} in ${ids.join(",")}`);
  }
});

test("Motion Array applies the 40-character title cap to footage only", () => {
  const tags20 = Array.from({ length: 20 }, (_, i) => `tag${i}`).join(",");
  const photoDir = batch({
    "photo.jpg": jpegFixture({ width: 4000, height: 3000 }),
    "metadata.csv": `Filename,Title,Description,Keywords\nphoto.jpg,${"x".repeat(48)},Short description,"${tags20}"\n`,
  });
  const photoIds = ruleIds(checkBatch({ dir: photoDir, platform: "motion-array" }));
  assert.ok(!photoIds.includes("title-too-long"), `unexpected title cap for photo: ${photoIds.join(",")}`);
  const okDir = batch({
    "clip.mp4": Buffer.alloc(0),
    "metadata.csv": `Filename,Title,Description,Keywords\nclip.mp4,${"x".repeat(40)},Short description,"${tags20}"\n`,
  });
  const okIds = ruleIds(checkBatch({ dir: okDir, platform: "motion-array" }));
  assert.ok(!okIds.includes("title-too-long"), `unexpected title cap at 40: ${okIds.join(",")}`);
  const badDir = batch({
    "clip.mp4": Buffer.alloc(0),
    "metadata.csv": `Filename,Title,Description,Keywords\nclip.mp4,${"x".repeat(41)},Short description,"${tags20}"\n`,
  });
  const badIds = ruleIds(checkBatch({ dir: badDir, platform: "motion-array" }));
  assert.ok(badIds.includes("title-too-long"));
  const tagsDir = batch({
    "photo.jpg": jpegFixture({ width: 4000, height: 3000 }),
    "metadata.csv": `Filename,Title,Description,Keywords\nphoto.jpg,Short title,Short description,"${tags20},tag20"\n`,
  });
  assert.ok(ruleIds(checkBatch({ dir: tagsDir, platform: "motion-array" })).includes("keywords-too-many"));
});

test("Envato Elements rejects non-JPG files and overlong titles", () => {
  const dir = batch({
    "photo.png": encodePng(3000, 2000, () => [0, 0, 0, 255]),
    "metadata.csv": `File name,Item Title,Tags,Description,Location\nphoto.png,${"x".repeat(101)},"sun,field",,\n`,
  });
  const ids = ruleIds(checkBatch({ dir, platform: "envato-elements" }));
  assert.ok(ids.includes("file-extension"));
  assert.ok(ids.includes("title-too-long"));
});

// The Dreamstime example batch: the official CSV headers (three category
// columns, the filename with its extension) and an image the profile accepts.
test("a Dreamstime batch with the official CSV headers passes", () => {
  const result = checkBatch({ dir: join(root, "examples", "dreamstime"), platform: "dreamstime" });
  assert.equal(result.ok, true, JSON.stringify(result.findings));
  assert.equal(result.findings.length, 0);
});

// The Adobe Stock example batch: the profile's CSV headers, a photo above
// the megapixel floor and an SVG inside the artboard range.
test("the Adobe Stock example batch passes", () => {
  const result = checkBatch({ dir: join(root, "examples", "adobe-stock"), platform: "adobe-stock" });
  assert.equal(result.ok, true, JSON.stringify(result.findings));
  assert.equal(result.findings.length, 0);
});

// The Freepik example batch: a semicolon-delimited CSV with the profile's
// headers, one row with Prompt and Model filled in and one without.
test("the Freepik example batch passes", () => {
  const dir = join(root, "examples", "freepik");
  const [header] = readFileSync(join(dir, "metadata.csv"), "utf8").split(/\r?\n/);
  assert.equal(header, "File name;Title;Keywords;Prompt;Model");
  const result = checkBatch({ dir, platform: "freepik" });
  assert.equal(result.ok, true, JSON.stringify(result.findings));
  assert.equal(result.findings.length, 0, JSON.stringify(result.findings));
  assert.equal(result.rowsChecked, 2);
  assert.equal(result.filesChecked, 2);
});

test("keywords that share a word stem warn, distinct words do not", () => {
  const cases = [
    ["sunset,sunsets,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["running,run,shoe,marathon,race day", "keywords-stem-duplicate"],
    ["sun,sunset,beach,ocean,orange sky", null],
    ["glasses,glass,beach,ocean,orange sky", null],
  ];
  for (const [keywords, expected] of cases) {
    const dir = batch({
      "sun.svg": '<svg xmlns="http://www.w3.org/2000/svg" width="5000" height="5000"><circle cx="2500" cy="2500" r="1000" fill="#f5a623"/></svg>',
      "metadata.csv": `Filename,Title,Keywords,Category,Releases\nsun.svg,Flat sun icon over the sea,"${keywords}",8,\n`,
    });
    const ids = ruleIds(checkBatch({ dir, platform: "adobe-stock" }));
    if (expected) {
      assert.ok(ids.includes(expected), `${keywords}: expected ${expected}, got ${ids.join(", ")}`);
    } else {
      assert.ok(!ids.includes("keywords-stem-duplicate"), `${keywords}: unexpected ${expected}`);
    }
  }
});

test("keyword stems cover s-ending singulars, silent-e verbs and consonant-y pasts", () => {
  const cases = [
    ["bus,buses,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["gas,gases,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["lens,lenses,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["dance,dancing,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["make,making,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["hike,hiking,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["dance,danced,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["study,studied,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["carry,carried,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["study,studies,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["wave,waves,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["house,houses,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["status,statuses,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["apple,apples,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["walk,walking,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["2d,3d,beach,ocean,orange sky", null],
    ["plan,plane,beach,ocean,orange sky", null],
    ["cap,cape,beach,ocean,orange sky", null],
    ["green house,greenhouse,beach,ocean,orange sky", null],
    ["C++,C#,beach,ocean,orange sky", null],
    ["a3,a4,beach,ocean,orange sky", null],
    ["glasses,glass,beach,ocean,orange sky", null],
    ["sun,sunset,beach,ocean,orange sky", null],
    ["hop,hopping,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["hope,hoping,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["hoping,hopping,beach,ocean,orange sky", null],
    ["taping,tapping,beach,ocean,orange sky", null],
    ["tape,taping,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["fill,filling,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["call,called,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["plan,planning,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["open,opening,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["box,boxing,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["mix,mixed,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["play,playing,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["cookie,cookies,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["movie,movies,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["selfie,selfies,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["speed,speeding,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["proceed,proceeding,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["string,stringing,beach,ocean,orange sky", "keywords-stem-duplicate"],
    ["hop,hoping,beach,ocean,orange sky", null],
  ];
  for (const [keywords, expected] of cases) {
    const dir = batch({
      "sun.svg": '<svg xmlns="http://www.w3.org/2000/svg" width="5000" height="5000"><circle cx="2500" cy="2500" r="1000" fill="#f5a623"/></svg>',
      "metadata.csv": `Filename,Title,Keywords,Category,Releases\nsun.svg,Flat sun icon over the sea,"${keywords}",8,\n`,
    });
    const ids = ruleIds(checkBatch({ dir, platform: "adobe-stock" }));
    if (expected) {
      assert.ok(ids.includes(expected), `${keywords}: expected ${expected}, got ${ids.join(", ")}`);
    } else {
      assert.ok(!ids.includes("keywords-stem-duplicate"), `${keywords}: unexpected ${expected}`);
    }
  }
});

test("rawpixel profile leaves every limit null and cites official pages", () => {
  const p = loadProfile("rawpixel");
  assert.equal(p.id, "rawpixel");
  assert.equal(p.name, "rawpixel");
  assert.deepEqual([...p.files.extensions].sort(), [".jpeg", ".jpg", ".mov", ".mp4", ".png"]);
  assert.deepEqual(p.csv.headers, ["Filename", "Title", "Description", "Keywords"]);
  assert.equal(p.csv.categoryField, null);
  assert.equal(p.metadata.categoryRequired, false);
  // rawpixel publishes no contributor limits, so every limit stays null
  // rather than being guessed.
  for (const key of ["keywordsMin", "keywordsMax", "keywordsWarnAt", "titleMaxChars", "titleMinWords", "titleWarnChars", "filenameMaxChars"]) {
    assert.equal(p.metadata[key], null, key);
  }
  assert.equal(p.files.maxBytes, null);
  assert.deepEqual(p.files.maxBytesByExtension, {});
  assert.equal(p.files.image.minMegapixels, null);
  assert.equal(p.files.image.maxMegapixels, null);
  assert.equal(p.files.image.maxSide, null);
  assert.equal(p.files.image.minShortestSide, null);
  assert.equal(p.csv.maxBytes, null);
  assert.equal(p.csv.maxRows, null);
  assert.equal(p.lastVerified, "2026-12-20");

  assert.ok(p.sources.length >= 3);
  assert.ok(p.sources.every((s) => s.url.startsWith("https://www.rawpixel.com/") && s.label && s.verified === p.lastVerified));
  assert.ok(p.sources.some((s) => s.url === "https://www.rawpixel.com/about"));
  assert.ok(p.sources.some((s) => s.url === "https://www.rawpixel.com/join-us"));

  const notes = p.notes.join("\n").toLowerCase();
  for (const required of ["in-house", "no contributor", "user content", "null"]) {
    assert.ok(notes.includes(required), `expected notes to mention ${required}`);
  }
});

test("rawpixel valid example batch passes", () => {
  const dir = join(root, "examples", "rawpixel-valid");
  const result = checkBatch({ dir, platform: "rawpixel" });
  assert.equal(result.ok, true, JSON.stringify(result.findings));
  assert.equal(result.findings.length, 0, JSON.stringify(result.findings));
  assert.equal(result.rowsChecked, 2);
  assert.equal(result.filesChecked, 2);
});

test("rawpixel invalid example batch fails with generic checks only", () => {
  const dir = join(root, "examples", "rawpixel-invalid");
  const result = checkBatch({ dir, platform: "rawpixel" });
  assert.equal(result.ok, false);
  const ids = ruleIds(result);
  for (const id of ["title-empty", "keywords-duplicate", "file-extension"]) {
    assert.ok(ids.includes(id), `expected ${id} in ${ids.join(",")}`);
  }
  const extensionFiles = result.findings.filter((f) => f.ruleId === "file-extension").map((f) => f.file);
  assert.deepEqual(extensionFiles, ["spinner.gif"]);
  // No numeric limit is verified for rawpixel, so no numeric rule may fire.
  for (const id of ["image-megapixels", "keywords-too-few", "keywords-too-many", "title-too-long", "file-too-large"]) {
    assert.ok(!ids.includes(id), `unexpected ${id}`);
  }
});

test("Artgrid profile carries verified official specs and leaves unverified limits null", () => {
  const p = loadProfile("artgrid");
  assert.equal(p.id, "artgrid");
  assert.equal(p.name, "Artgrid");
  assert.deepEqual([...p.files.extensions].sort(), [".mov", ".mp4", ".mxf"]);
  assert.equal(p.files.maxBytes, 20 * 1024 ** 3);
  assert.deepEqual(p.files.maxBytesByExtension, {});
  assert.deepEqual(p.csv.headers, ["Filename", "Title", "Description", "Keywords"]);
  assert.equal(p.csv.filenameField, "Filename");
  assert.equal(p.csv.titleField, "Title");
  assert.equal(p.csv.keywordsField, "Keywords");
  assert.equal(p.csv.categoryField, null);
  assert.equal(p.metadata.categoryRequired, false);
  for (const key of ["keywordsMin", "keywordsMax", "keywordsWarnAt", "titleMaxChars", "titleMinWords", "titleWarnChars", "filenameMaxChars"]) {
    assert.equal(p.metadata[key], null, key);
  }
  assert.equal(p.files.image.minMegapixels, null);
  assert.equal(p.files.image.maxMegapixels, null);
  assert.equal(p.files.image.maxSide, null);
  assert.equal(p.files.image.minShortestSide, null);
  assert.equal(p.lastVerified, "2026-12-23");

  assert.ok(p.sources.length >= 3);
  assert.ok(p.sources.every((s) => s.url.startsWith("https://filmmakershub.artlist.io/") && s.label && s.verified === p.lastVerified));

  const notes = p.notes.join("\n").toLowerCase();
  for (const required of ["20 gb", "5-35 seconds", "no audio", "backstage", "2k-12k"]) {
    assert.ok(notes.includes(required), `expected notes to mention ${required}`);
  }
});

test("Artgrid valid example batch passes", () => {
  const dir = join(root, "examples", "artgrid-valid");
  const result = checkBatch({ dir, platform: "artgrid" });
  assert.equal(result.ok, true, JSON.stringify(result.findings));
  assert.ok(result.findings.every((f) => f.severity !== "error"), JSON.stringify(result.findings));
  assert.equal(result.rowsChecked, 1);
  assert.equal(result.filesChecked, 1);
});

test("Artgrid invalid example batch fails without inventing metadata numeric limits", () => {
  const dir = join(root, "examples", "artgrid-invalid");
  const result = checkBatch({ dir, platform: "artgrid" });
  assert.equal(result.ok, false);
  const ids = ruleIds(result);
  for (const id of ["file-extension", "title-empty", "keywords-duplicate"]) {
    assert.ok(ids.includes(id), `expected ${id} in ${ids.join(",")}`);
  }
  const extensionFiles = result.findings.filter((f) => f.ruleId === "file-extension").map((f) => f.file).sort();
  assert.deepEqual(extensionFiles, ["skyline.jpg", "traffic.avi"]);
  for (const id of ["image-megapixels", "keywords-too-few", "keywords-too-many", "title-too-long"]) {
    assert.ok(!ids.includes(id), `unexpected unverified rule ${id}`);
  }
});
