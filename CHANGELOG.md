# Changelog

All notable changes to StockLint are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [0.6.0] - 2026-12-27

### Added

- RawPixel profile (#67, thanks @flaviomartil).
- Artgrid profile (#72, thanks @Aaryanvyas).
- Motion Array profile (#74, thanks @Beehtrix).
- Portuguese (pt-BR) README (#73, thanks @Denny4K).
- Video duration range warning: warn when a clip is outside the profile's duration range (#75, thanks @andrewcb22).
- Example batches and docs updates (#65 @Brilliancoder, #66/#69 @Aaryanvyas, #68 @andrewcb22).

Eighteen platforms supported: 123RF, Adobe Stock, Alamy, Artgrid, Depositphotos,
Dreamstime, Envato Elements, Freepik, iStock, MiriCanvas, Motion Array, Pond5,
RawPixel, Shutterstock, Storyblocks, Vecteezy, VectorStock, and Wirestock.

## [0.5.0] - 2026-12-19

### Added

- Freepik profile (#57, thanks @sanskritis089-cmyk).
- HTML report format (#53, thanks @Beehtrix).
- Keyword stem-duplicate warning (#52, thanks @Beehtrix).

Fifteen platforms supported: 123RF, Adobe Stock, Alamy, Depositphotos,
Dreamstime, Envato Elements, Freepik, iStock, MiriCanvas, Pond5, Shutterstock,
Storyblocks, Vecteezy, VectorStock, and Wirestock.

## [0.4.0] - 2026-12-15

### Added

- Envato Elements, Alamy, and VectorStock platform profiles (#41, #42, #43).
- Wirestock platform profile (#45), verified against Wirestock's official
  submission guidelines and terms of use.
- Storyblocks platform profile (#47), verified against Storyblocks' official
  contributor FAQ.
- Dreamstime example batch (#51).

Fourteen platforms supported: 123RF, Adobe Stock, Alamy, Depositphotos,
Dreamstime, Envato Elements, iStock, MiriCanvas, Pond5, Shutterstock,
Storyblocks, Vecteezy, VectorStock, and Wirestock.

## [0.3.0] - 2026-12-12

### Added

- Pond5, Depositphotos, 123RF, and Dreamstime platform profiles
  (#31 chenxiaokeng666-prog, #32 Phantom6Paradise7,
  #33 and #36 lb1192176991-lab). Nine platforms supported.
- Adobe Stock category ids recorded, with a warning on unknown
  values (#37, lb1192176991-lab).

### Changed

- Vecteezy and Shutterstock limits verified from official pages
  (#34, #35, lb1192176991-lab).

## [0.2.0] - 2026-12-11

### Added

- iStock platform profile, the fifth supported platform (#30,
  chenxiaokeng666-prog). Sources cited; unverified limits left empty.
- PNG palette support (#24, lb1192176991-lab).
- PNG 16-bit support (#20, lb1192176991-lab).
- EPS BoundingBox reading (#19, lb1192176991-lab).
- Warning when a title is just a keyword list (#18, Yash-Bokade).
- Example batches for MiriCanvas, Vecteezy, and Shutterstock
  (#21, #22, #23, lb1192176991-lab).

### Changed

- Indonesian README refreshed and stale PNG limitation fixed in both
  READMEs (#29), with the follow-up README accuracy notes applied.

## [0.1.2] - 2026-12-10

### Fixed

- Match `mcpName` capitalization to the GitHub username for MCP Registry verification.

## [0.1.1] - 2026-12-10

### Added

- `mcpName` verification field and `server.json` for the official MCP Registry.

## [0.1.0] - 2026-12-09

### Added

- CLI with `check`, `platforms`, `rules`, `mcp`, `--help`, and `--version`.
- Platform profiles for Adobe Stock, Shutterstock, Vecteezy, and MiriCanvas,
  each with sources and a last-verified date.
- CSV checks: headers, row and size caps, duplicate rows, filename matching,
  title and keyword limits, duplicates, required categories.
- File checks: extensions, size caps, exact duplicates via SHA-256.
- Image checks: PNG, JPEG, WebP, GIF, and SVG dimensions, megapixel range,
  shortest and longest side, square expectation, PNG alpha margin, SVG
  embedded raster, live text, and font references.
- EXIF GPS warning for JPEG files.
- Video metadata via ffprobe when available, with a graceful skip warning.
- MCP server over stdio with `stocklint_check`, `stocklint_platforms`, and
  `stocklint_rules`.
- Valid and invalid examples, English and Indonesian READMEs, contributing
  guide, and good-first-issue list.
