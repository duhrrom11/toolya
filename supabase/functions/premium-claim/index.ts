import { createClient } from 'npm:@supabase/supabase-js@2.57.0';
import { receiptKeys } from '../kofi-webhook/orders.mjs';

const origin = 'https://toolya.app';
const headers = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } });
Deno.serve(async request => {
  const reply = (status: number) => Response.json({ claimed: status === 200 }, { status, headers });
  if (request.headers.get('origin') !== origin) return reply(403);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return reply(405);
  if (Deno.env.get('TOOLYA_PASSES_ENABLED') !== 'true') return reply(503);
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return reply(401);
  if (!/^\d{1,3}$/.test(request.headers.get('content-length') ?? '')) return reply(413);
  try {
    const { data: { user }, error } = await client.auth.getUser(token);
    if (error || !user?.email_confirmed_at || !user.email || user.is_anonymous) return reply(401);
    const body = await request.json().catch(() => null);
    const keys = receiptKeys(Deno.env.get('TOOLYA_RECEIPT_KEY'), body?.transaction, user.email);
    if (!keys) return reply(400);
    const result = await client.rpc('toolya_claim_order', {
      buyer: user.id, purchase_key: keys.purchase, proof_key: keys.proof,
    });
    if (result.error) return reply(503);
    return reply(result.data === true ? 200 : 409);
  } catch { return reply(503); }
});
