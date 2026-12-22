import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { aggregateEncryptedExpenses, demoExpenseCents } from '../fhe-demo.js';

const wasm = await readFile(new URL('../fhe/primus_bfv.wasm', import.meta.url));

test('the browser Primus module decrypts exact encrypted expense sums', async () => {
  assert.equal(await aggregateEncryptedExpenses(wasm, demoExpenseCents), 8500);
  assert.equal(await aggregateEncryptedExpenses(wasm, [199, 2301, 7500]), 10000);
  assert.equal(await aggregateEncryptedExpenses(wasm, [0, 1, 21845]), 21846);
  assert.equal(await aggregateEncryptedExpenses(wasm, [0, 0, 0]), 0);
  assert.equal(await aggregateEncryptedExpenses(wasm, [21845, 21845, 21845]), 65535);
});

test('the browser Primus module wrapper rejects amounts outside the demo domain', async () => {
  for (const amounts of [[21846, 0, 0], [-1, 0, 0], [1.5, 0, 0], [0, 0]]) {
    await assert.rejects(aggregateEncryptedExpenses(wasm, amounts), RangeError);
  }
});
