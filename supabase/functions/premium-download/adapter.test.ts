// Real pinned SDK, synthetic loopback gateway only. Never uses hosted
// credentials or real files. The deployed entry point uses this same factory.
import assert from 'node:assert/strict';
import {createDownloadEdge} from './adapter.ts';

Deno.test('download Edge SDK isolates caller authorization and private file reads',async()=>{
 const anon='fixture-anon-key',service='fixture-service-key';
 const paid='fixture-paid-token',basic='fixture-basic-token',revoked='fixture-revoked-token';
 const accounts=new Map([[paid,'00000000-0000-4000-8000-000000000001'],
  [basic,'00000000-0000-4000-8000-000000000002'],[revoked,'00000000-0000-4000-8000-000000000003']]);
 const zip=new Uint8Array([0,1,2,127,128,255]),html=new TextEncoder().encode('<p>Fixture</p>');
 const calls:string[]=[];
 let statusError=false,storageMode='ok',badHeaders=false,paidActive=true;
 const gateway=Deno.serve({hostname:'127.0.0.1',port:0,onListen(){}},request=>{
  const path=new URL(request.url).pathname;
  const authorization=request.headers.get('authorization'),key=request.headers.get('apikey');
  const token=authorization?.startsWith('Bearer ')?authorization.slice(7):'';
  const deny=()=>{badHeaders=true;return Response.json({message:'fixture denied'},{status:403});};
  if(path==='/auth/v1/user'){
   calls.push('identity:'+token);
   if(request.method!=='GET'||key!==anon)return deny();
   const id=accounts.get(token);
   if(!id)return Response.json({message:'invalid token'},{status:401});
   return Response.json({id,aud:'authenticated',role:'authenticated',email:'fixture@example.invalid',
    email_confirmed_at:'2026-01-01T00:00:00Z',is_anonymous:false,
    app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'});
  }
  if(path==='/rest/v1/rpc/download_pass'){
   calls.push('pass:'+token);
   if(request.method!=='POST'||!accounts.has(token)||key!==anon||
    request.headers.get('content-profile')!=='toolya_premium_api')return deny();
   if(statusError)return Response.json({message:'fixture unavailable'},{status:503});
   return Response.json({active:token===paid&&paidActive});
  }
  // The actual SDK uses the authenticated object endpoint with its server
  // credential (no public URL, no signing, no caller-selected path).
  const file=path.match(/^\/storage\/v1\/object\/(?:authenticated\/)?premium-private\/(budget\.zip|budget\.html)$/)?.[1];
  if(file){
   calls.push('file:'+file);
   if(request.method!=='GET'||token!==service||key!==service)return deny();
   if(storageMode==='missing')return Response.json({message:'not found'},{status:404});
   if(storageMode==='error')return Response.json({message:'unavailable'},{status:503});
   return new Response(storageMode==='empty'?null:file.endsWith('.html')?html:zip,
    {headers:{'Content-Type':'application/octet-stream'}});
  }
  calls.push('unexpected:'+path);return deny();
 });
 try{
  const env:Record<string,string>={SUPABASE_URL:'http://127.0.0.1:'+gateway.addr.port,
   SUPABASE_ANON_KEY:anon,SUPABASE_SERVICE_ROLE_KEY:service,
   TOOLYA_RELEASED_DOWNLOADS:'budget',TOOLYA_RELEASED_PLANS:'budget'};
  const handler=createDownloadEdge(name=>env[name]);
  const send=(body:unknown,token=paid)=>handler(new Request('https://fixture.invalid/download',
   {method:'POST',headers:{origin:'https://toolya.app',authorization:'Bearer '+token,'content-type':'application/json'},
    body:JSON.stringify(body)}));
  const denied=async(res:Response,status:number)=>{
   assert.equal(res.status,status);assert.equal(await res.text(),'');
   assert.equal(res.headers.get('content-disposition'),null);assert.equal(res.headers.get('cache-control'),'private, no-store');
  };
  for(const [format,bytes] of [['zip',zip],['html',html]] as const){
   const res=await send({tool:'budget',format});assert.equal(res.status,200);
   assert.equal(res.headers.get('content-disposition'),'attachment; filename="Toolya-budget.'+format+'"');
   assert.equal(res.headers.get('cache-control'),'private, no-store');
   assert.equal(res.headers.get('content-type'),'application/octet-stream');
   assert.deepEqual(new Uint8Array(await res.arrayBuffer()),bytes);
   assert.deepEqual(calls.splice(0),['identity:'+paid,'pass:'+paid,'file:budget.'+format]);
  }
  // Concurrent independent callers cannot borrow the paid account's access.
  const [yes,no,rev]=await Promise.all([send({tool:'budget'}),send({tool:'budget'},basic),send({tool:'budget'},revoked)]);
  assert.equal(yes.status,200);assert.deepEqual(new Uint8Array(await yes.arrayBuffer()),zip);
  await denied(no,403);await denied(rev,403);
  assert.deepEqual(calls.splice(0).sort(),['identity:'+paid,'pass:'+paid,'file:budget.zip',
   'identity:'+basic,'pass:'+basic,'identity:'+revoked,'pass:'+revoked].sort());
  await denied(await send({tool:'budget'},'unknown'),401);
  assert.deepEqual(calls.splice(0),['identity:unknown']);
  paidActive=false;await denied(await send({tool:'budget'}),403);
  assert.deepEqual(calls.splice(0),['identity:'+paid,'pass:'+paid]);paidActive=true;
  statusError=true;await denied(await send({tool:'budget'}),503);
  assert.deepEqual(calls.splice(0),['identity:'+paid,'pass:'+paid]);statusError=false;
  for(const mode of ['missing','error','empty']){
   storageMode=mode;await denied(await send({tool:'budget'}),503);
   assert.deepEqual(calls.splice(0),['identity:'+paid,'pass:'+paid,'file:budget.zip']);
  }
  storageMode='ok';env.TOOLYA_RELEASED_PLANS='';
  await denied(await send({tool:'budget',format:'html'}),404);
  await denied(await send({tool:'estate',format:'html'}),404);
  await denied(await send({tool:'../budget'}),404);
  await denied(await send({tool:'budget',path:'secrets.zip'}),400);
  env.TOOLYA_RELEASED_DOWNLOADS='';
  await denied(await send({tool:'budget'}),404);
  assert.deepEqual(calls,[]);assert.equal(badHeaders,false);
  console.log('PREMIUM_DOWNLOAD_SDK_LOOPBACK_PASS');
 }finally{await gateway.shutdown();}
});
