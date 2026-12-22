import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validate,
  convert,
  extract,
  source,
  fields,
  inspect,
  minor,
} from '../model.js';
import { verify } from '../proof.js';
import handler from '../api/core.js';
const id = 'USD/EUR/2025-01-15';
const row = {
  name: 'Rail',
  date: '2025-01-15',
  amount: '10.00',
  currency: 'EUR',
  payer: 0,
  split: [0, 1, 2],
};
const base = () => ({
  version: 1,
  sample: false,
  title: 'Trip',
  currency: 'EUR',
  people: ['A', 'B', 'C'],
  items: [structuredClone(row)],
  rates: {},
});
test('remainder follows participant order', () =>
  assert.deepEqual(validate(base()).balances, [666, -333, -333]));
test('USD historical conversion', () =>
  assert.equal(convert('80', 'USD', 'EUR', '0.97087'), 7767));
test('half-cent rounds up', () =>
  assert.equal(convert('0.01', 'USD', 'EUR', '0.5'), 1));
test('zero decimal currencies in both directions', () => {
  assert.equal(convert('100', 'JPY', 'EUR', '0.006'), 60);
  assert.equal(convert('1.25', 'EUR', 'JPY', '160'), 200);
  assert.throws(() => minor('1.2', 'JPY'));
});
test('partial group, payer excluded', () => {
  const t = base();
  t.items[0].split = [1, 2];
  assert.deepEqual(validate(t).payments, [
    { from: 1, to: 0, amount: 500 },
    { from: 2, to: 0, amount: 500 },
  ]);
});
test('missing prices block settlement', () => {
  const t = base();
  t.items[0].currency = 'USD';
  assert.deepEqual(validate(t), { amounts: [null], total: null, payments: [] });
});
test('preview export and independent recalculation', () => {
  const t = base();
  t.items = ['264', '80', '58.5', '12'].map((amount, i) => ({
    ...row,
    amount,
    currency: i === 1 ? 'USD' : 'EUR',
    payer: i % 3,
  }));
  t.rates[id] = { kind: 'reference', value: '0.97087' };
  const other = JSON.parse(JSON.stringify(t));
  other.total = 0;
  const plan = validate(other, verify);
  assert.equal(plan.total, 41217);
  assert.deepEqual(
    plan.payments.map((p) => p.amount),
    [7889, 5972],
  );
});
test('500 deterministic ledgers settle to zero', () => {
  for (let j = 1; j <= 500; j++) {
    const t = base();
    t.items = Array.from({ length: 7 }, (_, i) => ({
      ...row,
      payer: (j + i) % 3,
      amount: ((i * j + 1) / 100).toFixed(2),
      split: i % 2 ? [0, 2] : [2, 1, 0],
    }));
    const a = validate(t);
    assert.deepEqual(validate(t), a);
    for (const p of a.payments) {
      a.balances[p.from] += p.amount;
      a.balances[p.to] -= p.amount;
    }
    assert.deepEqual(a.balances, [0, 0, 0]);
  }
});
for (const [name, bad] of Object.entries({
  negative: { amount: '-1' },
  zero: { amount: '0' },
  precision: { amount: '1.005' },
  date: { date: '2025-02-29' },
  future: { date: '2999-10-10' },
  payer: { payer: 9 },
  duplicate: { split: [1, 1] },
  empty: { split: [] },
  currency: { currency: 'XXX' },
})) {
  test('reject ' + name, () => {
    const t = base();
    Object.assign(t.items[0], bad);
    assert.throws(() => validate(t));
  });
}
test('reject duplicate people', () => {
  const t = base();
  t.people[0] = 'b';
  assert.throws(() => validate(t));
});
test('reject arbitrary outbound source', () =>
  assert.throws(() => source('https://example.com/')));
test('reject mismatched pair and observation', () => {
  const d = { base: 'USD', quote: 'EUR', date: row.date, rate: 0.97087 };
  assert.equal(extract(id, d), '0.97087');
  assert.throws(() => extract(id, { ...d, quote: 'GBP' }));
  assert.throws(() => extract(id, { ...d, date: '2025-01-14' }));
});
test('reject unsigned verified label', () => {
  const t = base();
  t.items[0].currency = 'USD';
  t.rates[id] = { kind: 'verified', value: '1' };
  assert.throws(() => validate(t, verify));
});
test('reject missing evidence, altered source, malformed signature and altered data', () => {
  const invalid = {
    request: { url: source(id), method: 'GET', header: '', body: '' },
    reponseResolve: fields.map((k) => ({
      keyName: k,
      parsePath: '$.' + k,
      parseType: 'json',
    })),
    data: '{}',
    signatures: ['invalid'],
    recipient: '0x' + '0'.repeat(40),
    attConditions: '',
    timestamp: 1,
    additionParams: '',
  };
  assert.throws(() => inspect(id, null, verify));
  assert.throws(
    () =>
      inspect(
        id,
        { ...invalid, request: { url: 'https://example.com' } },
        verify,
      ),
    /source/,
  );
  assert.throws(() => inspect(id, invalid, verify));
  assert.throws(() =>
    inspect(id, { ...invalid, data: '{"rate":"1"}' }, verify),
  );
});
test('no proof access without operator authorization', async () => {
  const res = {
    setHeader() {},
    status(n) {
      this.code = n;
      return this;
    },
    end() {},
  };
  await handler({ method: 'POST', headers: {} }, res);
  assert.equal(res.code, 404);
});
