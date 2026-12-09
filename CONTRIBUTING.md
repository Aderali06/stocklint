# Contributing to StockLint

Thanks for helping stock contributors avoid preventable rejections. The most valuable contributions are platform profile updates, new rules, and test fixtures. You do not need to understand the whole codebase to make one.

## Setup

```sh
git clone <this-repo>
cd stocklint
npm test
node bin/stocklint.js check examples/valid --platform adobe-stock
```

Node.js 18 or newer. No dependencies to install. Video checks use `ffprobe` when available.

## Add or fix a platform profile

Profiles are plain JSON in `profiles/`, one file per platform. This is the best first contribution.

1. Copy an existing profile, for example `profiles/vecteezy.json`, to `profiles/<platform-id>.json`.
2. Fill in CSV headers, title and keyword limits, allowed extensions, size caps, and image rules.
3. Add every source you used to `sources` with the date you verified it, and set `lastVerified`.
4. If a limit cannot be verified from an official or reputable source, set it to `null` and explain in `notes`. Never invent a limit.
5. If sources disagree, record the disagreement in `notes` and prefer a warning over a hard error.
6. Add a test in `test/check.test.js` that proves the profile behaves as intended.
7. Run `npm test`.

Profile fields are documented by the existing files. Keep `id` lowercase with hyphens; it is what users pass to `--platform`.

## Add a rule

1. Add the rule to the catalogue in `src/core/rules.js` with a stable id, default severity, and one-line description.
2. Emit findings from `src/core/check.js` with `ruleId`, `severity`, `file`, `message`, `measured`, and a `fix` hint a contributor can act on.
3. Add a test that triggers the rule and, where practical, one that does not.
4. Document the rule in `docs/rules.md`.
5. Run `npm test`.

Rule ids are public API. Do not rename an existing id in a patch release.

## Add a fixture

Small generated assets are preferred over binary blobs from real shoots. `scripts/make-examples.mjs` shows how examples are generated, and `src/core/png-encode.js` can build PNG fixtures in tests. Never commit real contributor assets, releases, or personal metadata.

## Good first issues

See [docs/GOOD_FIRST_ISSUES.md](docs/GOOD_FIRST_ISSUES.md) for scoped starter tasks.

## Pull requests

- One change per pull request where practical.
- Say which platform source you verified, and when, for any limit change.
- Include test output or describe the manual check you ran.
- Be kind in reviews. Maintainers may ask for a source before merging a limit change.

## Code of conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md).
