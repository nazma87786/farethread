export const currencies =
  'EUR USD GBP CHF CAD AUD NZD SGD HKD SEK NOK DKK PLN CZK HUF RON TRY ZAR MXN BRL INR CNY THB MYR PHP IDR ILS ISK JPY KRW'.split(
    ' ',
  );
export const digits = (c) => (['JPY', 'KRW', 'ISK'].includes(c) ? 0 : 2);
export function check(ok, message = 'Invalid trip file') {
  if (!ok) throw Error(message);
}
export function today() {
  return new Date().toISOString().slice(0, 10);
}
export function validDate(day) {
  check(
    typeof day === 'string' &&
      /^\d{4}-\d\d-\d\d$/.test(day) &&
      day >= '1999-01-04' &&
      day <= today() &&
      Number.isFinite(Date.parse(day)) &&
      new Date(day).toISOString().startsWith(day),
    'Choose a valid past or current date.',
  );
}
export function minor(amount, c) {
  check(
    typeof amount === 'string' &&
      /^(0|[1-9]\d{0,8})(\.\d{1,2})?$/.test(amount) &&
      Number(amount) > 0 &&
      (amount.split('.')[1] || '').length <= digits(c),
    'Enter a positive amount using the currency’s decimal precision.',
  );
  return Math.round(Number(amount) * 10 ** digits(c));
}
export function rateValue(rate) {
  check(
    typeof rate === 'string' &&
      /^\d{1,6}(\.\d{1,12})?$/.test(rate) &&
      Number(rate) > 0,
    'Enter a positive rate with up to 12 decimal places.',
  );
  return rate;
}
export function convert(amount, from, to, rate) {
  const [units, fraction = ''] = rateValue(rate).split('.');
  const n =
    BigInt(minor(amount, from)) *
    BigInt(units + fraction) *
    10n ** BigInt(digits(to));
  const d = 10n ** BigInt(fraction.length + digits(from));
  const rounded = (2n * n + d) / (2n * d);
  check(
    rounded > 0n && rounded <= 1000000000000n,
    'Converted amount outside supported range.',
  );
  return Number(rounded);
}
export function key(e, to) {
  return [e.currency, to, e.date].join('/');
}
export function source(id) {
  const [from, to, day] = id.split('/');
  check(
    currencies.includes(from) &&
      currencies.includes(to) &&
      from !== to &&
      id === [from, to, day].join('/'),
    'Unsupported pair',
  );
  validDate(day);
  return (
    'https://api.frankfurter.dev/v2/rate/' +
    from +
    '/' +
    to +
    '?date=' +
    day +
    '&providers=ECB'
  );
}
export function extract(id, data) {
  const [from, to, day] = id.split('/');
  check(
    data.base === from && data.quote === to && data.date === day,
    'No matching observation on this date.',
  );
  return rateValue(String(data.rate));
}
export const fields = ['date', 'base', 'quote', 'rate'];
export function inspect(id, a, verify) {
  check(
    a &&
      a.request?.url === source(id) &&
      a.request.method === 'GET' &&
      !a.request.body,
    'Unexpected proof source.',
  );
  check(
    Array.isArray(a.reponseResolve) &&
      a.reponseResolve.length === 4 &&
      fields.every((k) =>
        a.reponseResolve.some(
          (r) => r.keyName === k && r.parsePath === '$.' + k,
        ),
      ),
    'Unexpected response paths.',
  );
  check(
    typeof a.data === 'string' &&
      a.data.length < 4096 &&
      Array.isArray(a.signatures) &&
      a.signatures.length === 1 &&
      typeof a.signatures[0] === 'string',
    'Malformed evidence.',
  );
  check(verify(a) === true, 'Primus signature rejected.');
  return extract(id, JSON.parse(a.data));
}
export function validate(t, verify) {
  const label = (x) =>
    typeof x === 'string' && x === x.trim() && x.length > 0 && x.length <= 48;
  check(
    t?.version === 1 &&
      label(t.title) &&
      currencies.includes(t.currency) &&
      typeof t.sample === 'boolean',
  );
  check(
    Array.isArray(t.people) &&
      t.people.length >= 2 &&
      t.people.length <= 20 &&
      t.people.every(label),
    'Use 2–20 names of up to 48 characters.',
  );
  check(
    new Set(t.people.map((x) => x.toLowerCase())).size === t.people.length,
    'Use distinct names.',
  );
  const person = (i) => Number.isInteger(i) && i >= 0 && i < t.people.length;
  check(
    Array.isArray(t.items) && t.items.length <= 500,
    'Up to 500 expenses per trip.',
  );
  const needed = new Set();
  for (const e of t.items) {
    check(
      label(e.name) && person(e.payer) && currencies.includes(e.currency),
      'Check title, payer and currency.',
    );
    check(
      Array.isArray(e.split) &&
        e.split.length &&
        e.split.every(person) &&
        new Set(e.split).size === e.split.length,
      'Choose who shares the expense.',
    );
    validDate(e.date);
    minor(e.amount, e.currency);
    if (e.currency !== t.currency) needed.add(key(e, t.currency));
  }
  check(t.rates && typeof t.rates === 'object' && !Array.isArray(t.rates));
  for (const [id, r] of Object.entries(t.rates)) {
    check(needed.has(id), 'Unused quote.');
    if (r.proof)
      check(
        inspect(id, r.proof, verify) === r.value,
        'Rate differs from signed value.',
      );
    else
      check(
        r.kind === 'manual' || r.kind === 'reference',
        'Unsigned rate mislabeled.',
      );
    rateValue(r.value);
  }
  return calculate(t);
}
export function calculate(t) {
  const balances = t.people.map(() => 0),
    payments = [];
  let total = 0;
  const amounts = t.items.map((e) => {
    const r =
      e.currency === t.currency ? '1' : t.rates[key(e, t.currency)]?.value;
    if (!r) return null;
    const n = convert(e.amount, e.currency, t.currency, r);
    total += n;
    balances[e.payer] += n;
    const count = e.split.length;
    const order = [...e.split].sort((a, b) => a - b);
    order.forEach(
      (i, j) => (balances[i] -= Math.floor(n / count) + Number(j < n % count)),
    );
    return n;
  });
  if (amounts.includes(null)) return { amounts, total: null, payments: [] };
  const remaining = balances.slice();
  while (Math.max(...remaining) > 0) {
    const from = remaining.indexOf(Math.min(...remaining)),
      to = remaining.indexOf(Math.max(...remaining));
    const amount = Math.min(-remaining[from], remaining[to]);
    payments.push({ from, to, amount });
    remaining[from] += amount;
    remaining[to] -= amount;
  }
  return { amounts, total, payments, balances };
}
