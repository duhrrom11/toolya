import test from 'node:test';
import assert from 'node:assert/strict';
import { pilot } from '../shared/toolya/premium.mjs';
import { shopOptions, classifyShopOrder, accountKey } from '../supabase/functions/kofi-webhook/orders.mjs';
import { authorizedArchive } from '../supabase/functions/premium-download/access.mjs';
import {
  syntheticCatalog, syntheticCatalogJson, testReceiptKey, downloadSlugs, planSlugs,
} from './premium-test-catalog.mjs';

// Release guard. The client release names all 12 downloads and 11 plans with
// their exact size and checksum, or nothing at all. The only catalog in the repo is
// the visibly synthetic test mapping, tests use a fixed test receipt key, and
// the artifact name contract (12 ZIP downloads, 11 inline plans, estate is
// download-only) matches the server-side download access rules. They never
// read real secrets, real products or production data.

test('client release is complete and pinned', () => {
  assert.equal(pilot.enabled, true);
  assert.ok(Object.isFrozen(pilot));
  assert.deepEqual([...pilot.downloads].sort(), [...downloadSlugs].sort());
  assert.deepEqual(Object.keys(pilot.plans).sort(), [...planSlugs].sort());
  assert.deepEqual(Object.keys(pilot.zipIntegrity).sort(), [...downloadSlugs].sort());
  const hashes = [...Object.values(pilot.plans), ...Object.values(pilot.zipIntegrity).map((pin) => pin.sha256)];
  for (const hash of hashes) assert.match(hash, /^[a-f0-9]{64}$/);
  assert.equal(new Set(hashes).size, 23);
  for (const pin of Object.values(pilot.zipIntegrity)) assert.ok(Number.isSafeInteger(pin.size) && pin.size > 20000);
});

test('test receipt key is a fixed, recognizable test value', () => {
  assert.ok(testReceiptKey.length >= 32);
  assert.match(testReceiptKey, /synthetic|test|fixture/);
  assert.match(accountKey(testReceiptKey, 'buyer@example.invalid'), /^[a-f0-9]{64}$/);
});

test('synthetic catalog is visibly synthetic and maps the four durations', () => {
  for (const code of Object.keys(syntheticCatalog)) assert.match(code, /synthetic/);
  const options = shopOptions(syntheticCatalogJson);
  assert.deepEqual(options.map((item) => item.months), [1, 6, 12, 0]);
  assert.deepEqual(options.map((item) => item.price), [5, 25, 50, 100]);
  for (const item of options)
    assert.ok(Object.keys(syntheticCatalog).some((code) => item.url === 'https://ko-fi.com/s/' + code));
  // An ambiguous catalog (duplicate durations) can never authorize a pass.
  assert.throws(() => shopOptions('{"test-a-synthetic":1,"test-b-synthetic":1}'), /Invalid catalog/);
});

const prices = { 1: '5.00', 6: '25.00', 12: '50.00', 0: '100.00' };
const syntheticOrder = (code, overrides = {}) => ({
  type: 'Shop Order',
  currency: 'EUR',
  is_subscription_payment: false,
  amount: prices[syntheticCatalog[code]],
  email: 'buyer@example.invalid',
  kofi_transaction_id: 'synthetic-transaction-0001',
  shop_items: [{ direct_link_code: code, quantity: 1, variation_name: null }],
  ...overrides,
});

test('synthetic purchase simulation classifies exactly and rejects deviations', () => {
  for (const [code, months] of Object.entries(syntheticCatalog)) {
    const order = classifyShopOrder(syntheticOrder(code), testReceiptKey, syntheticCatalog);
    assert.equal(order.months, months);
    assert.match(order.mailbox, /^[a-f0-9]{64}$/);
    assert.ok(!JSON.stringify(order).includes('buyer'));
  }
  const month = 'test-month-synthetic';
  for (const bad of [
    syntheticOrder(month, { amount: '5.01' }),
    syntheticOrder(month, { amount: '25.00' }),
    syntheticOrder(month, { currency: 'USD' }),
    syntheticOrder(month, { type: 'Donation' }),
    syntheticOrder(month, { is_subscription_payment: true }),
    syntheticOrder(month, { kofi_transaction_id: '00000000-1111-2222-3333-444444444444' }),
    syntheticOrder(month, { shop_items: [{ direct_link_code: month, quantity: 2, variation_name: null }] }),
    syntheticOrder(month, {
      shop_items: [
        { direct_link_code: month, quantity: 1, variation_name: null },
        { direct_link_code: month, quantity: 1, variation_name: null },
      ],
    }),
    syntheticOrder(month, { shop_items: [{ direct_link_code: 'unknown-code', quantity: 1, variation_name: null }] }),
  ]) assert.equal(classifyShopOrder(bad, testReceiptKey, syntheticCatalog), null);
  // A duplicate-duration catalog classifies nothing, even for a listed code.
  const ambiguous = { 'test-a-synthetic': 1, 'test-b-synthetic': 1 };
  assert.equal(
    classifyShopOrder(syntheticOrder(month, {
      shop_items: [{ direct_link_code: 'test-a-synthetic', quantity: 1, variation_name: null }],
    }), testReceiptKey, ambiguous),
    null,
  );
});

test('artifact name contract: 12 ZIP downloads and 11 plans, estate download-only', async () => {
  assert.equal(downloadSlugs.length, 12);
  assert.equal(planSlugs.length, 11);
  assert.ok(!planSlugs.includes('estate'));
  for (const slug of downloadSlugs) assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  const objectNames = [
    ...downloadSlugs.map((slug) => slug + '.zip'),
    ...planSlugs.map((slug) => slug + '.html'),
  ];
  assert.equal(new Set(objectNames).size, 23);

  const user = { id: 'fixture-account', email_confirmed_at: 'confirmed' };
  const reads = [];
  const attempt = (tool, format, enabled) => authorizedArchive({
    tool, format, enabled,
    identity: () => user,
    status: () => ({ active: true }),
    read(path) { reads.push(path); return new Blob(['x']); },
  });
  // With every slug released, each contract object is delivered by its exact name.
  for (const slug of downloadSlugs) {
    assert.equal((await attempt(slug, 'zip', downloadSlugs)).status, 200);
    assert.equal(reads.at(-1), slug + '.zip');
  }
  for (const slug of planSlugs) {
    assert.equal((await attempt(slug, 'html', downloadSlugs)).status, 200);
    assert.equal(reads.at(-1), slug + '.html');
  }
  // Estate has no plan and unknown tools do not exist, even when released.
  const before = reads.length;
  assert.equal((await attempt('estate', 'html', downloadSlugs)).status, 404);
  assert.equal((await attempt('unknown-tool', 'zip', [...downloadSlugs, 'unknown-tool'])).status, 404);
  assert.equal(reads.length, before);
  // Without a server release list, nothing is deliverable.
  for (const slug of downloadSlugs)
    assert.equal((await attempt(slug, 'zip', [])).status, 404);
  assert.equal(reads.length, before);
});
