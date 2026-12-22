# Farethread

A local-first trip ledger for friends who pay in different currencies. Choose a settlement currency, enter expenses and split each one among the people who shared it. A dated rate is reused across matching expenses. Recipients can independently verify any attached Primus quotes and recalculate the transfers from the original inputs.

[Website](https://farethread.vercel.app) · [Reviewer guide](docs/reviewer.md) · [Architecture and security](docs/architecture.md) · [Tests](docs/tests.txt) · [Mobile](docs/mobile.jpg)

![Example trip with an unsigned reference rate](docs/desktop.jpg)

## Run locally

Use Node 22 and pnpm. Run `pnpm install --frozen-lockfile --ignore-scripts`, `pnpm test`, then `pnpm dev`. Use `pnpm build` to produce dist. The Vite client supports trip editing, manual and public rates, verification and import without server credentials. The operator route requires a Vercel Node function and server-only secrets. Core uses its WASM backend.

Open **Encrypted expense demo** in the sidebar and edit three synthetic amounts in euro cents. The pinned Primus BFV WebAssembly module encrypts each amount, adds the ciphertexts and decrypts their sum locally. The default inputs `1299 + 4875 + 2326` yield **8500 cents (€85.00)**. Editing them to `199 + 2301 + 7500` yields **10000 cents (€100.00)**. The [reviewer guide](docs/reviewer.md#encrypted-expense-demo) includes the test cases and rebuild steps. The [submission PDF](docs/Farethread.pdf) records the observed results.

The demo uses experimental cryptographic parameters for synthetic data. The ledger’s ECB reference rates are unsigned. Authenticating an exchange rate is a separate zkTLS workflow.

## Status

The [Core SDK](https://github.com/primus-labs/zktls-core-sdk) initialized in a Vercel diagnostic. Its proxy and attestor both refused the connection. Successful live issuance, genuine proof import and tamper rejection against a genuine signature remain pending. The Lisbon example is preview data with an unsigned ECB reference. Totals estimate a group settlement and exclude card fees.

## Data

The browser keeps one active trip on this device. Export a JSON backup before starting another. Exported files include names, expenses and attached evidence. Review their contents before sharing. A recipient can change trip details independently. A Primus signature authenticates the quoted data only.
