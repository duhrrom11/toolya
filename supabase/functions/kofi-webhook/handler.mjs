import { timingSafeEqual } from 'node:crypto';

const origin = 'https://toolya.app';
const ownerId = '53d185ba-d248-4e8e-899e-836e4090e87f';
const maxBodyBytes = 64 * 1024;
const types = new Set(['Donation', 'Subscription', 'Shop Order', 'Commission']);
const monthPattern = /^(?:19|20)[0-9]{2}-(?:0[1-9]|1[0-2])$/;
const cors = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers': 'authorization, apikey',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  Vary: 'Origin',
};

function reply(status, body, headers = cors) {
  return Response.json(body, { status, headers: { ...headers, 'Cache-Control': 'no-store' } });
}

async function parseBody(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Empty body');
  const bytes = new Uint8Array(maxBodyBytes);
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.length > maxBodyBytes) {
        void reader.cancel().catch(() => {});
        throw new RangeError('Body too large');
      }
      bytes.set(value, length);
      length += value.length;
    }
  } finally {
    reader.releaseLock();
  }
  const parameters = new URLSearchParams(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, length)));
  const values = parameters.getAll('data');
  if (values.length !== 1) throw new Error('Expected one data field');
  return JSON.parse(values[0]);
}

function paymentFields(data) {
  if (
    typeof data.message_id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(data.message_id) ||
    typeof data.timestamp !== 'string' ||
    !/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{1,9})?(?:Z|[+-][0-9]{2}:[0-9]{2})$/.test(data.timestamp) ||
    !Number.isFinite(Date.parse(data.timestamp)) ||
    typeof data.amount !== 'string' || !/^(?:0|[1-9][0-9]{0,9})(?:\.[0-9]{1,8})?$/.test(data.amount) ||
    typeof data.currency !== 'string' || !/^[A-Z]{3}$/.test(data.currency) ||
    typeof data.type !== 'string' || !data.type
  ) return null;
  return {
    message_id: data.message_id,
    paid_at: new Date(data.timestamp).toISOString(),
    payment_type: data.type === 'Tip' ? 'Donation' : types.has(data.type) ? data.type : 'Other',
    amount: data.amount,
    currency: data.currency,
  };
}

export function createKofiHandler({ verificationToken, getUser, storePayment, readPayments, processOrder }) {
  const encoder = new TextEncoder();
  const secret = encoder.encode(verificationToken || '');
  const webhookReply = (status, body) => reply(status, body, {});

  return async request => {
    try {
      if (request.method === 'POST') {
        if (!secret.length) return webhookReply(503, { error: 'Webhook not configured' });
        if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/x-www-form-urlencoded') {
          return webhookReply(415, { error: 'Expected form data' });
        }
        if (Number(request.headers.get('content-length')) > maxBodyBytes) {
          return webhookReply(413, { error: 'Payload too large' });
        }

        let data;
        try {
          data = await parseBody(request);
        } catch (error) {
          return webhookReply(error instanceof RangeError ? 413 : 400, { error: 'Invalid payload' });
        }
        const token = encoder.encode(typeof data?.verification_token === 'string' ? data.verification_token : '');
        if (token.length !== secret.length || !timingSafeEqual(secret, token)) {
          return webhookReply(403, { error: 'Invalid verification token' });
        }
        const payment = paymentFields(data);
        if (!payment) return webhookReply(400, { error: 'Invalid payment' });
        // The published sample is synthetic. Never include it in financial reports.
        if (data.type === 'Shop Order' && data.kofi_transaction_id === '00000000-1111-2222-3333-444444444444') {
          return webhookReply(200, { ok: true });
        }
        if (processOrder && data.type === 'Shop Order') await processOrder(payment, data);
        else await storePayment(payment);
        return webhookReply(200, { ok: true });
      }

      const requestOrigin = request.headers.get('origin');
      if (requestOrigin && requestOrigin !== origin) return reply(403, { error: 'Origin denied' });
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      if (request.method !== 'GET') return reply(405, { error: 'Method not allowed' });

      const bearer = request.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];
      if (!bearer) return reply(401, { error: 'Authentication required' });
      const user = await getUser(bearer);
      if (!user) return reply(401, { error: 'Invalid session' });
      if (
        user.id !== ownerId || user.is_anonymous || !user.email_confirmed_at ||
        user.email?.toLowerCase() !== 'info@toolya.app' || user.app_metadata?.toolya_stats_admin !== true
      ) return reply(403, { error: 'Administrator authorization required' });

      const month = new URL(request.url).searchParams.get('month') ?? '';
      if (!monthPattern.test(month)) return reply(400, { error: 'Invalid month' });
      const report = await readPayments(month);
      if (!report) throw new Error('Report unavailable');
      return reply(200, { ...report, configured: secret.length > 0 });
    } catch {
      return reply(503, { error: 'Ko-fi data unavailable' }, request.method === 'POST' ? {} : cors);
    }
  };
}
