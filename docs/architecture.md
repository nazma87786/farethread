# Architecture and security

## Money and state

The Vite client saves validated trip version 1 in localStorage. Participant indexes determine remainder allocation. Removing an unused participant remaps indexes. Referenced participants must first be removed from affected expenses. Each trip supports 2–20 people and up to 500 expenses. The application supports 30 settlement and spending currencies. Availability of dated observations depends on the ECB series.

The model parses currency precision, converts minor units with a BigInt rational and rounds half up once per expense. JPY, ISK and KRW have zero decimal places. Each beneficiary pays an equal integer share, with remaining units distributed in participant order. The payer receives the entire credit even when excluded from the split. Repeatedly match the largest debt and credit, breaking ties by participant order. This deterministic method clears at least one balance per transfer. Missing rates suspend the entire plan.

## Evidence

One quote covers a source currency, settlement currency and exact UTC calendar date. The request is a GET to the Frankfurter v2 rate endpoint with providers=ECB. Dates before 1999, future dates, mismatched provider URLs and nearby observations are rejected. An ordinary browser fetch or typed rate produces an explicitly unverified estimate.

The operator opens /#operator, selects a currency pair and authenticates via the password field. The server reads PRIMUS_APP_ID, PRIMUS_APP_SECRET and PROOF_TEST_TOKEN from Vercel Production only. A bearer comparison gates POST /api/core. The server constructs the URL from validated inputs, initializes Core 0.3.9 in WASM mode, checks both sockets, the exact observation and the free allowance, then signs a Proxy TLS request revealing date, base, quote and rate. One SDK invocation is allowed per warm process. This duplicate guard resets on cold start and provides no distributed quota guarantee. Keep the operator token private. The URL fragment is a display control only.

The server verifies using Core and tests a modified rate before returning evidence. The client imports the same SDK's attestation encoding and production signer constant. It uses ethers recovery, checks the requested endpoint, method, response paths and signed data, and rechecks on import and reload. The SDK spells its response field reponseResolve. Review these package internals before changing SDK versions. Page Core uses a different signer in the earlier prototype.

## Synthetic FHE computation

The sidebar demo loads a static WebAssembly module built from the pinned Primus BFV Rust crates. Browser Web Crypto supplies entropy to the module. Each run generates a key pair, encrypts three editable synthetic integer-cent inputs, adds the ciphertexts with the BFV evaluator and decrypts only their sum. Each amount is bounded to 21,845 cents, so the sum stays below the plaintext modulus of 65,537. The JavaScript check compares the decrypted result with the integer sum of the entered amounts.

The key, ciphertexts and synthetic amounts stay in the browser. The demo uses small functional parameters, runs all stages in one browser context and makes no production security claim. It reads no trip data and produces a local calculation. The zkTLS evidence path authenticates signed rate observations when genuine attestations are available.

## Boundaries

All inputs, derived totals and participant data are local. Only the requested date and pair reach the rate service during reference lookup. The operator sends the pair and date to the backend and the access token in an authorization header. Tokens are absent from exports. Import validates a candidate before replacing active data and ignores supplied totals. Rate signatures do not authenticate people, expenses, card debits, payment completion or the origin of a trip file. Keep backups and avoid simultaneous edits across tabs. Generated files are plaintext.

## Deployment

Vercel serves dist and api/core.js on Node 22. The function includes Core's WASM and worker assets with a 180-second ceiling. Set server secrets in the dashboard only. For production use the generated deployment URL to verify the build before promotion when rollback mode is enabled. Roll back to the last known good deployment if acceptance fails.
