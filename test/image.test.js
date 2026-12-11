import assert from "node:assert/strict";
import test from "node:test";
import { imageSize, epsSize, jpegHasExifGps, svgSize } from "../src/core/image.js";
import { pngAlphaMargin } from "../src/core/png-alpha.js";
import { encodePng, encodePalettePng } from "../src/core/png-encode.js";
import { jpegFixture } from "./helpers.js";

test("PNG dimensions and alpha margin", () => {
  const png = encodePng(100, 80, (x, y) => (x >= 10 && x < 90 && y >= 5 && y < 75 ? [255, 0, 0, 255] : [0, 0, 0, 0]));
  assert.deepEqual(imageSize(png, ".png"), { format: "png", width: 100, height: 80 });
  const margin = pngAlphaMargin(png);
  assert.equal(margin.supported, true);
  assert.deepEqual(margin.margin, { left: 10, top: 5, right: 10, bottom: 5 });
});

test("fully transparent PNG is reported empty", () => {
  const png = encodePng(10, 10, () => [0, 0, 0, 0]);
  assert.equal(pngAlphaMargin(png).empty, true);
});

test("16-bit RGBA PNG alpha margin", () => {
  const png = encodePng(64, 32, (x, y) => (x >= 16 && x < 56 && y >= 4 && y < 28 ? [0xffff, 0, 0, 0xffff] : [0, 0, 0, 0]), { bitDepth: 16 });
  assert.deepEqual(imageSize(png, ".png"), { format: "png", width: 64, height: 32 });
  const margin = pngAlphaMargin(png);
  assert.equal(margin.supported, true);
  assert.deepEqual(margin.margin, { left: 16, top: 4, right: 8, bottom: 4 });
});

test("16-bit PNG low-byte-only alpha counts as opaque", () => {
  const png = encodePng(16, 16, () => [0, 0, 0, 0x00ff], { bitDepth: 16 });
  const margin = pngAlphaMargin(png);
  assert.equal(margin.supported, true);
  assert.equal(margin.empty, false);
  assert.deepEqual(margin.margin, { left: 0, top: 0, right: 0, bottom: 0 });
});

test("16-bit grey+alpha PNG alpha margin", () => {
  const png = encodePng(20, 10, (x, y) => (x >= 5 && x < 15 && y >= 2 && y < 8 ? [0x8000, 0x8000] : [0, 0]), { bitDepth: 16, colorType: 4 });
  const margin = pngAlphaMargin(png);
  assert.equal(margin.supported, true);
  assert.deepEqual(margin.margin, { left: 5, top: 2, right: 5, bottom: 2 });
});

test("palette PNG with tRNS measures the transparent margin", () => {
  const png = encodePalettePng(100, 80,
    (x, y) => (x >= 20 && x < 80 && y >= 10 && y < 70 ? 1 : 0),
    [[255, 0, 0], [0, 255, 0]],
    [0, 255]);
  assert.deepEqual(imageSize(png, ".png"), { format: "png", width: 100, height: 80 });
  const margin = pngAlphaMargin(png);
  assert.equal(margin.supported, true);
  assert.equal(margin.empty, false);
  assert.deepEqual(margin.margin, { left: 20, top: 10, right: 20, bottom: 10 });
});

test("palette PNG without tRNS is fully opaque", () => {
  const png = encodePalettePng(6, 4, () => 0, [[1, 2, 3]], null);
  const margin = pngAlphaMargin(png);
  assert.equal(margin.supported, true);
  assert.equal(margin.empty, false);
  assert.deepEqual(margin.margin, { left: 0, top: 0, right: 0, bottom: 0 });
});

test("palette PNG with short tRNS treats missing entries as opaque", () => {
  // tRNS covers only index 0; index 1 has no entry and must be opaque.
  const png = encodePalettePng(8, 2,
    (x) => (x >= 2 && x < 6 ? 1 : 0),
    [[10, 20, 30], [40, 50, 60]],
    [0]);
  const margin = pngAlphaMargin(png);
  assert.equal(margin.supported, true);
  assert.deepEqual(margin.margin, { left: 2, top: 0, right: 2, bottom: 0 });
});

test("palette PNG with fully transparent tRNS is reported empty", () => {
  const png = encodePalettePng(5, 5, () => 0, [[9, 9, 9]], [0]);
  assert.equal(pngAlphaMargin(png).empty, true);
});

test("palette PNG without PLTE is unsupported", () => {
  const png = encodePalettePng(5, 5, () => 0, [[9, 9, 9]], null);
  const plteAt = 8 + 12 + 13; // signature + IHDR chunk; PLTE is the next chunk
  const len = png.readUInt32BE(plteAt - 4);
  const stripped = Buffer.concat([png.subarray(0, plteAt - 4), png.subarray(plteAt + 8 + len)]);
  const margin = pngAlphaMargin(stripped);
  assert.equal(margin.supported, false);
  assert.equal(margin.reason, "missing PLTE");
});

test("GIF dimensions", () => {
  const buf = Buffer.alloc(10);
  buf.write("GIF89a", 0, "ascii");
  buf.writeUInt16LE(320, 6); buf.writeUInt16LE(240, 8);
  assert.deepEqual(imageSize(buf, ".gif"), { format: "gif", width: 320, height: 240 });
});

test("WebP VP8X dimensions", () => {
  const buf = Buffer.alloc(30);
  buf.write("RIFF", 0, "ascii"); buf.write("WEBP", 8, "ascii"); buf.write("VP8X", 12, "ascii");
  buf[24] = 0xff; buf[25] = 0x03; buf[26] = 0x00; // width-1 = 1023
  buf[27] = 0xff; buf[28] = 0x01; buf[29] = 0x00; // height-1 = 511
  assert.deepEqual(imageSize(buf, ".webp"), { format: "webp", width: 1024, height: 512 });
});

test("JPEG dimensions from SOF0", () => {
  const buf = jpegFixture({ width: 2400, height: 1800 });
  assert.deepEqual(imageSize(buf, ".jpg"), { format: "jpeg", width: 2400, height: 1800 });
  assert.equal(jpegHasExifGps(buf), null);
});

test("JPEG EXIF GPS pointer detection", () => {
  assert.equal(jpegHasExifGps(jpegFixture({ gps: true })), true);
  assert.equal(jpegHasExifGps(jpegFixture({ gps: false })), false);
});

test("SVG size from attributes and viewBox", () => {
  assert.deepEqual(svgSize('<svg width="5000" height="5000"></svg>'), { format: "svg", width: 5000, height: 5000 });
  assert.deepEqual(svgSize('<svg viewBox="0 0 800 600"></svg>'), { format: "svg", width: 800, height: 600 });
  assert.equal(svgSize("<html></html>"), null);
});

test("EPS size from %%BoundingBox", () => {
  const eps = "%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 612 792\n%%EOF\n";
  assert.deepEqual(epsSize(eps), { format: "eps", width: 612, height: 792 });
});

test("EPS prefers %%HiResBoundingBox over the integer box", () => {
  const eps = "%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 612 792\n%%HiResBoundingBox: 0 0 612.5 792.25\n%%EOF\n";
  assert.deepEqual(epsSize(eps), { format: "eps", width: 613, height: 792 });
});

test("EPS (atend) reads the trailing bounding box", () => {
  const eps = "%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: (atend)\n%%Pages: 1\n%%Trailer\n%%BoundingBox: 10 20 410 320\n%%EOF\n";
  assert.deepEqual(epsSize(eps), { format: "eps", width: 400, height: 300 });
});

test("imageSize detects EPS by extension and by PostScript magic", () => {
  const eps = Buffer.from("%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 200 100\n%%EOF\n", "latin1");
  assert.deepEqual(imageSize(eps, ".eps"), { format: "eps", width: 200, height: 100 });
  // An unknown extension falls through to the PostScript magic bytes.
  assert.deepEqual(imageSize(eps, ".tmp"), { format: "eps", width: 200, height: 100 });
  assert.equal(imageSize(Buffer.from("plain text", "latin1"), ".eps"), null);
});
