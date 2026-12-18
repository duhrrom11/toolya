import { createClient } from 'npm:@supabase/supabase-js@2.57.0';
import { accountKey, shopOptions } from '../kofi-webhook/orders.mjs';
import { redeem } from './code.mjs';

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
    // The verified token may still be unexpired after sign-out. Verify the
    // caller's own current Auth session independently, never with service_role.
    const caller=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{
      auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:'Bearer '+token}},
    });
    const session=await caller.schema('toolya_premium_api').rpc('session_valid');
    if(session.error) return reply(503);
    if(session.data!==true) return reply(401);
    const body = await request.json().catch(() => null);
    const sender=Deno.env.get('TOOLYA_PASS_FROM');
    const apiKey=Deno.env.get('BREVO_API_KEY');
    if(body?.action==='status'){
      const address_key=accountKey(Deno.env.get('TOOLYA_RECEIPT_KEY'),user.email);
      if(!address_key) return reply(400);
      const pending=await client.rpc('toolya_pending_pass',{address_key});
      if(pending.error || !['none','pending','sent','delivery_failed','review'].includes(pending.data)) return reply(503);
      const sell=pending.data==='none' && sender && apiKey &&
        Deno.env.get('TOOLYA_PASS_MAIL')==='true' && Deno.env.get('TOOLYA_PASS_SALES')==='true';
      return Response.json({state:pending.data,products:sell?shopOptions(Deno.env.get('TOOLYA_PASS_PRODUCTS')):[]},{headers});
    }
    if(body?.action==='request' && (!apiKey || !sender || Deno.env.get('TOOLYA_PASS_MAIL')!=='true')) return reply(503);
    return reply(await redeem({
      user, body, secret:Deno.env.get('TOOLYA_RECEIPT_KEY'),
      rpc:(args:Record<string,unknown>)=>client.rpc('toolya_pass_code',args),
      async cancelDelivery(args:Record<string,unknown>){
        const {error}=await client.rpc('toolya_pass_delivery_failed',args);
        if(error) throw Error('Delivery status unavailable');
      },
      async send(email:string,code:string){
        const result=await fetch('https://api.brevo.com/v3/smtp/email',{
          method:'POST',signal:AbortSignal.timeout(8000),
          headers:{'api-key':apiKey!,'Content-Type':'application/json'},
          body:JSON.stringify({sender:{email:sender,name:'Toolya'},to:[{email}],
            subject:'Toolya Premium · Einmalcode / One-time code',
            textContent:'Dein Code für Toolya Premium gilt 10 Minuten. Gib ihn nur auf toolya.app ein. Niemals weitergeben.\n\n'+code+
              '\n\nThis code expires in 10 minutes. Enter it only on toolya.app. Never share it. If you did not request it, ignore this email.'})
        });
        if(!result.ok) throw Error('Delivery unavailable');
      }
    }));
  } catch { return reply(503); }
});
