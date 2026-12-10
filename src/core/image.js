// Image dimension parsing from file headers. No dependencies.
// Returns { format, width, height } or null when unknown/unparseable.
export function imageSize(buf, ext = "") {
  if (!Buffer.isBuffer(buf) || buf.length < 8) return null;
  const e = ext.toLowerCase();
  if (e === ".png" || buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    if (buf.length >= 24 && buf.toString("ascii", 12, 16) === "IHDR") {
      return { format: "png", width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    return null;
  }
  if (e === ".gif" || buf.toString("ascii", 0, 3) === "GIF") {
    if (buf.length >= 10) return { format: "gif", width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
    return null;
  }
  if (e === ".webp" || (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP")) {
    return webpSize(buf);
  }
  if (e === ".jpg" || e === ".jpeg" || (buf[0] === 0xff && buf[1] === 0xd8)) {
    return jpegSize(buf);
  }
  if (e === ".svg") return svgSize(buf.toString("utf8"));
  if (e === ".eps" || e === ".epsf" || /^%!PS-Adobe/.test(buf.toString("latin1", 0, 64).trimStart())) {
    return epsSize(buf.toString("latin1"));
  }
  return null;
}

function jpegSize(buf) {
  let off = 2;
  while (off + 4 <= buf.length) {
    if (buf[off] !== 0xff) { off += 1; continue; }
    const marker = buf[off + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { off += 2; continue; }
    const len = buf.readUInt16BE(off + 2);
    if (len < 2) return null;
    // SOF0, SOF1, SOF2 carry dimensions. Exclude DHT(C4), JPG(C8), DAC(CC).
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      if (off + 9 <= buf.length) {
        return { format: "jpeg", height: buf.readUInt16BE(off + 5), width: buf.readUInt16BE(off + 7) };
      }
      return null;
    }
    off += 2 + len;
  }
  return null;
}

function webpSize(buf) {
  if (buf.length < 30) return null;
  const chunk = buf.toString("ascii", 12, 16);
  if (chunk === "VP8X") {
    const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { format: "webp", width: w, height: h };
  }
  if (chunk === "VP8L") {
    if (buf[20] !== 0x2f) return null;
    const bits = buf.readUInt32LE(21);
    return { format: "webp", width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
  }
  if (chunk === "VP8 ") {
    // Lossy: frame tag (3) + magic (3) + scaling/dimensions (4).
    if (buf.length < 30) return null;
    const w = buf.readUInt16LE(26) & 0x3fff;
    const h = buf.readUInt16LE(28) & 0x3fff;
    return { format: "webp", width: w, height: h };
  }
  return null;
}

export function epsSize(text) {
  // PostScript documents declare their bounding box in a comment: integers
  // in %%BoundingBox or finer reals in %%HiResBoundingBox. Either may say
  // "(atend)", in which case the real line appears later in the file, so
  // keep the last occurrence of each and prefer HiRes when present.
  if (!text) return null;
  const grab = (name) => {
    const re = new RegExp(`^[ \\t]*%%${name}:\\s*([-+\\d.eE]+)\\s+([-+\\d.eE]+)\\s+([-+\\d.eE]+)\\s+([-+\\d.eE]+)`, "gm");
    let last = null;
    let m;
    while ((m = re.exec(text)) !== null) last = m;
    return last;
  };
  let m = grab("HiResBoundingBox");
  if (!m) m = grab("BoundingBox");
  if (!m) return null;
  const llx = Number(m[1]);
  const lly = Number(m[2]);
  const urx = Number(m[3]);
  const ury = Number(m[4]);
  if (![llx, lly, urx, ury].every(Number.isFinite)) return null;
  return { format: "eps", width: Math.round(urx - llx), height: Math.round(ury - lly) };
}

export function svgSize(text) {
  const svgTag = text.match(/<svg\b[^>]*>/i);
  if (!svgTag) return null;
  const tag = svgTag[0];
  const attr = (name) => {
    const m = tag.match(new RegExp(`${name}\\s*=\\s*"([^"]+)"`, "i")) || tag.match(new RegExp(`${name}\\s*=\\s*'([^']+)'`, "i"));
    return m ? m[1].trim() : null;
  };
  const num = (v) => {
    if (!v) return null;
    const m = v.match(/^([\d.]+)\s*(px)?$/i);
    return m ? Math.round(parseFloat(m[1])) : null;
  };
  let width = num(attr("width"));
  let height = num(attr("height"));
  if (!width || !height) {
    const vb = attr("viewBox");
    if (vb) {
      const parts = vb.split(/[\s,]+/).map(Number);
      if (parts.length === 4 && parts.every(Number.isFinite)) {
        width = width || Math.round(parts[2]);
        height = height || Math.round(parts[3]);
      }
    }
  }
  if (!width || !height) return null;
  return { format: "svg", width, height };
}

// Detect an EXIF GPS IFD pointer in a JPEG. Returns true/false, or null
// when there is no EXIF segment to inspect.
export function jpegHasExifGps(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let off = 2;
  while (off + 4 <= buf.length) {
    if (buf[off] !== 0xff) { off += 1; continue; }
    const marker = buf[off + 1];
    if (marker === 0xda) break; // start of scan
    const len = buf.readUInt16BE(off + 2);
    if (len < 2) return null;
    if (marker === 0xe1 && buf.toString("ascii", off + 4, off + 10) === "Exif\0\0") {
      return tiffHasGps(buf.subarray(off + 10, off + 2 + len));
    }
    off += 2 + len;
  }
  return null;
}

function tiffHasGps(tiff) {
  if (tiff.length < 8) return false;
  const little = tiff.toString("ascii", 0, 2) === "II";
  const big = tiff.toString("ascii", 0, 2) === "MM";
  if (!little && !big) return false;
  const u16 = (o) => (little ? tiff.readUInt16LE(o) : tiff.readUInt16BE(o));
  const u32 = (o) => (little ? tiff.readUInt32LE(o) : tiff.readUInt32BE(o));
  if (u16(2) !== 42) return false;
  const ifd0 = u32(4);
  if (ifd0 + 2 > tiff.length) return false;
  const count = u16(ifd0);
  for (let i = 0; i < count; i += 1) {
    const entry = ifd0 + 2 + i * 12;
    if (entry + 12 > tiff.length) break;
    if (u16(entry) === 0x8825) return true; // GPSInfo IFD pointer
  }
  return false;
}
