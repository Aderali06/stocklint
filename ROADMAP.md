# Roadmap

StockLint grows by platform profiles, rules, and fixtures. Items are ordered
by contributor value, not promised dates.

## Next

- Verify Shutterstock and Vecteezy file size and dimension limits from
  official pages and fill in the null profile fields.
- Near-duplicate detection with perceptual hashing for images, so similar
  content in one batch is flagged before submission.
- Video loop seamlessness check: compare first and last frames for loop clips.
- Web checker: drag and drop a batch in the browser, same core, no upload.
- Publish to npm and list the MCP server in public MCP registries.

## Later

- More platform profiles: Freepik, Dreamstime, Pond5, 123RF, iStock.
- EPS and AI header inspection.
- Keyword relevance helpers: repeated word stems, singular and plural pairs.
- Category validation against each platform's published category list.
- HTML report output.
- Watch mode for a batch folder while preparing metadata.

## Non-goals

- Generating titles or keywords with AI. Other tools do that; StockLint verifies.
- Uploading to platforms or automating contributor portals.
- Guaranteeing acceptance. Reviewers decide; StockLint only catches
  preventable file and metadata problems.
