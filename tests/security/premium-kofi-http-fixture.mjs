// Real loopback HTTP webhook -> PostgREST -> production SQL, real GoTrue
// identities. Provider and mail are synthesized; no external network calls.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import {randomBytes,randomUUID} from 'node:crypto';
import {createKofiHandler} from '../../supabase/functions/kofi-webhook/handler.mjs';
import {classifyShopOrder,accountKey} from '../../supabase/functions/kofi-webhook/orders.mjs';
import {createClaimHandler} from '../../supabase/functions/premium-claim/handler.mjs';

export async function exerciseKofiHttp({account,login,authUrl,restUrl,admin,premiumRpc,checkDownload,logout,sql,refresh,deleteAccount,rejectLogin}){
 for(const url of [authUrl,restUrl])assert.equal(url.hostname,'127.0.0.1');
 const secret=randomBytes(32).toString('hex'), verificationToken=randomBytes(32).toString('hex');
 const catalog={one:1,half:6,year:12,forever:0};
 const rpc=async(name,args={},token=admin,expected=[200,204])=>{
  const res=await fetch(new URL('/rpc/'+name,restUrl),{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Profile':'toolya_kofi_fixture','Content-Type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(10000),redirect:'error'});
  assert.ok(expected.includes(res.status),name+' HTTP '+res.status);
  if(!res.ok)return null;
  const raw=await res.text();return raw?JSON.parse(raw):null;
 };
 const handler=createKofiHandler({verificationToken,
  processOrder:(payment,raw)=>rpc('toolya_record_order',{payment,pass_order:classifyShopOrder(raw,secret,catalog)}),
  storePayment:payment=>rpc('toolya_record_order',{payment,pass_order:null})});
 const captured=[];let failedCode,failMail=false;
 const claimHandler=createClaimHandler({
  enabled:()=>true,receiptKey:()=>secret,mailReady:()=>true,salesEnabled:()=>false,catalog:()=>JSON.stringify(catalog),
  connect:token=>({
   async identity(){
    const res=await fetch(new URL('/user',authUrl),{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(10000),redirect:'error'});
    return res.ok?res.json():null;
   },
   sessionValid:()=>premiumRpc({access_token:token},'session_valid'),
  }),
  pending:async args=>({data:await rpc('toolya_pending_pass',args)}),
  rpc:async args=>({data:await rpc('toolya_pass_code',args)}),
  send(email,code){if(failMail){failedCode=code;throw Error('fixture delivery failure');}captured.push({email,code});},
  cancelDelivery:async args=>{await rpc('toolya_pass_delivery_failed',args);},
 });
 const server=createServer(async(req,res)=>{
  try{
   const request=new Request('http://127.0.0.1:'+server.address().port+(req.url==='/claim'?'/claim':'/webhook'),{method:req.method,headers:req.headers,body:Readable.toWeb(req),duplex:'half'});
   const reply=await (req.url==='/claim'?claimHandler:handler)(request);res.writeHead(reply.status,Object.fromEntries(reply.headers));res.end(Buffer.from(await reply.arrayBuffer()));
  }catch{res.writeHead(500);res.end();}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 try{
  const url='http://127.0.0.1:'+server.address().port+'/webhook';
  const submit=async(payment,status=200)=>{
   const res=await fetch(url,{method:'POST',body:new URLSearchParams({data:JSON.stringify(payment)}),signal:AbortSignal.timeout(10000),redirect:'error'});
   assert.equal(res.status,status,'webhook status');
  };
  const makePayment=(email,code='one',amount='5.00')=>({verification_token:verificationToken,
   message_id:randomUUID(),kofi_transaction_id:randomUUID(),type:'Shop Order',
   timestamp:new Date(Date.now()-10000).toISOString(),currency:'EUR',amount,email,
   is_subscription_payment:false,shop_items:[{direct_link_code:code,quantity:1,variation_name:null}]});
  const owner=await account(),buyer=await login(owner),other=await login(await account());
  const pending=email=>rpc('toolya_pending_pass',{address_key:accountKey(secret,email)});
  const pass=session=>premiumRpc(session,'download_pass');
  const review=()=>rpc('toolya_pass_review');
  const pay=makePayment(owner.email);
  await submit({...pay,verification_token:'invalid'},403);
  assert.equal(await pending(owner.email),'none');
  await submit({...pay,kofi_transaction_id:'00000000-1111-2222-3333-444444444444'});
  assert.equal(await pending(owner.email),'none');
  assert.ok(!(await review()).some(x=>x.reference===pay.message_id));
  const otherPrice=makePayment(owner.email,'one','5.01');
  await submit(otherPrice);
  assert.equal(await pending(owner.email),'none');
  assert.equal((await review()).find(x=>x.reference===otherPrice.message_id)?.state,'unmatched');
  // Simultaneous provider retries with both identical and replacement message IDs.
  const retryId=randomUUID();
  await Promise.all([submit(pay),submit(pay),submit({...pay,message_id:retryId})]);
  const stored=(await review()).filter(x=>[pay.message_id,retryId].includes(x.reference));
  assert.equal(stored.length,1);const paidRef=stored[0].reference;
  assert.equal(await pending(owner.email),'pending');
  assert.equal((await pass(buyer)).active,false);
  assert.equal((await pass(other)).active,false);
  // Real invoker ACL must reject browser attempts at service-only operations.
  for(const [operation,args] of [
   ['toolya_record_order',{payment:{},pass_order:null}],
   ['toolya_pending_pass',{address_key:accountKey(secret,owner.email)}],
   ['toolya_pass_code',{buyer:owner.id,address_key:accountKey(secret,owner.email),code_key:'0'.repeat(64),issue:true}],
   ['toolya_adjust_pass',{p_message:pay.message_id,p_action:'reverse',p_ref:'forbidden'}],
   ['toolya_pass_review',{}]
  ])await rpc(operation,args,buyer.access_token,[401,403,404]);
  const claimResponse=(session,body)=>fetch(url.replace('/webhook','/claim'),{
   method:'POST',headers:{origin:'https://toolya.app',Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
   body:JSON.stringify(body),signal:AbortSignal.timeout(10000),redirect:'error',
  });
  const claim=async(session,body,simulateFailure=false)=>{
   failMail=simulateFailure;
   try{return (await claimResponse(session,body)).status;}
   finally{failMail=false;}
  };
  const statusResponse=await claimResponse(buyer,{action:'status'});
  assert.equal(statusResponse.status,200);assert.deepEqual(await statusResponse.json(),{state:'pending',products:[]});
  assert.equal(await claim(other,{action:'request',email:owner.email}),400);
  assert.equal(await claim(other,{action:'request'}),202);
  assert.equal(captured.length,0);
  assert.equal(await claim(buyer,{action:'request',email:'ignored@example.invalid'}),400);
  assert.equal(captured.length,0);
  assert.equal(await claim(buyer,{action:'request'}),202);
  assert.equal(captured.length,1);assert.equal(captured[0].email,owner.email);
  assert.equal(await claim(buyer,{action:'request'}),202);
  assert.equal(captured.length,1);
  const code=captured[0].code;
  assert.equal(await claim(other,{action:'confirm',code,consent:true}),409);
  assert.equal(await claim(buyer,{action:'confirm',code,consent:true}),200);
  assert.equal(await claim(buyer,{action:'confirm',code,consent:true}),409);
  assert.equal(await pending(owner.email),'none');
  assert.equal((await pass(buyer)).active,true);
  assert.equal((await pass(other)).active,false);
  await checkDownload(buyer,true);await checkDownload(other,false);
  const adjust=(action,ref)=>rpc('toolya_adjust_pass',{p_message:paidRef,p_action:action,p_ref:ref});
  assert.equal(await adjust('partial_review','fixture-partial'),true);
  assert.equal((await pass(buyer)).active,true);
  assert.equal(await adjust('reverse','fixture-full'),true);
  await checkDownload(buyer,false);
  await submit(pay);await submit({...pay,message_id:randomUUID()});
  assert.equal(await pending(owner.email),'none');
  assert.equal((await pass(buyer)).active,false);
  assert.equal(await adjust('restore','fixture-restore'),true);
  assert.equal((await pass(buyer)).active,true);
  assert.equal((await pass(other)).active,false);
  // A second independent purchase extends the existing pass, never the other account.
  const before=Date.parse((await pass(buyer)).until);
  const renewal=makePayment(owner.email,'half','25.00');
  await submit(renewal);
  assert.equal(await claim(buyer,{action:'request'}),202);
  assert.equal(await claim(buyer,{action:'confirm',code:captured.at(-1).code,consent:true}),200);
  const after=Date.parse((await pass(buyer)).until);assert.ok(after>before);
  // A failed simulated mail delivery invalidates the real stored challenge.
  const failedOwner=await account(),failedUser=await login(failedOwner);
  await submit(makePayment(failedOwner.email,'year','50.00'));
  assert.equal(await claim(failedUser,{action:'request'},true),503);
  assert.equal(await pending(failedOwner.email),'delivery_failed');
  assert.equal(await claim(failedUser,{action:'confirm',code:failedCode,consent:true}),409);
  assert.equal((await pass(failedUser)).active,false);
  await logout(buyer,'local');assert.equal(await claim(buyer,{action:'request'}),401);
  await checkDownload(buyer,false);
  // Permanently delete a currently paid GoTrue user, not just a revoked session.
  const active=await login(owner),second=await login(owner);
  assert.equal((await pass(active)).active,true);
  await checkDownload(active,true);
  assert.equal(await premiumRpc(second,'session_valid'),true);
  // One claimed/reversed order is needed to exercise the restore denial.
  assert.equal(await adjust('reverse','fixture-delete-reverse'),true);
  assert.equal((await pass(active)).active,true); // renewal remains active
  assert.equal(sql("select count(*) from public.toolya_claim_limits where account=:'owner';",{owner:owner.id}),'1');
  const beforeDeletion=sql(`select jsonb_agg(jsonb_build_array(p.message_id,p.paid_at,p.amount,p.currency,o.purchase,o.claimed_at,o.reversed_at,o.reversal_ref) order by p.message_id)
   from public.toolya_pass_orders o join public.toolya_kofi_payments p using(message_id)
   where o.account=:'owner';`,{owner:owner.id});
  const auditBefore=sql("select count(*) from public.toolya_pass_adjustments where message_id=:'ref';",{ref:paidRef});
  await deleteAccount(owner);
  assert.equal(sql("select count(*) from auth.users where id=:'owner';",{owner:owner.id}),'0');
  assert.equal(sql("select count(*) from auth.sessions where user_id=:'owner';",{owner:owner.id}),'0');
  assert.equal(sql("select count(*) from public.toolya_claim_limits where account=:'owner';",{owner:owner.id}),'0');
  assert.equal(sql("select count(*) from public.toolya_pass_orders where account=:'owner';",{owner:owner.id}),'0');
  assert.equal(sql(`select jsonb_agg(jsonb_build_array(p.message_id,p.paid_at,p.amount,p.currency,o.purchase,o.claimed_at,o.reversed_at,o.reversal_ref) order by p.message_id)
   from public.toolya_pass_orders o join public.toolya_kofi_payments p using(message_id)
   where o.message_id in (:'ref',:'renewal') and o.account is null and o.mailbox is null and o.challenge is null;`,
   {ref:paidRef,renewal:renewal.message_id}),beforeDeletion);
  assert.equal(sql("select count(*) from public.toolya_pass_adjustments where message_id=:'ref';",{ref:paidRef}),auditBefore);
  for(const session of [active,second]){
   assert.equal(await premiumRpc(session,'session_valid'),false);
   assert.equal((await pass(session)).active,false);
   await checkDownload(session,false);
   assert.equal(await claim(session,{action:'request'}),401);
   assert.equal(await claim(session,{action:'confirm',code,consent:true}),401);
   await refresh(session,[400,401,403]);
  }
  await rejectLogin(owner);
  const replacement=await account(owner.email),replacementLogin=await login(replacement);
  assert.notEqual(replacement.id,owner.id);
  assert.equal(await premiumRpc(replacementLogin,'session_valid'),true);
  await checkDownload(replacementLogin,false);
  assert.equal(await claim(replacementLogin,{action:'confirm',code,consent:true}),409);
  assert.equal(await pending(owner.email),'none');
  await submit(pay);await submit({...pay,message_id:randomUUID()});
  await submit(renewal);await submit({...renewal,message_id:randomUUID()});
  assert.equal(await pending(owner.email),'none');
  assert.equal((await pass(replacementLogin)).active,false);
  assert.equal(await adjust('restore','fixture-delete-restore'),false);
  assert.equal(await rpc('toolya_adjust_pass',{p_message:renewal.message_id,p_action:'reverse',p_ref:'fixture-deleted-renewal-refund'}),true);
  assert.equal(await rpc('toolya_adjust_pass',{p_message:renewal.message_id,p_action:'restore',p_ref:'fixture-deleted-renewal-restore'}),false);
  await checkDownload(replacementLogin,false);
  console.log('PREMIUM_REAL_ACCOUNT_HARD_DELETE_PASS');
  console.log('PREMIUM_KOFI_REAL_HTTP_RPC_PASS');
  console.log('PREMIUM_CLAIM_REAL_HTTP_SESSION_RPC_PASS');
 }finally{await new Promise(resolve=>server.close(resolve));}
}
