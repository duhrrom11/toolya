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
