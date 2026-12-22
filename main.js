import {
  check,
  currencies,
  extract,
  inspect,
  key,
  minor,
  source,
  today,
  validate,
  digits,
} from './model.js';
import { verify } from './proof.js';
import { demoExpenseCents, maxExpenseCents, runEncryptedExpenseDemo } from './fhe-demo.js';
const $ = (s) => document.querySelector(s);
const dialog = $('dialog'),
  form = $('form');
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const money = (n, c = trip.currency) =>
  new Intl.NumberFormat('en-IE', { style: 'currency', currency: c }).format(
    n / 10 ** digits(c),
  );
const date = (s) =>
  new Date(s + 'T12:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
const button = (action, label, cls = '', i = '') =>
  `<button type="button" class="${cls}" data-action="${action}" data-i="${i}">${label}</button>`;
const options = (list, current) =>
  list
    .map((x) => `<option ${current === x ? 'selected' : ''}>${x}</option>`)
    .join('');
const store = 'farethread-trip-v1';
const sample = {
  version: 1,
  title: 'Lisbon weekend',
  currency: 'EUR',
  sample: true,
  people: ['Mina', 'Jules', 'Theo'],
  items: [
    ['Alfama stay', '264.00', 'EUR', 0],
    ['Walking tour', '80.00', 'USD', 1],
    ['Dinner in Chiado', '58.50', 'EUR', 2],
    ['Tram tickets', '12.00', 'EUR', 0],
  ].map(([name, amount, currency, payer]) => ({
    name,
    amount,
    currency,
    payer,
    split: [0, 1, 2],
    date: '2025-01-15',
  })),
  rates: { 'USD/EUR/2025-01-15': { kind: 'reference', value: '0.97087' } },
};
let trip = structuredClone(sample),
  timer,
  selected,
  submit,
  proofUsed = false,
  version = 0;
function notify(message) {
  clearTimeout(timer);
  $('#notice').textContent = message;
  timer = setTimeout(() => ($('#notice').textContent = ''), 6500);
}
function ids(t) {
  return [
    ...new Set(
      t.items
        .filter((x) => x.currency !== t.currency)
        .map((x) => key(x, t.currency)),
    ),
  ];
}
function commit(t, importing = false) {
  if (!importing)
    for (const id of Object.keys(t.rates))
      if (!ids(t).includes(id)) delete t.rates[id];
  validate(t, verify);
  const raw = JSON.stringify(t);
  check(raw.length < 1500000, 'Trip is too large for local storage.');
  localStorage.setItem(store, raw);
  trip = t;
  version++;
  dialog.close();
  render();
}
function change(fn) {
  const t = structuredClone(trip);
  fn(t);
  commit(t);
}
function open(title, html, action, caption = 'Save') {
  form.innerHTML = `<div class="bar"><h2>${title}</h2>${button('close', '×', 'close')}</div>${html}<p role="alert"></p><div class="bar bottom">${button('close', 'Cancel')}<button class="dark">${caption}</button></div>`;
  submit = action;
  if (!dialog.open) dialog.showModal();
}
function state(r) {
  return r?.proof
    ? 'Primus verified'
    : r?.kind === 'manual'
      ? 'Manual · unverified'
      : r
        ? 'Reference · unverified'
        : 'Rate needed';
}
function render() {
  const { people, items, currency, sample } = trip;
  const { total, amounts, payments } = validate(trip, verify);
  const quotes = ids(trip),
    dates = items.map((x) => x.date).sort();
  const unverified = quotes.some((id) => !trip.rates[id]?.proof);
  const avatars = people
    .slice(0, 4)
    .map((n) => `<i>${esc([...n][0])}</i>`)
    .join('');
  $('#app').innerHTML =
    `<section class="hero"><div class="art"><i></i><i></i><i></i><b></b><b></b></div>
 <div><div class="meta">${sample ? 'Preview data · ' : ''}${dates.length ? date(dates[0]) + (dates.at(-1) !== dates[0] ? ' – ' + date(dates.at(-1)) : '') : 'New trip'}</div>
 <h1>${esc(trip.title)}</h1>
 <button class="people" data-action="people"><span>${avatars}</span>${people.length <= 3 ? people.map(esc).join(', ') : people.length + ' travellers'} <u>Edit trip</u></button></div>
 <div class="total"><span>Total shared</span><strong>${total === null ? 'Pending' : money(total)}</strong><small>Settlement · ${currency}</small></div></section>
 <div class="columns"><section><div class="bar lead"><div><h2>Expense ledger</h2><small>${items.length} expense${items.length === 1 ? '' : 's'} · ${people.length} travellers</small></div>${button('add', '＋ Add expense', 'dark')}</div>
 <div class="list">${items.map((e, i) => `<button class="row expense" data-action="edit" data-i="${i}"><i class="avatar a${e.payer % 3}">${esc([...people[e.payer]][0])}</i><span><b>${esc(e.name)}</b><small>${esc(people[e.payer])} paid · ${date(e.date)} · ${e.split.length === people.length ? 'Everyone' : e.split.length + ' sharing'}</small></span><span class="amount">${money(minor(e.amount, e.currency), e.currency)}<small>${e.currency === currency ? currency : amounts[i] === null ? 'Rate needed' : '≈ ' + money(amounts[i])}</small></span><span aria-hidden="true">›</span></button>`).join('') || '<p>Add the first expense to start your ledger.</p>'}</div>
 <small class="note">Saved on this device · Export before switching trips.</small></section>
 <aside><section class="panel"><h2>Exchange rates</h2>${
   quotes
     .map((id, i) => {
       const r = trip.rates[id],
         [from, to, day] = id.split('/');
       return `<button class="rate" data-action="rate" data-i="${i}"><span class="bar">${from} → ${to}<small class="${r?.proof ? 'green' : 'amber'}">${state(r)}</small></span><span class="bar"><b>${r ? '1 ' + from + ' = ' + esc(r.value) + ' ' + to : 'Set rate'}</b>›</span><small>${date(day)}</small></button>`;
     })
     .join('') || '<p>All expenses use ' + currency + '.</p>'
 }${quotes.length ? '<small>Conversion estimates exclude card fees.</small>' : ''}</section>
 <section class="panel plan"><h2>Reimbursement plan</h2>
 ${total === null ? '<p>Set missing rates to calculate transfers.</p>' : payments.map((p) => `<div class="row"><span>${esc(people[p.from])} → ${esc(people[p.to])}</span><b>${money(p.amount)}</b></div>`).join('') || '<p>Everyone is settled.</p>'}
 ${total !== null && unverified ? '<small>Estimate · includes unverified rates</small>' : ''}
 ${total !== null && payments.length ? button('copy', 'Copy plan', 'copy') : ''}</section>
 <section class="panel"><h2>Encrypted expense demo</h2>
 <p>Sum three synthetic euro expenses with Primus FHE.</p>
 ${button('fhe', 'Open demo', 'copy')}</section></aside></div>`;
}
function encryptedExpenseDemo() {
  const fields = demoExpenseCents.map((cents, i) =>
    `<label>Expense ${i + 1}<input name="cents" type="number" inputmode="numeric" min="0" max="${maxExpenseCents}" step="1" required value="${cents}"></label>`,
  ).join('');
  open(
    'Encrypted expense demo',
    `<small>Synthetic amounts in euro cents. Experimental Primus BFV parameters.</small>
 <div id="fhe-amounts">${fields}</div>
 <p role="status" id="fhe-result"></p>`,
    async (data) => {
      const amounts = data.getAll('cents').map(Number);
      const result = $('#fhe-result');
      const run = form.querySelector('.bottom .dark');
      const inputs = [...form.querySelectorAll('#fhe-amounts input')];
      run.disabled = true;
      for (const input of inputs) input.disabled = true;
      result.textContent = 'Running Primus FHE…';
      try {
        const total = await runEncryptedExpenseDemo(amounts);
        const expected = amounts.reduce((sum, cents) => sum + cents, 0);
        check(total === expected, 'The decrypted total did not match the expected sum.');
        result.textContent = `Decrypted total · ${money(total, 'EUR')} (${total} cents)`;
      } catch (err) {
        result.textContent = err.message || 'The Primus demo could not run.';
      } finally {
        run.disabled = false;
        for (const input of inputs) input.disabled = false;
      }
    },
    'Run demo',
  );
  $('#fhe-amounts').oninput = () => { $('#fhe-result').textContent = ''; };
}
function editTrip(fresh) {
  const t = fresh
    ? {
        version: 1,
        title: '',
        currency: trip.currency,
        people: ['', ''],
        items: [],
        rates: {},
        sample: false,
      }
    : structuredClone(trip);
  const person = (name, i = '') =>
    `<div class="bar"><input name="person" data-old="${i}" aria-label="Traveller name" value="${esc(name)}" maxlength="48" required placeholder="Name">${button('remove', 'Remove')}</div>`;
  open(
    fresh ? 'New trip' : 'Edit trip',
    `<label>Trip name<input name="title" value="${esc(t.title)}" maxlength="48" required></label>
 <label>Settle in<select name="currency">${options(currencies, t.currency)}</select></label>
 <h3>Travellers</h3><div id="names">${t.people.map(person).join('')}</div>${button('more', '＋ Add traveller')}
 <small>${fresh ? 'Replaces the current trip. Export a copy first.' : 'New travellers join future expenses. Changing currency resets rates.'}</small>`,
    (d) => {
      const nodes = [...form.querySelectorAll('[name=person]')];
      const remap = (i) => nodes.findIndex((n) => n.dataset.old === String(i));
      for (const e of t.items)
        check(
          [e.payer, ...e.split].every((i) => remap(i) >= 0),
          'Remove this traveller from their expenses first.',
        );
      const next = structuredClone(t);
      next.people = nodes.map((n) => n.value.trim());
      next.title = d.get('title').trim();
      next.currency = d.get('currency');
      for (const e of next.items) {
        e.payer = remap(e.payer);
        e.split = e.split.map(remap);
      }
      commit(next);
    },
    fresh ? 'Create trip' : 'Save changes',
  );
  $('#names').parentElement.querySelector('[data-action=more]').onclick = () =>
    $('#names').insertAdjacentHTML('beforeend', person(''));
}
function expense(i) {
  const e = trip.items[i] || {
    name: '',
    amount: '',
    payer: 0,
    split: trip.people.map((_, j) => j),
    date: today(),
    currency: trip.currency,
  };
  open(
    i < 0 ? 'Add expense' : 'Edit expense',
    `<label>Expense<input name="name" required maxlength="48" value="${esc(e.name)}" placeholder="e.g. Airport train"></label>
 <div class="pair"><label>Amount<input name="amount" inputmode="decimal" required value="${esc(e.amount)}" placeholder="0.00"></label>
 <label>Currency<select name="currency">${options(currencies, e.currency)}</select></label></div>
 <div class="pair"><label>Paid by<select name="payer">${trip.people.map((n, j) => `<option value="${j}" ${j === e.payer ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
 <label>Date<input type="date" name="date" value="${esc(e.date)}" required max="${today()}"></label></div>
 <h3>Split equally between</h3><div class="choices">${trip.people.map((n, j) => `<label><input type="checkbox" name="split" value="${j}" ${e.split.includes(j) ? 'checked' : ''}>${esc(n)}</label>`).join('')}</div>
 ${i < 0 ? '' : button('delete', 'Delete expense', 'danger', i)}`,
    (d) => {
      const item = {
        ...Object.fromEntries(d),
        name: d.get('name').trim(),
        payer: +d.get('payer'),
        amount: d.get('amount').trim().replace(',', '.'),
        split: d.getAll('split').map(Number),
      };
      change((t) => (t.items[i < 0 ? t.items.length : i] = item));
      const id = key(item, trip.currency);
      if (item.currency !== trip.currency && !trip.rates[id]) rate(id);
    },
    i < 0 ? 'Add expense' : 'Save changes',
  );
}
function rate(id) {
  selected = id;
  const [from, to, day] = id.split('/'),
    r = trip.rates[id];
  open(
    from + ' → ' + to,
    `<p>${date(day)} · ${state(r)}</p><a target="_blank" rel="noreferrer" href="${source(id)}">Frankfurter · ECB ↗</a>
 <label>1 ${from} in ${to}<input name="value" inputmode="decimal" required value="${esc(r?.value || '')}"></label>
 <small>Manual and reference rates are unverified. Saving replaces any attached proof.</small>
 <div class="choices">${button('lookup', 'Fetch ECB rate')}${button('attach', 'Import proof')}${r?.proof ? button('proof', 'Export proof') + button('tamper', 'Test altered rate') : ''}</div>
 ${location.hash === '#operator' ? '<label>Operator access<input type="password" autocomplete="off" id="access"></label>' + button('generate', 'Generate one proof') : ''}`,
    (d) =>
      assign(id, {
        kind: 'manual',
        value: d.get('value').trim().replace(',', '.'),
      }),
    'Save manual rate',
  );
}
function assign(id, r) {
  change((t) => (t.rates[id] = r));
}
function download(value, name) {
  const a = document.createElement('a');
  a.download = 'farethread-' + name + '.json';
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(value)], { type: 'application/json' }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function error(e) {
  const msg =
    e instanceof SyntaxError
      ? 'Invalid JSON file.'
      : e.message || 'Action failed.';
  if (dialog.open) form.querySelector('[role=alert]').textContent = msg;
  else notify(msg);
}
form.onsubmit = (e) => {
  e.preventDefault();
  try {
    submit(new FormData(form));
  } catch (err) {
    error(err);
  }
};
let attachId;
$('#file').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    check(file.size < 6000000, 'File too large.');
    const data = JSON.parse(await file.text());
    if (attachId) {
      const proof = data.attestation;
      assign(attachId, { value: inspect(attachId, proof, verify), proof });
      notify('Primus proof verified');
    } else {
      validate(data, verify);
      open(
        'Import trip',
        `<p>${esc(data.title)} · ${data.items.length} expenses</p><small>Replaces this device’s current trip. Only signed rates are authenticated.</small>`,
        () => commit(data, true),
        'Replace trip',
      );
    }
  } catch (err) {
    error(err);
  }
};
document.onclick = async (e) => {
  const b = e.target.closest('[data-action]');
  if (!b) return;
  const i = Number(b.dataset.i),
    id = selected,
    v = version;
  try {
    switch (b.dataset.action) {
      case 'close':
        dialog.close();
        break;
      case 'new':
        editTrip(true);
        break;
      case 'people':
        editTrip(false);
        break;
      case 'remove':
        b.parentElement.remove();
        break;
      case 'add':
        expense(-1);
        break;
      case 'edit':
        expense(i);
        break;
      case 'delete':
        open(
          'Delete expense?',
          `<p>${esc(trip.items[i].name)}</p>`,
          () => change((t) => t.items.splice(i, 1)),
          'Delete',
        );
        break;
      case 'rate':
        rate(ids(trip)[i]);
        break;
      case 'fhe':
        encryptedExpenseDemo();
        break;
      case 'save':
        download(trip, 'trip');
        break;
      case 'load':
      case 'attach':
        attachId = b.dataset.action === 'attach' ? id : null;
        $('#file').click();
        break;
      case 'proof':
        download({ attestation: trip.rates[id].proof }, 'proof');
        break;
      case 'tamper': {
        const a = trip.rates[id].proof;
        const altered = {
          ...a,
          data: JSON.stringify({ ...JSON.parse(a.data), rate: '0' }),
        };
        check(!verify(altered), 'Unexpected signature acceptance.');
        form.querySelector('[role=alert]').textContent =
          'Altered rate rejected by signature check.';
        break;
      }
      case 'copy': {
        const lines = [
          trip.title + (trip.sample ? ' (preview data)' : ''),
          ...validate(trip, verify).payments.map(
            (p) =>
              trip.people[p.from] +
              ' → ' +
              trip.people[p.to] +
              ' ' +
              money(p.amount),
          ),
        ];
        if (ids(trip).some((k) => !trip.rates[k]?.proof))
          lines.push('Estimate · includes unverified rates');
        await navigator.clipboard.writeText(lines.join('\n'));
        notify('Plan copied');
        break;
      }
      case 'lookup': {
        b.disabled = true;
        b.textContent = 'Fetching…';
        const response = await fetch(source(id), {
          credentials: 'omit',
          signal: AbortSignal.timeout(10000),
        });
        check(
          response.ok,
          'Rate unavailable. Check the date or enter a manual rate.',
        );
        const value = extract(id, await response.json());
        if (v === version && b.isConnected && dialog.open)
          assign(id, { value, kind: 'reference' });
        break;
      }
      case 'generate': {
        check(
          !proofUsed && $('#access').value,
          'Operator access required or attempt already used.',
        );
        proofUsed = true;
        b.disabled = true;
        b.textContent = 'Checking Primus…';
        const token = $('#access').value;
        $('#access').value = '';
        const res = await fetch('/api/core', {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + token,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ id }),
          redirect: 'error',
        });
        const result = await res.json().catch(() => ({}));
        check(
          res.ok,
          (result.stage || 'Request declined') +
            ' ' +
            JSON.stringify(result.checks || {}),
        );
        const proof = result.attestation,
          value = inspect(id, proof, verify);
        download({ attestation: proof }, 'proof');
        if (v === version) assign(id, { value, proof });
        notify('Primus quote verified');
        break;
      }
    }
  } catch (err) {
    error(err);
  } finally {
    if (b.dataset.action === 'lookup') {
      b.disabled = false;
      b.textContent = 'Fetch ECB rate';
    }
  }
};
try {
  const raw = localStorage.getItem(store);
  if (raw) {
    const data = JSON.parse(raw);
    validate(data, verify);
    trip = data;
  }
} catch {
  notify('Stored trip unavailable. Showing preview data.');
}
render();
