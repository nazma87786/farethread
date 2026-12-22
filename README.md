# Farethread

A local-first trip ledger for friends who pay in different currencies. Choose a settlement currency, enter expenses and split each one among the people who shared it. A dated rate is reused across matching expenses. Recipients can independently verify any attached Primus quotes and recalculate the transfers from the original inputs.

[Website](https://farethread.vercel.app) · [Reviewer guide](docs/reviewer.md) · [Architecture and security](docs/architecture.md) · [Tests](docs/tests.txt) · [Mobile](docs/mobile.jpg)

![Example trip with an unsigned reference rate](docs/desktop.jpg)

## Run locally

Use Node 22 and pnpm. Run `pnpm install --frozen-lockfile --ignore-scripts`, `pnpm test`, then `pnpm dev`. Use `pnpm build` to produce dist. The Vite client supports trip editing, manual and public rates, verification and import without server credentials. The operator route requires a Vercel Node function and server-only secrets. Core uses its WASM backend.

## Status

The [Core SDK](https://github.com/primus-labs/zktls-core-sdk) initialized in a Vercel diagnostic. Its proxy and attestor both refused the connection. Successful live issuance, genuine proof import and tamper rejection against a genuine signature remain pending. The Lisbon example is preview data with an unsigned ECB reference. Totals estimate a group settlement and exclude card fees.

## Data

The browser keeps one active trip on this device. Export a JSON backup before starting another. Exported files include names, expenses and attached evidence. Review their contents before sharing. A recipient can change trip details independently. A Primus signature authenticates the quoted data only.
