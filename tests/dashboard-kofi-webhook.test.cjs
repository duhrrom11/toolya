const assert = require('node:assert/strict');
const test = require('node:test');
const handlerModule = import('../supabase/functions/kofi-webhook/handler.mjs');

const verificationToken = 'isolated-webhook-fixture';
const url = 'https://test.invalid/functions/v1/kofi-webhook?month=2026-12';
const fixture = {
  verification_token: verificationToken,
  message_id: 'payment-123',
  timestamp: '2026-12-01T10:00:00Z',
  type: 'Donation',
  amount: '12.30',
  currency: 'EUR',
  from_name: 'Synthetic payer',
  email: 'payer@example.invalid',
  message: 'A private note',
};
const owner = {
  id: '53d185ba-d248-4e8e-899e-836e4090e87f',
  email: 'info@toolya.app',
  email_confirmed_at: '2026-11-01T12:00:00Z',
  app_metadata: { toolya_stats_admin: true },
};
const submit = (data = fixture) => new Request(url, {
  method: 'POST',
  body: new URLSearchParams({ data: JSON.stringify(data) }),
});
const read = (token, address = url) => new Request(address, {
  headers: token ? { Authorization: 'Bearer ' + token } : {},
});
const unexpected = () => assert.fail('Unexpected privileged operation');

test('accepts form-encoded Ko-fi notifications and stores only validated financial fields', async () => {
  const { createKofiHandler } = await handlerModule;
  const calls = [];
  const handler = createKofiHandler({
    verificationToken, getUser: unexpected, readPayments: unexpected,
    async storePayment(row) { calls.push(row); },
  });
  assert.equal((await handler(submit())).status, 200);
  assert.deepEqual(calls, [{
    message_id: 'payment-123',
    paid_at: '2026-12-01T10:00:00.000Z',
    payment_type: 'Donation',
    amount: '12.30',
    currency: 'EUR',
  }]);
  assert.equal((await handler(submit({ ...fixture, type: 'Unrecognized provider category' }))).status, 200);
  assert.equal(calls[1].payment_type, 'Other');
});

test('rejects missing secrets, bad tokens, malformed and oversized data before accessing the database', async () => {
  const { createKofiHandler } = await handlerModule;
  const deps = { getUser: unexpected, readPayments: unexpected, storePayment: unexpected };
  assert.equal((await createKofiHandler(deps)(submit())).status, 503);
  const handler = createKofiHandler({ ...deps, verificationToken });
  assert.equal((await handler(submit({ ...fixture, verification_token: 'invalid' }))).status, 403);
  assert.equal((await handler(submit(null))).status, 403);
  assert.equal((await handler(submit({ ...fixture, amount: '14.99 EUR' }))).status, 400);
  assert.equal((await handler(submit({ ...fixture, currency: 'eu' }))).status, 400);
  assert.equal((await handler(submit({ ...fixture, timestamp: '2026-01-01' }))).status, 400);
  const duplicate = new URLSearchParams([['data', '{}'], ['data', JSON.stringify(fixture)]]);
  assert.equal((await handler(new Request(url, { method: 'POST', body: duplicate }))).status, 400);
  assert.equal((await handler(new Request(url, { method: 'POST', body: '{}' }))).status, 415);
  assert.equal((await handler(submit({ ...fixture, message: 'x'.repeat(65_536) }))).status, 413);
});

test('reports failed writes so Ko-fi can retry with the same message ID', async () => {
  const { createKofiHandler } = await handlerModule;
  let failing = true;
  const handler = createKofiHandler({
    verificationToken, getUser: unexpected, readPayments: unexpected,
    async storePayment() { if (failing) throw new Error('Failure fixture'); },
  });
  assert.equal((await handler(submit())).status, 503);
  failing = false;
  assert.equal((await handler(submit())).status, 200);
});

test('only the confirmed owner account can read a report', async () => {
  const { createKofiHandler } = await handlerModule;
  let account = null;
  let reads = 0;
  const handler = createKofiHandler({
    verificationToken, getUser: async token => { assert.equal(token, 'fixture-session'); return account; },
    storePayment: unexpected,
    readPayments: async month => { reads++; return { month }; },
  });
  assert.equal((await handler(read())).status, 401);
  assert.equal((await handler(read('fixture-session'))).status, 401);
  for (const denied of [
    { ...owner, id: 'another-admin' },
    { ...owner, email_confirmed_at: null },
    { ...owner, is_anonymous: true },
    { ...owner, app_metadata: {}, user_metadata: owner.app_metadata },
    { ...owner, email: 'other@example.invalid' },
  ]) {
    account = denied;
    assert.equal((await handler(read('fixture-session'))).status, 403);
  }
  account = owner;
  assert.equal((await handler(read('fixture-session', url.replace('12', '13')))).status, 400);
  assert.equal(reads, 0);
  const response = await handler(read('fixture-session'));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await response.json(), { month: '2026-12', configured: true });
  assert.equal(reads, 1);
});
