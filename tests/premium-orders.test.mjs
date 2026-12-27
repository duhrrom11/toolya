import test from 'node:test';
import assert from 'node:assert/strict';
import { createKofiHandler } from '../supabase/functions/kofi-webhook/handler.mjs';
import { classifyShopOrder, receiptKeys } from '../supabase/functions/kofi-webhook/orders.mjs';

const key = 'synthetic-only-receipt-key-1234567';
const catalog = { month:1, half:6, year:12, forever:0 };
const fixture = { type:'Shop Order', is_subscription_payment:false, currency:'EUR', amount:'5.00',
  timestamp:'2026-01-31T12:00:00Z', message_id:'test', verification_token:'fixture',
  email:'example@example.invalid', kofi_transaction_id:'synthetic-order-0001',
  shop_items:[{direct_link_code:'month',quantity:1}] };
test('product identity and exact price must match; never return contact data',()=>{
  for (const [direct_link_code,amount] of [['month','5'],['half','25'],['year','50'],['forever','100']]) {
    const order=classifyShopOrder({...fixture,amount,shop_items:[{direct_link_code,quantity:1}]},key,catalog);
    assert.deepEqual(order,{...receiptKeys(key,fixture.kofi_transaction_id,fixture.email),months:catalog[direct_link_code]});
    assert.ok(!JSON.stringify(order).includes('example'));
  }
  for(const delta of [{amount:'5.001'},{type:'Donation'},{currency:'USD'},{amount:'100'},
    {shop_items:[]},{shop_items:[...fixture.shop_items,...fixture.shop_items]},
    {shop_items:[{direct_link_code:'month',quantity:2}]},{is_subscription_payment:true},{email:null}])
    assert.equal(classifyShopOrder({...fixture,...delta},key,catalog),null);
  const proof=email=>receiptKeys(key,fixture.kofi_transaction_id,email).proof;
  assert.equal(proof(fixture.email),proof(fixture.email.toUpperCase()));
  assert.notEqual(proof(fixture.email),proof('other@example.invalid'));
});
test('optional orders path runs only after validated webhook; writes must succeed',async()=>{
  let orders=0, payments=0;
  const handler=createKofiHandler({verificationToken:'fixture',storePayment(){payments++},
    processOrder(payment,raw){orders++;assert.equal(payment.email,undefined);assert.equal(raw.amount,'5.00');if(orders===2)throw Error()}});
  const send=delta=>handler(new Request('https://example.invalid',{method:'POST',
    body:new URLSearchParams({data:JSON.stringify({...fixture,...delta})})}));
  assert.equal((await send({verification_token:'no'})).status,403);
  assert.equal((await send({type:'Donation'})).status,200);
  assert.equal((await send({})).status,200);
  assert.equal((await send({})).status,503);
  assert.equal(payments,1);assert.equal(orders,2);
});

import { authorizedArchive } from '../supabase/functions/premium-download/access.mjs';
test('archive dispatch requires a released tool, verified identity and a current pass',async()=>{
 const options={tool:'budget',enabled:['budget'],identity:()=>({id:'a',email_confirmed_at:'confirmed'}),
  status:()=>({active:true}),read:()=>assert.fail('Private file accessed')};
 for(const [delta,status] of [[{tool:'estate'},404],[{tool:'../budget'},404],[{identity:()=>null},401],
  [{identity:()=>({id:'a',is_anonymous:true})},401],[{status:()=>({active:false})},403],[{status:()=>null},403]])
  assert.equal((await authorizedArchive({...options,...delta})).status,status);
 assert.equal((await authorizedArchive({...options,read:path=>{assert.equal(path,'budget.zip');return {size:42}}})).status,200);
});

import { redeem } from '../supabase/functions/premium-claim/code.mjs';
test('only the verified mailbox receives a short-lived code, bound to the account',async()=>{
 const user={id:'first',email:fixture.email,email_confirmed_at:'confirmed'};
 let sent='',digest='',calls=0;
 const options={user,secret:key,body:{action:'request',email:'ignored@example.invalid'},
   rpc(args){calls++;assert(!JSON.stringify(args).includes('@'));
     if(args.issue)digest=args.code_key;
     return {data:args.code_key===digest&&args.address_key===receiptKeys(key,fixture.kofi_transaction_id,user.email).mailbox}},
   send(address,code){assert.equal(address,user.email);sent=code}};
 assert.equal(await redeem({...options,user:{...user,is_anonymous:true}}),401);assert.equal(calls,0);
 assert.equal(await redeem(options),202);assert.match(sent,/^[a-f0-9]{12}$/);
 const confirm={...options,body:{action:'confirm',code:sent}};
 assert.equal(await redeem({...confirm,user:{...user,id:'second'}}),409);
 assert.equal(await redeem({...confirm,user:{...user,email:'other@example.invalid'}}),409);
 assert.equal(await redeem(confirm),200);
 assert.equal(await redeem({...options,rpc:()=>({data:false}),send:()=>assert.fail()}),202);
 assert.equal(await redeem({...options,body:{transaction:fixture.kofi_transaction_id}}),400);
});
test('shop example, unrelated items and voluntary tips never unlock access',()=>{
 for(const delta of [{kofi_transaction_id:'00000000-1111-2222-3333-444444444444'},
  {shop_items:[{direct_link_code:'unrelated',quantity:1}]},{type:'Tip'}])
  assert.equal(classifyShopOrder({...fixture,...delta},key,catalog),null);
});
test('the official shop sample never enters finance, a Tip remains a donation',async()=>{
 const rows=[];
 const handler=createKofiHandler({verificationToken:'fixture',storePayment:p=>rows.push(p),
  processOrder:()=>assert.fail('test order reached payment processing')});
 const send=delta=>handler(new Request('https://example.invalid',{method:'POST',
    body:new URLSearchParams({data:JSON.stringify({...fixture,...delta})})}));
 assert.equal((await send({kofi_transaction_id:'00000000-1111-2222-3333-444444444444'})).status,200);
 assert.equal(rows.length,0);
 assert.equal((await send({type:'Tip'})).status,200);
 assert.equal(rows[0].payment_type,'Donation');
});
test('inline delivery permits only the reviewed plan extension and excludes the vault',async()=>{
 const options={tool:'budget',enabled:['budget','estate'],identity:()=>({id:'a',email_confirmed_at:'confirmed'}),
  status:()=>({active:true}),read:()=>assert.fail('Private file accessed')};
 for(const format of ['../html','js','HTML',1,null])assert.equal((await authorizedArchive({...options,format})).status,404);
 assert.equal((await authorizedArchive({...options,tool:'estate',format:'html'})).status,404);
 assert.equal((await authorizedArchive({...options,format:'html',read:path=>{assert.equal(path,'budget.html');return {size:42}}})).status,200);
});

import { shopOptions } from '../supabase/functions/kofi-webhook/orders.mjs';
test('the same catalog drives both checkout and pass credit',()=>{
 assert.deepEqual(shopOptions(''),[]);
 const products=shopOptions(JSON.stringify(catalog));
 assert.deepEqual(products.map(x=>[x.months,x.price]),[[1,5],[6,25],[12,50],[0,100]]);
 for(const {url,price,months} of products){
   const item={direct_link_code:new URL(url).pathname.split('/').pop(),quantity:1};
   assert.equal(classifyShopOrder({...fixture,amount:String(price),shop_items:[item]},key,catalog).months,months);
 }
 for(const config of [null,[],{x:1,y:1},{'not/a/code':1},{x:2},{x:'1'}])
   assert.throws(()=>shopOptions(JSON.stringify(config)));
});

test('ambiguous and malformed catalog cannot credit even a seemingly valid product',()=>{
 for(const bad of [{month:1,duplicate:1},{month:1,'invalid/code':6},{month:1,other:99},
   {month:1,other:'6'},null,[],{month:'1'}]){
   assert.throws(()=>shopOptions(JSON.stringify(bad)));
   assert.equal(classifyShopOrder(fixture,key,bad),null);
 }
 assert.equal(classifyShopOrder(fixture,key,{month:1}).months,1);
});
