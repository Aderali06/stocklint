import { deflateSync } from "node:zlib";

// Tiny PNG encoder used to generate examples and test fixtures.
// pixel(x, y) returns [r, g, b, a] (or the matching channels for other colour
// types). options: bitDepth (8 or 16), colorType (0, 2, 4 or 6).
export function encodePng(width, height, pixel, { bitDepth = 8, colorType = 6 } = {}) {
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[colorType];
  const bytes = bitDepth === 16 ? 2 : 1;
  const stride = width * channels * bytes;
  const raw = Buffer.alloc(height * (stride + 1));
  const put = (row, o, v) => (bytes === 2 ? row.writeUInt16BE(v & 0xffff, o) : (row[o] = v));
  for (let y = 0; y < height; y += 1) {
    const start = y * (stride + 1);
    raw[start] = 0;
    for (let x = 0; x < width; x += 1) {
      const sample = pixel(x, y);
      const o = start + 1 + x * channels * bytes;
      for (let c = 0; c < channels; c += 1) put(raw, o + c * bytes, sample[c]);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = bitDepth; ihdr[9] = colorType;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// Palette (colour type 3) PNG encoder for tests and fixtures.
// indexAt(x, y) returns a palette index; palette is [[r, g, b], ...];
// trns is an optional array of alpha values per palette index.
export function encodePalettePng(width, height, indexAt, palette, trns) {
  const raw = Buffer.alloc(height * (width + 1));
  for (let y = 0; y < height; y += 1) {
    const start = y * (width + 1);
    raw[start] = 0;
    for (let x = 0; x < width; x += 1) raw[start + 1 + x] = indexAt(x, y);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 3;
  const plte = Buffer.alloc(palette.length * 3);
  palette.forEach(([r, g, b], i) => { plte[i * 3] = r; plte[i * 3 + 1] = g; plte[i * 3 + 2] = b; });
  const chunks = [
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("PLTE", plte),
  ];
  if (trns) chunks.push(chunk("tRNS", Buffer.from(trns)));
  chunks.push(chunk("IDAT", deflateSync(raw)));
  chunks.push(chunk("IEND", Buffer.alloc(0)));
  return Buffer.concat(chunks);
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body) >>> 0, 0);
  return Buffer.concat([len, body, crc]);
}

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return c ^ 0xffffffff;
}
