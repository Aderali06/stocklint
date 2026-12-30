# StockLint

[![Aderali06/stocklint MCP server](https://glama.ai/mcp/servers/Aderali06/stocklint/badges/score.svg)](https://glama.ai/mcp/servers/Aderali06/stocklint)
[![Listed on mcpservers.org](https://mcpservers.org/badge.svg)](https://mcpservers.org/servers/aderali06/stocklint)
[![StockLint MCP server](https://mcprush.com/badge/stocklint-mcp/card.svg)](https://mcprush.com/to/stocklint-mcp?ref=badge)

Preflight checker for microstock submissions. Like ESLint, but for stock contributors.

StockLint checks a batch folder and its metadata CSV **before** you upload, and reports the problems that usually cost a rejection: wrong CSV headers, missing or extra files, overlong titles, keyword count and duplicates, empty categories, wrong extensions, oversized files, image dimensions and megapixels, transparent PNG padding, exact duplicate files, EXIF GPS leftovers, basic video metadata, and clip duration where a platform publishes a limit.

Supported platform profiles (18): **123RF**, **Adobe Stock**, **Alamy**, **Artgrid**, **Depositphotos**, **Dreamstime**, **Envato Elements**, **Freepik**, **iStock**, **MiriCanvas**, **Motion Array**, **Pond5**, **RawPixel**, **Shutterstock**, **Storyblocks**, **Vecteezy**, **VectorStock**, and **Wirestock**.

> StockLint is unofficial and is not affiliated with Adobe, Shutterstock, Vecteezy, MiriCanvas, or Pond5. Passing StockLint does not guarantee acceptance. Platform rules change; every profile carries its sources and a last-verified date, and limits that could not be verified are left unset instead of invented.

Bahasa Indonesia: [README.id.md](README.id.md) · Español: [README.es.md](README.es.md) · Português (Brasil): [README.pt-BR.md](README.pt-BR.md)

## Install

Run it without installing:

```sh
npx stocklint check ./batch --platform adobe-stock
```

Or install it globally:

```sh
npm install -g stocklint
stocklint --help
```

From source:

```sh
git clone https://github.com/Aderali06/stocklint.git
cd stocklint
node bin/stocklint.js --help
```

Requires Node.js 18 or newer. There are no runtime dependencies. Video checks use `ffprobe` from ffmpeg when available and are skipped with a warning when it is not.

## Usage

```sh
# Check a batch folder against a platform profile
node bin/stocklint.js check ./batch --platform adobe-stock --csv metadata.csv

# Machine-readable output for scripts and CI
node bin/stocklint.js check ./batch --platform shutterstock --format json

# A single self-contained report.html, for a client or a CI artifact
node bin/stocklint.js check ./batch --platform adobe-stock --format html

# Keep checking while you edit: re-runs whenever the folder or the CSV changes
node bin/stocklint.js check ./batch --platform adobe-stock --watch

# List platform profiles and rules
node bin/stocklint.js platforms
node bin/stocklint.js rules --platform vecteezy
```

If `--csv` is omitted, StockLint looks for `metadata.csv` in the folder, or the only CSV file present.

`--format html` writes `report.html` into the batch folder. It carries no script and no external asset, so it opens offline and can be attached to a delivery note.

`--watch` runs the check once, then again each time a file in the folder (or the `--csv` file) is added, changed or removed, until Ctrl+C. Changes are debounced, so saving a CSV and several assets together gives one re-run, and writing `report.html` never triggers one. With `--recursive` it needs Node.js 20 or newer on Linux. On exit it returns the code of the last run.

Exit codes: `0` no errors, `1` errors found, `2` usage error.

Try the bundled examples (generate the sample assets first):

```sh
npm run examples
node bin/stocklint.js check examples/valid --platform adobe-stock
node bin/stocklint.js check examples/invalid --platform adobe-stock
```

## MCP server

StockLint ships an MCP server over stdio with the same checking core, so AI assistants can preflight a batch for you:

```sh
node bin/stocklint-mcp.js
```

Tools: `stocklint_check`, `stocklint_platforms`, `stocklint_rules`.

Example client configuration:

```json
{
  "mcpServers": {
    "stocklint": {
      "command": "node",
      "args": ["/path/to/stocklint/bin/stocklint-mcp.js"]
    }
  }
}
```

## What it checks

| Area | Checks |
| --- | --- |
| CSV | presence, exact headers, row and size caps, duplicate rows, quoted fields, BOM |
| Filenames | CSV row matches a real file, extra files, length limit, spaces |
| Metadata | title empty or too long, keyword count, duplicates, empty entries, required category |
| Files | allowed extensions, size caps, exact duplicates via SHA-256 |
| Images | dimensions for PNG, JPEG, WebP, GIF, SVG; megapixel range; shortest and longest side |
| PNG elements | transparent margin around content (alpha bounding box), fully transparent files |
| SVG | embedded raster, live text, font references |
| Privacy | EXIF GPS pointer in JPEG files |
| Video | duration, fps, resolution, codec, bitrate, audio stream via ffprobe |

Full rule list: [docs/rules.md](docs/rules.md). Run `stocklint rules` for the same list from the CLI.

## Platform profiles

Profiles live in [`profiles/`](profiles/) as plain JSON, separate from the engine, so contributors can fix a limit or add a platform without touching checker code. Each profile records its sources and a `lastVerified` date. Where platform sources disagree, the profile notes say so and StockLint warns instead of guessing. Where a limit could not be verified, it is `null` and not enforced.

## Limitations

- StockLint checks files and metadata, not artistic quality, commercial value, trademarks in the image, or model and property releases.
- Similar-content detection is exact duplicates only in this version. Near-duplicate detection is on the roadmap.
- PNG alpha margin decoding supports 8-bit and 16-bit non-interlaced PNGs, including 8-bit palette files (tRNS honoured). Interlaced and low-bit-depth palette files are reported as skipped.
- Video loop seamlessness is not verified yet. Only stream metadata is reported.
- EPS and AI files are checked for extension and size only. Their internals are not parsed.

## Contributing

Contributions are welcome, especially platform profile updates, new rules, and test fixtures. See [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/GOOD_FIRST_ISSUES.md](docs/GOOD_FIRST_ISSUES.md).

## Roadmap

See [ROADMAP.md](ROADMAP.md).

## License

MIT. See [LICENSE](LICENSE).
