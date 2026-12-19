// Actual pinned Supabase SDK; loopback synthetic gateway only. Never call Ko-fi,
// a deployed function, or use real keys, accounts, orders or payment data.
import assert from 'node:assert/strict';
import {createKofiEdge} from './adapter.ts';
import {receiptKeys} from './orders.mjs';

Deno.test('Ko-fi Edge keeps finance-only and premium paths separate, rejects ambiguous catalog and scrubbed data remains private',async()=>{
 const anon='fixture-anon-key',service='fixture-service-key',secret='synthetic-receipt-key-123456789012345';
 const verification='synthetic-verification-token';
 const sample={verification_token:verification,message_id:'synthetic-message',timestamp:'2026-01-31T12:00:00Z',
  type:'Shop Order',currency:'EUR',amount:'5.00',is_subscription_payment:false,
  kofi_transaction_id:'synthetic-order-0001',email:'buyer@example.invalid',
  from_name:'Synthetic payer',message:'Synthetic private note',shop_items:[{direct_link_code:'month',quantity:1}]};
 const calls:string[]=[];let failWrite=false,badHeaders=false;
 const writes:unknown[]=[];
 const gateway=Deno.serve({hostname:'127.0.0.1',port:0,onListen(){}},async req=>{
  const url=new URL(req.url),auth=req.headers.get('authorization'),key=req.headers.get('apikey');
  const deny=()=>{badHeaders=true;return Response.json({message:'fixture denied'},{status:403});};
  if(url.pathname==='/auth/v1/user'){
   calls.push('auth');
   if(key!==anon||auth!=='Bearer fixture-nonowner')return deny();
   return Response.json({id:'00000000-0000-4000-8000-000000000001',email:'other@example.invalid',
    email_confirmed_at:'2026-01-01T00:00:00Z',app_metadata:{},user_metadata:{toolya_stats_admin:true},
    aud:'authenticated',role:'authenticated',created_at:'2026-01-01T00:00:00Z'});
  }
  if(key!==service||auth!=='Bearer '+service||req.method!=='POST')return deny();
  if(url.pathname==='/rest/v1/toolya_kofi_payments'){
   calls.push('finance');
   if(url.searchParams.get('on_conflict')!=='message_id'||!req.headers.get('prefer')?.includes('resolution=ignore-duplicates'))return deny();
  }else if(url.pathname==='/rest/v1/rpc/toolya_record_order'){
   calls.push('premium');
  }else{calls.push('unexpected');return deny();}
  writes.push(await req.json());
  if(failWrite)return Response.json({message:'private fixture error'},{status:503});
  return new Response(null,{status:204});
 });
 try{
  const env:Record<string,string>={SUPABASE_URL:'http://127.0.0.1:'+gateway.addr.port,
   SUPABASE_ANON_KEY:anon,SUPABASE_SERVICE_ROLE_KEY:service,KOFI_VERIFICATION_TOKEN:verification,
   TOOLYA_RECEIPT_KEY:secret,TOOLYA_PASS_PRODUCTS:'{"month":1}',TOOLYA_PASSES_ENABLED:'false',TOOLYA_PASS_SALES:'false'};
  const create=()=>createKofiEdge(n=>env[n]);
  const post=(handler:ReturnType<typeof createKofiEdge>,delta:Record<string,unknown>={})=>handler(new Request(
   'https://fixture.invalid/kofi-webhook',{method:'POST',body:new URLSearchParams({data:JSON.stringify({...sample,...delta})})}));
  const row={message_id:sample.message_id,paid_at:new Date(sample.timestamp).toISOString(),
   payment_type:'Shop Order',amount:sample.amount,currency:'EUR'};
  const finance=create();assert.equal((await post(finance)).status,200);
  assert.deepEqual(calls.splice(0),['finance']);assert.deepEqual(writes.splice(0),[row]);
  env.TOOLYA_PASSES_ENABLED='true';const pilot=create();
  assert.equal((await post(pilot,{verification_token:'wrong'})).status,403);
  assert.equal((await post(pilot,{kofi_transaction_id:'00000000-1111-2222-3333-444444444444'})).status,200);
  assert.deepEqual(calls,[]);assert.deepEqual(writes,[]);
  assert.equal((await post(pilot,{type:'Tip'})).status,200);
  assert.deepEqual(calls.splice(0),['finance']);
  assert.deepEqual(writes.splice(0),[{...row,payment_type:'Donation'}]);
  assert.equal((await post(pilot)).status,200);
  assert.deepEqual(calls.splice(0),['premium']);
  const expected={payment:row,pass_order:{...receiptKeys(secret,sample.kofi_transaction_id,sample.email),months:1}};
  assert.deepEqual(writes.splice(0),[expected]);
  // Invalid provider total or ambiguous local catalog must remain a finance
  // event for review, never a pass or an implicit sale.
  assert.equal((await post(pilot,{amount:'6.00'})).status,200);
  assert.deepEqual(calls.splice(0),['premium']);assert.deepEqual(writes.splice(0),[{payment:{...row,amount:'6.00'},pass_order:null}]);
  env.TOOLYA_PASS_PRODUCTS='{"month":1,"alias":1}';
  assert.equal((await post(pilot)).status,200);
  assert.deepEqual(calls.splice(0),['premium']);assert.deepEqual(writes.splice(0),[{payment:row,pass_order:null}]);
  env.TOOLYA_PASS_PRODUCTS='{"month":1}';
  failWrite=true;const bad=await post(pilot);assert.equal(bad.status,503);
  assert.deepEqual(await bad.json(),{error:'Ko-fi data unavailable'});
  assert.deepEqual(calls.splice(0),['premium']);assert.deepEqual(writes.splice(0),[expected]);
  failWrite=false;assert.equal((await post(pilot)).status,200);
  assert.deepEqual(calls.splice(0),['premium']);assert.deepEqual(writes.splice(0),[expected]);
  // User-controlled app metadata cannot authorize access to the finance RPC.
  const report=await pilot(new Request('https://fixture.invalid/kofi-webhook?month=2026-12',
   {headers:{authorization:'Bearer fixture-nonowner',origin:'https://toolya.app'}}));
  assert.equal(report.status,403);assert.deepEqual(calls,['auth']);assert.deepEqual(writes,[]);
  assert.equal(badHeaders,false);
  console.log('PREMIUM_KOFI_SDK_LOOPBACK_PASS');
 }finally{await gateway.shutdown();}
});
