import assert from "node:assert/strict";
import test from "node:test";
import { csvToObjects, parseCsv } from "../src/core/csv.js";

test("parseCsv handles quoted commas and escaped quotes", () => {
  const rows = parseCsv('Filename,Title,Keywords\na.jpg,"Hello, ""world""","sun,icon,flat"\n');
  assert.deepEqual(rows[1], ["a.jpg", 'Hello, "world"', "sun,icon,flat"]);
});

test("parseCsv strips BOM and handles CRLF and embedded newlines", () => {
  const rows = parseCsv("\ufeffFilename,Title\r\na.jpg,\"line one\nline two\"\r\n");
  assert.equal(rows[0][0], "Filename");
  assert.equal(rows[1][1], "line one\nline two");
});

test("parseCsv throws on unterminated quote", () => {
  assert.throws(() => parseCsv('a,b\n"x,y'), /Unterminated/);
});

test("csvToObjects maps headers and trims values", () => {
  const { headers, records } = csvToObjects(parseCsv("Filename, Title \na.jpg,  Sun  \n"));
  assert.deepEqual(headers, ["Filename", "Title"]);
  assert.equal(records[0].Title, "Sun");
  assert.equal(records[0].__line, 2);
});
