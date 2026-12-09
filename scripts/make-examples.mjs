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

console.log("Examples written to examples/valid and examples/invalid");
