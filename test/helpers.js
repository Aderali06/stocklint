export function jpegFixture({ width = 100, height = 100, gps = null } = {}) {
  const parts = [Buffer.from([0xff, 0xd8])];
  if (gps !== null) {
    // APP1 Exif segment with a little-endian TIFF IFD0.
    const tiff = Buffer.alloc(8 + 2 + 12 + 4);
    tiff.write("II", 0, "ascii"); tiff.writeUInt16LE(42, 2); tiff.writeUInt32LE(8, 4);
    tiff.writeUInt16LE(1, 8);
    tiff.writeUInt16LE(gps ? 0x8825 : 0x010f, 10);
    tiff.writeUInt16LE(4, 12); tiff.writeUInt32LE(1, 14); tiff.writeUInt32LE(26, 18);
    const payload = Buffer.concat([Buffer.from("Exif\0\0", "ascii"), tiff]);
    const seg = Buffer.alloc(4 + payload.length);
    seg[0] = 0xff; seg[1] = 0xe1; seg.writeUInt16BE(payload.length + 2, 2);
    payload.copy(seg, 4);
    parts.push(seg);
  }
  const sof = Buffer.alloc(2 + 2 + 1 + 2 + 2 + 1 + 3);
  sof[0] = 0xff; sof[1] = 0xc0; sof.writeUInt16BE(sof.length - 2, 2);
  sof[4] = 8; sof.writeUInt16BE(height, 5); sof.writeUInt16BE(width, 7); sof[9] = 1;
  parts.push(sof, Buffer.from([0xff, 0xd9]));
  return Buffer.concat(parts);
}
