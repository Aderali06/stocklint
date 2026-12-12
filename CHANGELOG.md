# Changelog

All notable changes to StockLint are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- `keywords-stem-duplicate` rule: warns when keywords repeat a word stem,
  e.g. `sunset` and `sunsets` (#7, lb1192176991-lab).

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
