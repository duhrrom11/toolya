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
  const confirm=await send({action:'confirm',code:'aabbccddeeff'});
  assert.equal(confirm.status,200);assert.deepEqual(await confirm.json(),{claimed:true});
  assert.deepEqual(calls.splice(0),['identity','session','code']);
  assert.equal((await send({action:'request'})).status,503);
  assert.deepEqual(calls.splice(0),['identity','session']);
  valid=false;
  assert.equal((await send({action:'confirm',code:'aabbccddeeff'})).status,401);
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
