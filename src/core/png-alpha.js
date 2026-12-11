import { inflateSync } from "node:zlib";

// Decode an 8-bit or 16-bit, non-interlaced PNG and measure the transparent
// margin around the opaque content. Supported colour types: 0 (grey), 2 (RGB),
// 3 (palette, tRNS honoured), 4 (grey+alpha), 6 (RGBA). Interlaced files and
// other bit depths return { supported: false, reason } so callers can report
// a skip.
export function pngAlphaMargin(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 8) return { supported: false, reason: "not a PNG buffer" };
  let off = 8;
  let width = 0; let height = 0; let bitDepth = 0; let colorType = -1; let interlace = 0;
  let palette = null; let trns = null;
  const idat = [];
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString("ascii", off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === "IHDR") {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4);
      bitDepth = data[8]; colorType = data[9]; interlace = data[12];
    } else if (type === "PLTE") palette = Buffer.from(data);
    else if (type === "tRNS") trns = Buffer.from(data);
    else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
    off += 12 + len;
  }
  if (!width || !height) return { supported: false, reason: "missing IHDR" };
  if (bitDepth !== 8 && bitDepth !== 16) return { supported: false, reason: `bit depth ${bitDepth} not supported` };
  if (interlace !== 0) return { supported: false, reason: "interlaced PNG not supported" };
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[colorType];
  if (!channels) return { supported: false, reason: `colour type ${colorType} not supported` };
  if (colorType === 3 && !palette) return { supported: false, reason: "missing PLTE" };
  if (colorType === 3 && bitDepth !== 8) return { supported: false, reason: "palette requires 8-bit depth" };
  let raw;
  try { raw = inflateSync(Buffer.concat(idat)); } catch { return { supported: false, reason: "IDAT inflate failed" }; }
  // Filters operate on bytes, whatever the bit depth; samples are 2 bytes in 16-bit files.
  const bytes = bitDepth === 16 ? 2 : 1;
  const stride = width * channels * bytes;
  if (raw.length < height * (stride + 1)) return { supported: false, reason: "truncated image data" };
  const alphaIndex = colorType === 6 ? 3 : colorType === 4 ? 1 : -1;
  let prev = Buffer.alloc(stride);
  let minX = width; let minY = height; let maxX = -1; let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    const filter = raw[rowStart];
    const row = Buffer.from(raw.subarray(rowStart + 1, rowStart + 1 + stride));
    unfilter(row, prev, channels * bytes, filter);
    for (let x = 0; x < width; x += 1) {
      let alpha;
      if (colorType === 3) {
        const index = row[x];
        alpha = trns && index < trns.length ? trns[index] : 255;
      } else {
        const sample = x * channels * bytes + alphaIndex * bytes;
        alpha = alphaIndex === -1 ? 255 : bytes === 2 ? row.readUInt16BE(sample) : row[sample];
      }
      if (alpha > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    prev = row;
  }
  if (maxX === -1) {
    return { supported: true, width, height, empty: true, margin: { left: width, top: height, right: width, bottom: height } };
  }
  return {
    supported: true, width, height, empty: false,
    bbox: { left: minX, top: minY, right: maxX, bottom: maxY },
    margin: { left: minX, top: minY, right: width - 1 - maxX, bottom: height - 1 - maxY },
  };
}

function unfilter(row, prev, bpp, filter) {
  for (let i = 0; i < row.length; i += 1) {
    const a = i >= bpp ? row[i - bpp] : 0;
    const b = prev[i] || 0;
    const c = i >= bpp ? prev[i - bpp] || 0 : 0;
    let v = row[i];
    if (filter === 1) v = (v + a) & 0xff;
    else if (filter === 2) v = (v + b) & 0xff;
    else if (filter === 3) v = (v + Math.floor((a + b) / 2)) & 0xff;
    else if (filter === 4) v = (v + paeth(a, b, c)) & 0xff;
    row[i] = v;
  }
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a); const pb = Math.abs(p - b); const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}
