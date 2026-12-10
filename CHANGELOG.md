# Changelog

All notable changes to StockLint are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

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
