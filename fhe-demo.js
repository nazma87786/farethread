export const demoExpenseCents = Object.freeze([1299, 4875, 2326]);
export const maxExpenseCents = 21845;

export async function aggregateEncryptedExpenses(wasm, amounts) {
  if (
    amounts.length !== 3 ||
    ![...amounts].every(
      (cents) => Number.isInteger(cents) && cents >= 0 && cents <= maxExpenseCents,
    )
  ) {
    throw new RangeError('Expected three amounts from 0 to 21,845 cents.');
  }

  const { instance } = await WebAssembly.instantiate(wasm, {
    farethread: {
      random_fill(pointer, length) {
        const buffer = instance.exports.memory.buffer;
        crypto.getRandomValues(new Uint8Array(buffer, pointer, length));
      },
    },
  });
  const total = instance.exports.aggregate_cents(...amounts);
  if (total < 0) throw new Error('Primus rejected the input amounts.');
  return total;
}

export async function runEncryptedExpenseDemo(amounts) {
  const response = await fetch(new URL('./fhe/primus_bfv.wasm', import.meta.url));
  if (!response.ok) throw new Error('Could not load the Primus FHE module.');
  return aggregateEncryptedExpenses(await response.arrayBuffer(), amounts);
}
