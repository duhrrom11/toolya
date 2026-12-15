import { shopOptions, accountKey } from '../supabase/functions/kofi-webhook/orders.mjs';
// Synthetic, offline by construction. Optional private catalog and reviewed plan fixture.
const catalog = JSON.parse(
  process.env.TOOLYA_TEST_CATALOG || '{"one":1,"half":6,"year":12,"forever":0}',
);
assert.deepEqual(
  shopOptions(JSON.stringify(catalog)).map((item) => item.months),
  [1, 6, 12, 0],
);
import { createRequire } from 'node:module';
const { PGlite } = createRequire(import.meta.url)('@electric-sql/pglite');
import { readFileSync as read } from 'node:fs';
import assert from 'node:assert/strict';
import { createKofiHandler } from '../supabase/functions/kofi-webhook/handler.mjs';
import { classifyShopOrder } from '../supabase/functions/kofi-webhook/orders.mjs';
import { redeem } from '../supabase/functions/premium-claim/code.mjs';
import { authorizedArchive } from '../supabase/functions/premium-download/access.mjs';
for (const [codeId, months] of Object.entries(catalog)) {
  const db = new PGlite(),
    secret = 'fixture-no-real-provider-credential-0000000000';
  try {
    await db.exec(
      "create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key,email_confirmed_at timestamptz,is_anonymous boolean,deleted_at timestamptz);create function auth.uid() returns uuid language sql as $$select current_setting('request.jwt.claim.sub')::uuid$$;set timezone='UTC';",
    );
    for (let f of [
      'supabase/migrations/20261204134914_kofi_payments.sql',
      'supabase/migrations/20261215170000_premium.sql',
    ])
      await db.exec(read(f, 'utf8'));
    await db.exec(read('tests/premium-orders.sql', 'utf8'));
    const user = {
      id: '00000000-0000-0000-0000-000000000005',
      email: 'demo@example.invalid',
      email_confirmed_at: 'confirmed',
    };
    await db.exec(
      "insert into auth.users values ('" +
        user.id +
        "',now(),false,null);set request.jwt.claim.sub='" +
        user.id +
        "'",
    );
    const scalar = async (s, params = []) =>
      (await db.query('select ' + s + ' as result', params)).rows[0].result;
    const shop = createKofiHandler({
      verificationToken: 'fixture',
      processOrder: async (p, raw) =>
        scalar('public.toolya_record_order($1,$2)', [p, classifyShopOrder(raw, secret, catalog)]),
      storePayment() {
        throw Error();
      },
    });
    const payment = {
      message_id: 'abc',
      type: 'Shop Order',
      timestamp: new Date(Date.now() - 10000).toISOString(),
      amount: { 1: 5, 6: 25, 12: 50, 0: 100 }[months] + '.00',
      currency: 'EUR',
      email: user.email,
      shop_items: [{ direct_link_code: codeId, quantity: 1, variation_name: null }],
      is_subscription_payment: false,
      kofi_transaction_id: 'synthetic-payment-2026',
      verification_token: 'fixture',
    };
    const listing = shopOptions(JSON.stringify(catalog)).find((x) => x.url.endsWith('/' + codeId));
    assert.equal(listing.price, Number(payment.amount));
    assert.equal(listing.months, months);
    for (const value of ['5', '25', '50', '100', '5.01', '0'])
      if (+value !== listing.price)
        assert.equal(classifyShopOrder({ ...payment, amount: value }, secret, catalog), null);
    const pending = () =>
      scalar('public.toolya_pending_pass($1)', [accountKey(secret, user.email)]);
    assert.equal(await pending(), 'none');
    for (let i = 0; i < 2; i++)
      assert.equal(
        (
          await shop(
            new Request('https://example.invalid', {
              method: 'POST',
              body: new URLSearchParams({ data: JSON.stringify(payment) }),
            }),
          )
        ).status,
        200,
      );
    assert.equal(await scalar('(select count(*)::int from public.toolya_kofi_payments)'), 1);
    assert.equal(await pending(), 'pending');
    const status = () => scalar('public.toolya_my_pass()');
    let code,
      mail = 0;
    const opts = {
      user,
      secret,
      rpc: async (a) => ({
        data: await scalar('public.toolya_pass_code($1,$2,$3,$4)', [
          a.buyer,
          a.address_key,
          a.code_key,
          a.issue,
        ]),
      }),
      send(address, value) {
        assert.equal(address, user.email);
        mail++;
        code = value;
      },
    };
    for (let i = 0; i < 2; i++)
      assert.equal(await redeem({ ...opts, body: { action: 'request' } }), 202);
    assert.equal(mail, 1);
    assert.equal(await pending(), 'sent');
    const archive = () =>
      authorizedArchive({
        tool: 'budget',
        format: 'html',
        enabled: ['budget'],
        identity: () => user,
        status,
        read: (path) =>
          new Blob([
            process.env.TOOLYA_TEST_PLANS
              ? read(process.env.TOOLYA_TEST_PLANS + '/Toolya-' + path)
              : 'fixture',
          ]),
      });
    assert.equal((await archive()).status, 403);
    const confirm = () => redeem({ ...opts, body: { action: 'confirm', code } });
    assert.equal(await confirm(), 200);
    assert.equal(await confirm(), 409);
    assert.equal((await archive()).status, 200);
    assert.equal(await pending(), 'none');
    const pass = await status();
    assert.equal(pass.lifetime, months === 0);
    if (months) {
      const end = new Date(payment.timestamp);
      const day = end.getUTCDate();
      end.setUTCDate(1);
      end.setUTCMonth(end.getUTCMonth() + months);
      end.setUTCDate(
        Math.min(
          day,
          new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate(),
        ),
      );
      assert.equal(Date.parse(pass.until), +end);
    } else assert.equal(pass.until, null);
    assert(await scalar("public.toolya_reverse_order('abc','refund-test')"));
    assert.equal((await archive()).status, 403);
    assert.equal(await confirm(), 409);
    console.log(
      months || 'lifetime',
      'PASS isolated integrated purchase, retry, mailbox, confirmation, protected download, refund, denial',
    );
  } finally {
    await db.close();
  }
}
