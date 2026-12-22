# Reviewer guide

1. Open the Lisbon preview. The [15 January 2025 reference](https://api.frankfurter.dev/v2/rate/USD/EUR?date=2025-01-15&providers=ECB) converts USD 80 at 0.97087 to EUR 77.67. Total EUR 412.17. Theo pays Mina EUR 78.89 and Jules pays Mina EUR 59.72. The reference is unsigned.
2. Export the trip. Start a trip with three travellers and EUR settlement. Enter EUR 10 paid by the first person for everyone. Each other traveller owes EUR 3.33. Change the beneficiaries to the other two. Each owes EUR 5.00.
3. Reject a negative amount, duplicate name or empty split. Remove an expense and reload to check persistence.
4. Add a foreign expense. With the rate missing, the total stays pending. Fetch an exact ECB rate or save a manual rate. A weekend fallback with a different date is rejected. Change the settlement currency to clear obsolete rates.
5. Import the saved preview. Review the replacement prompt. Recalculation uses the expenses even if an extra total field was added to the JSON.

## Encrypted expense demo

1. Open [Farethread](https://farethread.vercel.app), or run `pnpm dev`. In **Encrypted expense demo**, select **Open demo**. Enter three synthetic amounts from 0 to 21,845 euro cents and select **Run demo**.
2. Reproduce the following results from the Chrome release-candidate check. Editing an amount clears the previous result, and 21,846 in a single field is rejected. Each run uses fresh randomness.

   | Expense 1 | Expense 2 | Expense 3 | Decrypted total |
   | ---: | ---: | ---: | ---: |
   | 1,299 | 4,875 | 2,326 | 8,500 cents (€85.00) |
   | 199 | 2,301 | 7,500 | 10,000 cents (€100.00) |
   | 0 | 1 | 21,845 | 21,846 cents (€218.46) |

3. The pinned [Primus BFV library](https://github.com/primus-labs/primus-fhe/tree/15eb8a37d10edbfc63164f2474f2ebb0bd490917/crates/primus_bfv) public-key encrypts each integer-cent amount, adds the three ciphertexts and decrypts the aggregate. The local demo uses experimental parameters and synthetic data only. It requires no account or proof quota. The Lisbon ledger continues to show the exchange rate as **Reference · unverified**. The zkTLS operator workflow handles exchange-rate authentication separately.
4. Run `pnpm test` to exercise the bundled WASM with the demo inputs, zeros, the largest permitted sum and invalid input. With stable Rust 1.100.1 installed, run `cargo test --release --locked` from `fhe/` for the Rust encryption and aggregation tests. Those tests also check that two encryptions of the same amount produce distinct ciphertexts that both decrypt correctly.

To rebuild the bundled module, run these commands from `fhe/` with Rust 1.100.1.

```sh
rustup target add wasm32-unknown-unknown
cargo build --release --locked --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/farethread_fhe.wasm primus_bfv.wasm
```

The included WASM has SHA-256 `0bb4d90574bbe0764ea705f84273e46c50ff073c47a0febb544d92d6eee56766`. See the [third-party notices](../public/primus-fhe-notices.txt).

## Pending live acceptance

When Primus service is reachable, an authorized operator can generate a quote. Export proof from its rate editor. Import the evidence into a matching trip on a clean device. Verify the Primus status, observation and resulting payments. Test altered rate must reject a changed value. Editing proof data, substituting another pair or changing the signed source must fail before replacing the stored trip. Export the entire trip for a second independent calculation.

The [Vercel diagnostic](https://vercel.com/nazma87786/farethread/8gbJrHLqyDvfD1pQZNBK9H9cqty4) requires dashboard access. It returned init 0 in iad1 on Node 22.24.0, proxy ECONNREFUSED, attestor ECONNREFUSED and attempted false. There is no genuine proof artifact yet. The automated suite covers arithmetic, input validation, invalid evidence and access denial.
