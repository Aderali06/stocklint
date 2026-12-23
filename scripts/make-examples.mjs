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

// Minimal JPEG header fixture (SOI + SOF0 + EOI) carrying the given
// dimensions, like test/helpers.js. Example JPEGs are placeholders, not
// real photos: the checker reads dimensions from the SOF0 segment.
function jpegFixture({ width, height }) {
  const sof = Buffer.alloc(2 + 2 + 1 + 2 + 2 + 1 + 3);
  sof[0] = 0xff; sof[1] = 0xc0; sof.writeUInt16BE(sof.length - 2, 2);
  sof[4] = 8; sof.writeUInt16BE(height, 5); sof.writeUInt16BE(width, 7); sof[9] = 1;
  return Buffer.concat([Buffer.from([0xff, 0xd8]), sof, Buffer.from([0xff, 0xd9])]);
}

// Alamy valid batch: a 4000x3000 photo JPEG (12 MP, above the profile's
// 5.7 MP approximation of the over-17-MB-uncompressed rule), an EPS vector,
// and the same-named companion JPEG that would carry the vector's IPTC
// metadata on Alamy. The companion uses different dimensions so the batch
// has no byte-identical duplicates.
const alamyDir = join(root, "examples", "alamy");
mkdirSync(alamyDir, { recursive: true });
writeFileSync(join(alamyDir, "lake.jpg"), jpegFixture({ width: 4000, height: 3000 }));
writeFileSync(join(alamyDir, "flat-sun.eps"), `%!PS-Adobe-3.0 EPSF-3.0
%%BoundingBox: 0 0 1000 1000
0 0 1000 1000 rectfill
showpage
%%EOF
`);
writeFileSync(join(alamyDir, "flat-sun.jpg"), jpegFixture({ width: 3000, height: 2000 }));
writeFileSync(join(alamyDir, "metadata.csv"),
  "Filename,Caption,Tags\n"
  + 'lake.jpg,"A calm mountain lake at sunrise with reflections in still water","lake,sunrise,mountains,reflection,water,landscape,nature,morning,calm,scenic"\n'
  + 'flat-sun.eps,"Flat sun icon in warm yellow and orange tones on a plain background","sun,icon,flat,summer,weather,sunshine,warm,minimal,vector,illustration"\n'
  + 'flat-sun.jpg,"Flat sun icon in warm yellow and orange tones on a plain background","sun,icon,flat,summer,weather,sunshine,warm,minimal,vector,illustration"\n');

// Alamy invalid batch: a 100x100 JPEG (below the megapixel floor) with an
// empty caption and only two tags, plus an SVG (Alamy vectors are EPS only)
// carrying 51 tags, above the 50-tag maximum.
const alamyInvalidDir = join(root, "examples", "alamy-invalid");
mkdirSync(alamyInvalidDir, { recursive: true });
writeFileSync(join(alamyInvalidDir, "small.jpg"), jpegFixture({ width: 100, height: 100 }));
writeFileSync(join(alamyInvalidDir, "graphic.svg"), `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">
  <circle cx="500" cy="500" r="430" fill="#f5a623"/>
</svg>
`);
writeFileSync(join(alamyInvalidDir, "metadata.csv"),
  "Filename,Caption,Tags\n"
  + 'small.jpg,,"sun,field"\n'
  + `graphic.svg,"Flat sun graphic","${Array.from({ length: 51 }, (_, i) => `tag${i + 1}`).join(",")}"\n`);

// Wirestock valid batch: a 4000x3000 photo JPEG (12 MP, above the 6 MP floor
// and 3000 px on the longest side) and an EPS vector.
const wirestockDir = join(root, "examples", "wirestock-valid");
mkdirSync(wirestockDir, { recursive: true });
writeFileSync(join(wirestockDir, "harbor.jpg"), jpegFixture({ width: 4000, height: 3000 }));
writeFileSync(join(wirestockDir, "flat-moon.eps"), `%!PS-Adobe-3.0 EPSF-3.0
%%BoundingBox: 0 0 1000 1000
0 0 1000 1000 rectfill
showpage
%%EOF
`);
writeFileSync(join(wirestockDir, "metadata.csv"),
  "Filename,Title,Description,Keywords\n"
  + 'harbor.jpg,"Fishing boats moored in a quiet harbor at dusk","Small fishing boats tied up in a calm harbor as the evening light fades.","harbor,boats,fishing,dusk,sea,coast,evening,travel,water,village"\n'
  + 'flat-moon.eps,"Flat crescent moon icon on a dark blue background","Simple flat vector icon of a crescent moon for night and sleep themes.","moon,crescent,icon,flat,night,sleep,vector,illustration,sky,minimal"\n');

// Wirestock invalid batch: a 2000x2000 JPEG (4 MP, below the 6 MP floor) with
// an empty title, a PNG and an SVG (Wirestock takes JPEG photos and EPS
// vectors only), and duplicate keywords.
const wirestockInvalidDir = join(root, "examples", "wirestock-invalid");
mkdirSync(wirestockInvalidDir, { recursive: true });
writeFileSync(join(wirestockInvalidDir, "small.jpg"), jpegFixture({ width: 2000, height: 2000 }));
writeFileSync(join(wirestockInvalidDir, "badge.png"), encodePng(300, 300, () => [30, 60, 120, 255]));
writeFileSync(join(wirestockInvalidDir, "badge.svg"), `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">
  <circle cx="500" cy="500" r="430" fill="#1e3c78"/>
</svg>
`);
writeFileSync(join(wirestockInvalidDir, "metadata.csv"),
  "Filename,Title,Description,Keywords\n"
  + 'small.jpg,,"A small square photo.","harbor,boats"\n'
  + 'badge.png,"Blue round badge","A blue round badge.","badge,blue,round"\n'
  + 'badge.svg,"Blue round badge vector","A blue round badge as a vector.","badge,blue,badge,vector"\n');

// Storyblocks valid batch: a CSV for an HD MOV clip (Storyblocks takes HD
// footage as MOV only). The MOV itself is a committed placeholder generated
// with ffmpeg (testsrc2 at 2 Mbps, above the 1 Mbps bitrate floor):
//   ffmpeg -y -f lavfi -i "testsrc2=duration=1:size=1280x720:rate=30" \
//     -c:v libx264 -b:v 2M -minrate 2M -maxrate 2M -bufsize 2M -pix_fmt yuv420p \
//     -map_metadata -1 -fflags +bitexact -flags:v +bitexact city-lights.mov
const storyblocksDir = join(root, "examples", "storyblocks-valid");
mkdirSync(storyblocksDir, { recursive: true });
writeFileSync(join(storyblocksDir, "metadata.csv"),
  "OriginalFilename,Title,Description,Keywords\n"
  + 'city-lights.mov,"Colorful test pattern shapes moving across a dark screen","Animated color bars and shapes moving over a dark background.","pattern,color,shapes,motion,animation,background,abstract,digital,screen,test"\n');

// Storyblocks invalid batch: a JPEG photo and an AVI clip (Storyblocks takes
// footage as MOV, MP4 or R3D only), a 143-character title (the cap is 140)
// and a row with 5 keywords (the minimum is 6).
const storyblocksInvalidDir = join(root, "examples", "storyblocks-invalid");
mkdirSync(storyblocksInvalidDir, { recursive: true });
writeFileSync(join(storyblocksInvalidDir, "skyline.jpg"), jpegFixture({ width: 4000, height: 3000 }));
writeFileSync(join(storyblocksInvalidDir, "traffic.avi"), Buffer.from("RIFF\0\0\0\0AVI LIST"));
writeFileSync(join(storyblocksInvalidDir, "metadata.csv"),
  "OriginalFilename,Title,Description,Keywords\n"
  + 'skyline.jpg,"Aerial view of a city skyline at night with brightly lit office towers, busy streets below and a calm river reflecting the colorful city lights","A city skyline at night.","city,skyline,night,towers,lights,urban"\n'
  + 'traffic.avi,"Evening traffic moving along a wide city avenue","Cars driving along an avenue in the evening.","traffic,cars,city,evening,avenue"\n');

// rawpixel valid batch: a photo JPEG and an opaque PNG icon. rawpixel
// publishes no contributor limits, so nothing numeric is enforced; the batch
// only needs coherent CSV metadata.
const rawpixelDir = join(root, "examples", "rawpixel-valid");
mkdirSync(rawpixelDir, { recursive: true });
writeFileSync(join(rawpixelDir, "forest.jpg"), jpegFixture({ width: 3000, height: 2000 }));
writeFileSync(join(rawpixelDir, "leaf-icon.png"), encodePng(800, 800, (x, y) => {
  const dx = x - 400, dy = y - 400;
  return dx * dx + dy * dy <= 300 * 300 ? [46, 125, 50, 255] : [255, 255, 255, 255];
}));
writeFileSync(join(rawpixelDir, "metadata.csv"),
  "Filename,Title,Description,Keywords\n"
  + 'forest.jpg,"Sunlight filtering through a pine forest canopy","Tall pine trees in a quiet forest as morning light falls between the trunks.","forest,pine,trees,sunlight,morning,nature,canopy,green,outdoor,calm"\n'
  + 'leaf-icon.png,"Green leaf icon on a plain white background","Simple flat leaf icon for nature and ecology themes.","leaf,icon,green,nature,ecology,plant,flat,minimal,vector,organic"\n');

// rawpixel invalid batch: a GIF (not a common upload format and outside the
// profile's conservative extension list), a row with an empty title and a
// row with duplicate keywords.
const rawpixelInvalidDir = join(root, "examples", "rawpixel-invalid");
mkdirSync(rawpixelInvalidDir, { recursive: true });
writeFileSync(join(rawpixelInvalidDir, "meadow.jpg"), jpegFixture({ width: 3000, height: 2000 }));
writeFileSync(join(rawpixelInvalidDir, "spinner.gif"), Buffer.from("GIF89a"));
writeFileSync(join(rawpixelInvalidDir, "metadata.csv"),
  "Filename,Title,Description,Keywords\n"
  + 'meadow.jpg,,"A wide green meadow in spring.","meadow,grass,spring"\n'
  + 'spinner.gif,"Animated loading spinner","A small animated spinner for interfaces.","spinner,loading,spinner,animation"\n');

// Adobe Stock batch: a 4000x3000 photo JPEG (12 MP, above the 4 MP floor)
// and a 5000x5000 SVG vector (25 MP artboard, inside the 15-65 MP range),
// with the Adobe Stock profile's CSV headers.
const adobeStockDir = join(root, "examples", "adobe-stock");
mkdirSync(adobeStockDir, { recursive: true });
writeFileSync(join(adobeStockDir, "mountain-lake.jpg"), jpegFixture({ width: 4000, height: 3000 }));
writeFileSync(join(adobeStockDir, "flat-moon.svg"), `<svg xmlns="http://www.w3.org/2000/svg" width="5000" height="5000" viewBox="0 0 5000 5000">
  <rect width="5000" height="5000" fill="#1e3c78"/>
  <circle cx="2300" cy="2500" r="1200" fill="#f8c04a"/>
  <circle cx="2900" cy="2100" r="1050" fill="#1e3c78"/>
</svg>
`);
writeFileSync(join(adobeStockDir, "metadata.csv"),
  "Filename,Title,Keywords,Category,Releases\n"
  + 'mountain-lake.jpg,Calm mountain lake at sunrise with pine forest,"lake,sunrise,mountains,pine forest,reflection,water,landscape,nature,morning,calm",11,\n'
  + 'flat-moon.svg,Flat crescent moon icon on dark blue background,"moon,crescent,icon,flat,night,sleep,vector,illustration,sky,minimal",8,\n');

// Freepik batch: two 4000x3000 photo JPEGs (inside the 2,000-10,000 px per
// side that Freepik asks for) and a semicolon-delimited CSV with commas
// between keywords. The first row shows the optional Prompt and Model columns
// for an AI-generated image; the second leaves them empty.
const freepikDir = join(root, "examples", "freepik");
mkdirSync(freepikDir, { recursive: true });
writeFileSync(join(freepikDir, "paper-boats.jpg"), jpegFixture({ width: 4000, height: 3000 }));
writeFileSync(join(freepikDir, "wheat-field.jpg"), jpegFixture({ width: 4200, height: 2800 }));
writeFileSync(join(freepikDir, "metadata.csv"),
  "File name;Title;Keywords;Prompt;Model\n"
  + 'paper-boats.jpg;Colorful paper boats floating on calm blue water;"paper boat,origami,water,colorful,toy,blue,floating,craft,childhood,calm";"Colorful origami boats on calm blue water, soft morning light";Example Model\n'
  + 'wheat-field.jpg;Golden wheat field under a clear summer sky;"wheat,field,summer,agriculture,farm,golden,harvest,rural,landscape,sky";;\n');

// PIXTA valid batch: a 4000x3000 photo JPEG (combined width+height 7000,
// inside PIXTA's 1301-35000 range) and a 1000x1000 PNG with alpha
// transparency, with titles inside the 100-character cap.
const pixtaDir = join(root, "examples", "pixta-valid");
mkdirSync(pixtaDir, { recursive: true });
writeFileSync(join(pixtaDir, "kyoto-street.jpg"), jpegFixture({ width: 4000, height: 3000 }));
writeFileSync(join(pixtaDir, "leaf-icon.png"), encodePng(1000, 1000, (x, y) => {
  const dx = x - 500, dy = y - 500;
  return dx * dx + dy * dy <= 400 * 400 ? [46, 125, 50, 255] : [0, 0, 0, 0];
}));
writeFileSync(join(pixtaDir, "metadata.csv"),
  "Filename,Title,Description,Keywords\n"
  + 'kyoto-street.jpg,"Quiet Kyoto street with wooden machiya houses in soft morning light","A narrow street in Kyoto lined with traditional wooden houses.",\"kyoto,street,machiya,japan,morning,travel,traditional,wooden,quiet,alley\"\n'
  + 'leaf-icon.png,"Green leaf icon with transparent background","Simple flat leaf icon for nature and ecology themes.",\"leaf,icon,green,nature,ecology,plant,flat,minimal,transparent,organic\"\n');

// PIXTA invalid batch: a GIF (PIXTA registers JPEG, PNG and EPS only), a
// title over the 100-character cap and a row with duplicate keywords.
const pixtaInvalidDir = join(root, "examples", "pixta-invalid");
mkdirSync(pixtaInvalidDir, { recursive: true });
writeFileSync(join(pixtaInvalidDir, "harbor.jpg"), jpegFixture({ width: 4000, height: 3000 }));
writeFileSync(join(pixtaInvalidDir, "spinner.gif"), Buffer.from("GIF89a"));
writeFileSync(join(pixtaInvalidDir, "metadata.csv"),
  "Filename,Title,Description,Keywords\n"
  + 'harbor.jpg,"Fishing boats resting in a calm harbor at dawn with mountains behind them and soft golden light over the water","Boats in a harbor at dawn.",\"harbor,boats,dawn,water,calm\"\n'
  + 'spinner.gif,"Animated loading spinner","A small animated spinner for interfaces.",\"spinner,loading,spinner,animation\"\n');

console.log("Examples written to examples/valid, examples/invalid, examples/miricanvas, examples/vecteezy, examples/shutterstock, examples/alamy, examples/alamy-invalid, examples/wirestock-valid, examples/wirestock-invalid, examples/storyblocks-valid, examples/storyblocks-invalid and examples/adobe-stock, examples/rawpixel-valid, examples/rawpixel-invalid, examples/freepik, examples/pixta-valid, examples/pixta-invalid");
console.log("Note: examples/shutterstock/waves.mp4 and examples/storyblocks-valid/city-lights.mov are committed placeholders, generated with ffmpeg (see the comments above).");
console.log("Note: examples/alamy/*.jpg, examples/alamy-invalid/small.jpg and examples/wirestock-*/*.jpg and examples/storyblocks-invalid/skyline.jpg and examples/adobe-stock/mountain-lake.jpg and examples/freepik/*.jpg are minimal JPEG header fixtures carrying dimensions, not real photos.");

// Dreamstime batch: an opaque PNG (Dreamstime measures megapixels for JPG/JPEG
// only) and the CSV headers of the official Image spreadsheet template, with
// the filename carrying its extension.
const dreamstimeDir = join(root, "examples", "dreamstime");
mkdirSync(dreamstimeDir, { recursive: true });
writeFileSync(join(dreamstimeDir, "music-icon.png"), encodePng(1200, 1200, (x, y) => {
  const dx = x - 600, dy = y - 600;
  return dx * dx + dy * dy < 400 * 400 ? [32, 96, 160, 255] : [245, 245, 245, 255];
}));
writeFileSync(join(dreamstimeDir, "metadata.csv"),
  "Filename,Image Name,Description,Category 1,Category 2,Category 3,keywords,Free,W-EL,P-EL,SR-EL,SR-Price,Editorial,MR doc Ids\n"
  + 'music-icon.png,Music note icon,"Flat music note icon on a light background, ready for a music category listing","151",,,"music,icon,note,song,audio,sound,flat,minimal",\n');
