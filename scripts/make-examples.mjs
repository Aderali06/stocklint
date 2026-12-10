import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { encodePng } from "../src/core/png-encode.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// Valid Adobe Stock batch: one 5000x5000 SVG vector (25 MP artboard).
const validDir = join(root, "examples", "valid");
mkdirSync(validDir, { recursive: true });
writeFileSync(join(validDir, "sun-icon.svg"), `<svg xmlns="http://www.w3.org/2000/svg" width="5000" height="5000" viewBox="0 0 5000 5000">
  <rect width="5000" height="5000" fill="#fff7e0"/>
  <circle cx="2500" cy="2500" r="1200" fill="#f5a623"/>
  <circle cx="2500" cy="2500" r="800" fill="#f8c04a"/>
</svg>
`);
writeFileSync(join(validDir, "metadata.csv"),
  "Filename,Title,Keywords,Category,Releases\n"
  + 'sun-icon.svg,Flat sun icon on warm background,"sun,icon,flat,summer,weather,sunshine,warm,minimal,vector,illustration",8,\n');

// Invalid batch: transparent margin, duplicate file, overlong title,
// duplicate keywords, a missing file row, and a file with no CSV row.
const invalidDir = join(root, "examples", "invalid");
mkdirSync(invalidDir, { recursive: true });
const icon = encodePng(200, 200, (x, y) => (
  x >= 40 && x < 160 && y >= 40 && y < 160 ? [245, 166, 35, 255] : [0, 0, 0, 0]
));
writeFileSync(join(invalidDir, "sun-icon.png"), icon);
writeFileSync(join(invalidDir, "sun-icon-copy.png"), icon);
writeFileSync(join(invalidDir, "extra-photo.jpg"), Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
writeFileSync(join(invalidDir, "metadata.csv"),
  "Filename,Title,Keywords,Category,Releases\n"
  + 'sun-icon.png,This title is deliberately far too long for the Adobe Stock CSV limit of seventy characters,"sun,sun,icon,,flat",8,\n'
  + 'missing-file.jpg,Ghost asset that is not in the folder,"ghost,missing,asset",8,\n');

// MiriCanvas batch: an opaque 800x800 PNG icon (opaque = no alpha margin, and
// 800px meets the 700px shortest-side minimum) and a matching CSV.
const miricanvasDir = join(root, "examples", "miricanvas");
mkdirSync(miricanvasDir, { recursive: true });
writeFileSync(join(miricanvasDir, "music-icon.png"), encodePng(800, 800, (x, y) => {
  const dx = x - 400, dy = y - 400;
  return dx * dx + dy * dy <= 260 * 260 ? [108, 92, 231, 255] : [255, 255, 255, 255];
}));
writeFileSync(join(miricanvasDir, "metadata.csv"),
  "fileName,uniqueId,elementName,keywords,tier,contentType\n"
  + 'music-icon,u0001,Music note icon,"music,note,icon,sound,melody",free,icon\n');

// Vecteezy batch: an SVG icon and a CSV that shows the optional License
// column (the filename matches without its extension).
const vecteezyDir = join(root, "examples", "vecteezy");
mkdirSync(vecteezyDir, { recursive: true });
writeFileSync(join(vecteezyDir, "music-icon.svg"), `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">
  <circle cx="500" cy="500" r="430" fill="#6c5ce7"/>
  <path d="M 420 300 L 420 640 A 70 70 0 1 0 490 680 L 490 380 L 640 320 L 640 590 A 70 70 0 1 0 710 630 L 710 250 Z" fill="#ffffff"/>
</svg>
`);
writeFileSync(join(vecteezyDir, "metadata.csv"),
  "Filename,Title,Description,Keywords,License\n"
  + 'music-icon,Music note icon set,A simple music note icon for your projects.,"music,note,icon,sound,melody",Standard License\n');

// Shutterstock batch: a CSV for the video placeholder. The MP4 itself is a
// committed placeholder generated with ffmpeg (testsrc2 at 2 Mbps, above the
// 1 Mbps bitrate floor):
//   ffmpeg -y -f lavfi -i "testsrc2=duration=1:size=1280x720:rate=30" \
//     -c:v libx264 -b:v 2M -minrate 2M -maxrate 2M -pix_fmt yuv420p waves.mp4
const shutterstockDir = join(root, "examples", "shutterstock");
mkdirSync(shutterstockDir, { recursive: true });
writeFileSync(join(shutterstockDir, "metadata.csv"),
  "Filename,Description,Keywords,Categories\n"
  + 'waves.mp4,"Colorful abstract waves moving slowly across the screen.","waves,abstract,colorful,motion,background,loop,digital",Abstract\n');

console.log("Examples written to examples/valid, examples/invalid, examples/miricanvas, examples/vecteezy and examples/shutterstock");
console.log("Note: examples/shutterstock/waves.mp4 is a committed placeholder, generated with ffmpeg (see the comment above).");
