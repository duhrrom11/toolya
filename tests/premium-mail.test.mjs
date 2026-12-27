import test from 'node:test';
import assert from 'node:assert/strict';
import {createPassMailer} from '../supabase/functions/premium-claim/mail.mjs';
import {createClaimHandler} from '../supabase/functions/premium-claim/handler.mjs';
import {accountKey} from '../supabase/functions/kofi-webhook/orders.mjs';

const env={TOOLYA_PASS_FROM:'sender@example.invalid',BREVO_API_KEY:'synthetic-mail-key',TOOLYA_PASS_MAIL:'true'};
const email='buyer@example.invalid',code='123456abcdef';
const accepted=()=>Response.json({messageId:'<fixture-message@example.invalid>'},{status:201});
const failure=()=>assert.fail('provider must not be called');

test('only configured fixed Brevo endpoint, one recipient and bounded non-redirecting request',async()=>{
 let calls=0;
 const mail=createPassMailer(n=>env[n],async(url,init)=>{
  calls++;assert.equal(url,'https://api.brevo.com/v3/smtp/email');
  assert.equal(init.method,'POST');assert.equal(init.redirect,'error');
  assert.ok(init.signal instanceof AbortSignal);
  assert.deepEqual(init.headers,{'api-key':env.BREVO_API_KEY,'Content-Type':'application/json',Accept:'application/json'});
  const data=JSON.parse(init.body);
  assert.deepEqual(Object.keys(data).sort(),['sender','subject','textContent','to']);
  assert.deepEqual(data.to,[{email}]);assert.deepEqual(data.sender,{email:env.TOOLYA_PASS_FROM,name:'Toolya'});
  assert.ok(data.textContent.includes(code));assert.ok(data.textContent.includes('10 Minuten'));
  assert.ok(data.textContent.includes('10 minutes'));assert.ok(!init.body.includes(env.BREVO_API_KEY));
  return accepted();
 });
 assert.equal(mail.ready(),true);assert.equal(await mail.send(email,code),undefined);assert.equal(calls,1);
});
test('disabled, missing or whitespace-only configuration does not call provider',async()=>{
 for(const bad of [{TOOLYA_PASS_MAIL:'false'},{TOOLYA_PASS_FROM:''},{BREVO_API_KEY:undefined},{BREVO_API_KEY:'  '}]){
  const cfg={...env,...bad};const mail=createPassMailer(n=>cfg[n],failure);
  assert.equal(mail.ready(),false);await assert.rejects(mail.send(email,code),/^Error: Delivery unavailable$/);
 }
 const cfg={...env};const mail=createPassMailer(n=>cfg[n],failure);
 assert.equal(mail.ready(),true);cfg.TOOLYA_PASS_MAIL='false';
 await assert.rejects(mail.send(email,code),/^Error: Delivery unavailable$/);
});
const badResponses=[
 ()=>new Response(null,{status:204}),()=>Response.json({messageId:'valid'},{status:200}),
 ()=>new Response('{bad',{status:201}),()=>Response.json({}, {status:201}),
 ()=>Response.json({messageId:''},{status:201}),()=>Response.json({messageId:1},{status:201}),
 ()=>Response.json({messageId:'   '},{status:201}),()=>Response.json({messageId:'a\nb'},{status:201}),
 ()=>Response.json({messageId:'x'.repeat(513)},{status:201}),
 ...[301,400,401,403,429,500,503].map(status=>()=>new Response('provider private error',{status})),
 ()=>{throw Error('provider private error')},()=>{throw new DOMException('private timeout','TimeoutError')}
];
test('uncertain provider response fails closed, no retry and no provider detail',async()=>{
 for(const response of badResponses){
  let count=0;const mail=createPassMailer(n=>env[n],async()=>{count++;return response();});
  await assert.rejects(mail.send(email,code),/^Error: Delivery unavailable$/);assert.equal(count,1);
 }
});
test('actual claim handler cancels the exact issued challenge on rejected or ambiguous mail',async()=>{
 const secret='synthetic-receipt-key-123456789012345';
 const user={id:'fixture-account',email,email_confirmed_at:'confirmed'};
 for(const response of [accepted,...badResponses]){
  const calls=[];let challenge,issued,mailCode;
  const mail=createPassMailer(n=>env[n],async(_url,init)=>{
   calls.push('mail');const data=JSON.parse(init.body);assert.deepEqual(data.to,[{email}]);
   mailCode=data.textContent.match(/\b[a-f0-9]{12}\b/)[0];return response();
  });
  const handler=createClaimHandler({enabled:()=>true,connect:()=>({identity:()=>user,sessionValid:()=>true}),
   receiptKey:()=>secret,mailReady:mail.ready,salesEnabled:()=>false,catalog:()=>'',pending:()=>({data:'pending'}),
   rpc(args){calls.push(args.issue?'issue':'confirm');if(args.issue){issued=args;challenge=args.code_key;return {data:true};}
    const matched=challenge===args.code_key; if(matched)challenge=null;return {data:matched};},
   send:mail.send,cancelDelivery(args){calls.push('cancel');assert.deepEqual(args,{address_key:issued.address_key,code_key:issued.code_key});challenge=null;}
  });
  const post=body=>handler(new Request('https://fixture.invalid/claim',{method:'POST',
   headers:{origin:'https://toolya.app',authorization:'Bearer fixture-token','content-type':'application/json'},body:JSON.stringify(body)}));
  const result=await post({action:'request'});
  const success=response===accepted;assert.equal(result.status,success?202:503);
  assert.deepEqual(await result.json(),{claimed:false});
  assert.equal(issued.address_key,accountKey(secret,email));assert.ok(!JSON.stringify(issued).includes(mailCode));
  assert.deepEqual(calls,success?['issue','mail']:['issue','mail','cancel']);
  assert.equal((await post({action:'confirm',code:mailCode,consent:true})).status,success?200:409);
  assert.equal((await post({action:'confirm',code:mailCode,consent:true})).status,409);
 }
 console.log('PREMIUM_BREVO_CONTRACT_PASS');
});
test('receipt records the consent in both languages, without a code',async()=>{
 let data;
 const mail=createPassMailer(n=>env[n],async(url,init)=>{assert.equal(url,'https://api.brevo.com/v3/smtp/email');data=JSON.parse(init.body);return accepted();});
 await mail.confirmAccess(email);
 assert.deepEqual(data.to,[{email}]);assert.match(data.subject,/Freischaltung bestätigt \/ Access confirmed/);
 assert.match(data.textContent,/ausdrücklich zugestimmt/);assert.match(data.textContent,/expressly agreed/);assert.match(data.textContent,/Widerrufsrecht/);assert.match(data.textContent,/right of withdrawal/);
 assert.match(data.textContent,/seit \d{4}-\d\d-\d\d mit/);assert.doesNotMatch(data.textContent,/[0-9a-f]{12}/);
});
