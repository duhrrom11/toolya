// Real pinned Supabase SDK through a loopback-only fake gateway. No provider
// calls, no deployment, no production key, no hosted Auth or data.
import assert from 'node:assert/strict';
import {createClaimEdge} from './adapter.ts';

Deno.test('claim Edge SDK keeps user JWT and service RPC credentials separate',async()=>{
 const anon='fixture-anon-key',service='fixture-service-key',token='fixture-user-token';
 const calls:string[]=[];
 let valid=true,failSession=false,wrongHeader=false,mailbox='';
 const gateway=Deno.serve({hostname:'127.0.0.1',port:0,onListen(){}},async request=>{
  const path=new URL(request.url).pathname;
  const auth=request.headers.get('authorization'),key=request.headers.get('apikey');
  if(path==='/auth/v1/user'){
   calls.push('identity');
   if(auth!=='Bearer '+token||key!==anon){wrongHeader=true;return Response.json({message:'denied'},{status:401});}
   return Response.json({id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',
     email:'fixture@example.invalid',email_confirmed_at:'2026-01-01T00:00:00Z',is_anonymous:false,
     app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'});
  }
  if(path==='/rest/v1/rpc/session_valid'){
   calls.push('session');
   if(auth!=='Bearer '+token||key!==anon||request.headers.get('content-profile')!=='toolya_premium_api'){
    wrongHeader=true;return Response.json({message:'denied'},{status:403});
   }
   if(failSession)return Response.json({message:'fixture unavailable'},{status:503});
   return Response.json(valid);
  }
  if(path==='/rest/v1/rpc/toolya_pending_pass'||path==='/rest/v1/rpc/toolya_pass_code'){
   const pending=path.endsWith('toolya_pending_pass');calls.push(pending?'pending':'code');
   if(auth!=='Bearer '+service||key!==service){
    wrongHeader=true;return Response.json({message:'denied'},{status:403});
   }
   const data=await request.json();mailbox=data.address_key;
   if(pending&&!Object.hasOwn(data,'buyer'))return Response.json('none');
   if(!pending&&data.buyer==='00000000-0000-4000-8000-000000000001'&&data.issue===false&&/^[a-f0-9]{64}$/.test(data.code_key))
    return Response.json(true);
   wrongHeader=true;return Response.json({message:'denied'},{status:403});
  }
  calls.push('unexpected');return Response.json({message:'fixture unknown path'},{status:404});
 });
 try{
  const env:Record<string,string>={
   SUPABASE_URL:'http://127.0.0.1:'+gateway.addr.port,
   SUPABASE_ANON_KEY:anon,SUPABASE_SERVICE_ROLE_KEY:service,
   TOOLYA_RECEIPT_KEY:'isolated-sdk-test-secret-0000000000000000',
   TOOLYA_PASSES_ENABLED:'true',TOOLYA_PASS_MAIL:'false',TOOLYA_PASS_SALES:'false',
  };
  const handler=createClaimEdge(name=>env[name]);
  const send=(body:unknown,credential=token)=>handler(new Request('https://fixture.invalid/claim',
   {method:'POST',headers:{origin:'https://toolya.app',authorization:'Bearer '+credential,'content-type':'application/json'},body:JSON.stringify(body)}));
  const status=await send({action:'status'});assert.equal(status.status,200);
  assert.deepEqual(await status.json(),{state:'none',products:[]});
  assert.deepEqual(calls.splice(0),['identity','session','pending']);assert.match(mailbox,/^[a-f0-9]{64}$/);
  const confirm=await send({action:'confirm',code:'aabbccddeeff',consent:true});
  assert.equal(confirm.status,200);assert.deepEqual(await confirm.json(),{claimed:true});
  assert.deepEqual(calls.splice(0),['identity','session','code']);
  assert.equal((await send({action:'request'})).status,503);
  assert.deepEqual(calls.splice(0),['identity','session']);
  valid=false;
  assert.equal((await send({action:'confirm',code:'aabbccddeeff',consent:true})).status,401);
  assert.deepEqual(calls.splice(0),['identity','session']);
  valid=true;failSession=true;
  assert.equal((await send({action:'status'})).status,503);
  assert.deepEqual(calls.splice(0),['identity','session']);
  failSession=false;
  assert.equal((await send({action:'request',email:'other@example.invalid'})).status,400);
  assert.deepEqual(calls.splice(0),[]);assert.equal(wrongHeader,false);
  env.TOOLYA_PASSES_ENABLED='false';
  assert.equal((await send({action:'status'})).status,503);
  assert.deepEqual(calls,[]);
  console.log('PREMIUM_CLAIM_SDK_LOOPBACK_PASS');
 }finally{await gateway.shutdown();}
});

Deno.test('actual claim adapter cancels the exact challenge when Brevo acceptance is unconfirmed',async()=>{
 const anon='fixture-anon-key',service='fixture-service-key',token='fixture-user-token';
 const user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',
  email:'fixture@example.invalid',email_confirmed_at:'2026-01-01T00:00:00Z',is_anonymous:false,
  app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
 const calls:string[]=[];let issued:Record<string,unknown>|null=null,validChallenge=false,code='';
 const gateway=Deno.serve({hostname:'127.0.0.1',port:0,onListen(){}},async req=>{
  const path=new URL(req.url).pathname,key=req.headers.get('apikey'),auth=req.headers.get('authorization');
  if(path==='/auth/v1/user'){
   assert.equal(key,anon);assert.equal(auth,'Bearer '+token);calls.push('identity');return Response.json(user);
  }
  if(path==='/rest/v1/rpc/session_valid'){
   assert.equal(key,anon);assert.equal(auth,'Bearer '+token);
   assert.equal(req.headers.get('content-profile'),'toolya_premium_api');
   calls.push('session');return Response.json(true);
  }
  assert.equal(key,service);assert.equal(auth,'Bearer '+service);
  const body=await req.json();
  if(path==='/rest/v1/rpc/toolya_pass_code'){
   if(body.issue){assert.equal(body.buyer,user.id);issued=body;validChallenge=true;calls.push('issue');return Response.json(true);}
   calls.push('confirm');return Response.json(validChallenge&&body.code_key===issued?.code_key);
  }
  if(path==='/rest/v1/rpc/toolya_pass_delivery_failed'){
   assert.deepEqual(body,{address_key:issued?.address_key,code_key:issued?.code_key});
   validChallenge=false;calls.push('cancel');return new Response(null,{status:204});
  }
  calls.push('unexpected');return Response.json({message:'unexpected'},{status:404});
 });
 try{
  const env:Record<string,string>={SUPABASE_URL:'http://127.0.0.1:'+gateway.addr.port,
   SUPABASE_ANON_KEY:anon,SUPABASE_SERVICE_ROLE_KEY:service,
   TOOLYA_RECEIPT_KEY:'isolated-sdk-test-secret-0000000000000000',
   TOOLYA_PASSES_ENABLED:'true',TOOLYA_PASS_MAIL:'true',TOOLYA_PASS_SALES:'false',
   TOOLYA_PASS_FROM:'sender@example.invalid',BREVO_API_KEY:'synthetic-mail-key'};
  const handler=createClaimEdge(name=>env[name],async(input,init)=>{
   assert.equal(input,'https://api.brevo.com/v3/smtp/email');
   assert.equal(init?.redirect,'error');
   const body=JSON.parse(String(init?.body));assert.deepEqual(body.to,[{email:user.email}]);
   code=body.textContent.match(/\b[a-f0-9]{12}\b/)[0];calls.push('mail');
   // A success code without the promised message ID is not acceptance.
   return Response.json({}, {status:201});
  });
  const post=(body:unknown)=>handler(new Request('https://fixture.invalid/claim',
   {method:'POST',headers:{origin:'https://toolya.app',authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body)}));
  const result=await post({action:'request'});assert.equal(result.status,503);
  assert.deepEqual(await result.json(),{claimed:false});
  assert.deepEqual(calls.splice(0),['identity','session','issue','mail','cancel']);
  assert.equal(validChallenge,false);
  assert.equal((await post({action:'confirm',code,consent:true})).status,409);
  assert.deepEqual(calls,['identity','session','confirm']);
  console.log('PREMIUM_BREVO_SDK_CANCEL_PASS');
 }finally{await gateway.shutdown();}
});
