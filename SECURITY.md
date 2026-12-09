# Security Policy

StockLint runs locally on files you point it at. It makes no network requests. The MCP server reads JSON-RPC from stdin and writes responses to stdout; only connect it to clients you trust, because `stocklint_check` can read any folder the process can access.

If you find a security issue, for example a crafted CSV, PNG, JPEG, or SVG that crashes the checker or reads outside the batch folder, please report it privately to the maintainer instead of opening a public issue with exploit details. Include the StockLint version, platform profile, and a minimal file that reproduces the problem if you can share one safely.

Supported version: the latest release on the main branch.
