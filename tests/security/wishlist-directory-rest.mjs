// Actual HTTP calls against disposable PostgREST only. No Supabase credentials or external endpoints.
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
const base=new URL(process.env.TOOLYA_FIXTURE_REST_URL||'');
assert.equal(base.protocol,'http:');
assert.equal(base.hostname,'127.0.0.1');
assert.ok(base.port);
assert.equal(base.pathname,'/');
const secret=process.env.TOOLYA_FIXTURE_JWT_SECRET;
assert.ok(secret?.length>=32);
const A='a1111111-1111-4111-8111-111111111111', B='a2222222-2222-4222-8222-222222222222';
const p=n=>'b1000000-0000-4000-8000-00000000000'+n;
const l=n=>'b2000000-0000-4000-8000-00000000000'+n;
const imported='b3000000-0000-4000-8000-000000000001';
const jwt=(claims,signing=secret)=>{
 const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const msg=enc({alg:'HS256',typ:'JWT'})+'.'+enc({exp:Math.floor(Date.now()/1000)+300,...claims});
 return msg+'.'+createHmac('sha256',signing).update(msg).digest('base64url');
};
const tokenA=jwt({role:'authenticated',sub:A,is_anonymous:false});
const tokenB=jwt({role:'authenticated',sub:B,is_anonymous:false});
const tokenGuest=jwt({role:'authenticated',sub:B,is_anonymous:true});
const tokenService=jwt({role:'service_role'});
let assertions=0;
async function request(path,{token,method='GET',body,status=200,headers={}}={}){
 const u=new URL(path,base);
 assert.equal(u.origin,base.origin);
 const res=await fetch(u,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)});
 const raw=await res.text();
 let value;try{value=JSON.parse(raw)}catch{value=raw}
 const accepted=Array.isArray(status)?status:[status];
 assert.ok(accepted.includes(res.status),method+' '+u.pathname+' unexpected status '+res.status+' '+JSON.stringify(value).slice(0,350));
 assertions++;
 return value;
}
const denied=[400,401,403,404,406];
const rpc=(name,body,token,status=200)=>request('/rpc/'+name,{method:'POST',body,token,status});
const get=(path,token,status=200)=>request(path,{token,status});
const dir='/wishlist_directory?select=user_id,display_name,city,country,bio,logo_url,lists,imported,source_url&order=updated_at.desc&limit=80';
for(const token of [undefined,tokenA,tokenB,tokenGuest,tokenService]){
 const rows=await get(dir,token);
 const pub=rows.find(x=>x.user_id===p(1));
 assert.ok(pub,'Public fixture missing');
 assert.equal(pub.source_url,'https://example.invalid/provenance');
 assert.deepEqual(pub.lists.map(x=>x.id),[l(1)]);
 assert.ok(rows.some(x=>x.user_id===imported));
 assert.ok(!rows.some(x=>[p(2),p(3)].includes(x.user_id)));
 // The existing fixture grants public search/profile/list RPCs to anon/authenticated,
 // not service_role. Do not expand privileges just to make this test pass.
 if(token===tokenService){
  await rpc('search_wishlist_directory',{search_term:'Public Fixture'},token,[403,404]);
  continue;
 }
 const found=await rpc('search_wishlist_directory',{search_term:'Public Fixture',country_filter:'',occasion_filter:'',interest_filter:'',page_offset:0},token);
 assert.ok(found.some(x=>x.user_id===p(1)));
 for(const name of ['Link Fixture','Private Fixture']){
  const hidden=await rpc('search_wishlist_directory',{search_term:name},token);
  assert.ok(!hidden.some(x=>[p(2),p(3)].includes(x.user_id)));
 }
 const profile=await rpc('get_wishlist_public_profile',{profile_id:p(1)},token);
 assert.ok(profile&&!('owner_id' in profile));
 assert.equal((await rpc('get_wishlist_public_profile',{profile_id:p(2)},token)).display_name,'Link Fixture');
 assert.equal(await rpc('get_wishlist_public_profile',{profile_id:p(3)},token),null);
 assert.equal((await rpc('get_wishlist_public_list',{list_id:l(2)},token)).list.name,'Link fixture list');
 assert.equal((await rpc('get_wishlist_public_list',{list_id:l(3)},token)).list,null);
 assert.equal(await rpc('get_wishlist_public_list',{list_id:l(5)},token),null);
}
await get('/wishlist_directory_profiles?select=id',undefined,[401,403]);
await get('/wishlist_directory_lists?select=id',undefined,[401,403]);
for(const token of [undefined,tokenA,tokenB,tokenGuest]){
 const archive=await get('/wishlist_imported_entries?select=id& migrated_to_directory=eq.true'.replace('& ','&'),token);
 assert.deepEqual(archive,[]);
 assert.deepEqual(await get('/wishlist_imported_entries?select=id&list_key=eq.ACLIMPORT',token),[{id:imported}]);
 await rpc('published_directory',{},token,[401,403,404]);
 await request('/rpc/published_directory',{token,method:'POST',body:{},headers:{'Content-Profile':'toolya_directory_internal'},status:[401,403,404,406]});
 const write=await request('/wishlist_directory?user_id=eq.'+p(1),{token,method:'PATCH',body:{display_name:'Forbidden'},status:[401,403,500]});
 assert.ok(['42501','55000'].includes(write.code),'Expected permission denial or non-updatable view, not an arbitrary failure');
 const unchanged=await get('/wishlist_directory?select=display_name&user_id=eq.'+p(1),token);
 assert.deepEqual(unchanged,[{display_name:'Public Fixture'}]);
 await rpc('publish_discovered_wishlists',{candidate_ids:[]},token,[401,403,404]);
}
for(const token of [tokenA,tokenGuest]){
 assert.deepEqual(await get('/wishlist_directory_profiles?select=id&id=eq.'+p(3),token),[]);
 assert.deepEqual(await get('/wishlist_directory_lists?select=id&id=eq.'+l(3),token),[]);
 const result=await request('/wishlist_directory_lists?id=eq.'+l(3),{token,method:'PATCH',body:{visibility:'directory'},headers:{Prefer:'return=representation'}});
 assert.deepEqual(result,[]);
}
assert.deepEqual(await get('/wishlist_directory_profiles?select=id&id=eq.'+p(3),tokenB),[{id:p(3)}]);
assert.equal((await get('/wishlist_directory_lists?select=id,visibility&id=eq.'+l(3),tokenB))[0].visibility,'private');
assert.deepEqual(await get('/wishlist_imported_entries?select=id&list_key=eq.ACLARCHIVE',tokenService),[{id:p(3)}]);
await get(dir,jwt({role:'authenticated',sub:B},'different-synthetic-signing-key-only-123456'),401);
await get(dir,jwt({role:'authenticated',sub:B,exp:Math.floor(Date.now()/1000)-3600}),401);
await get(dir,jwt({role:'toolya_directory_reader'}),[400,401,403]);
const own=await request('/wishlist_directory_profiles?id=eq.'+p(1),{token:tokenB,method:'PATCH',body:{visibility:'private'},headers:{Prefer:'return=representation'}});
assert.equal(own.length,1);
for(const token of [undefined,tokenA,tokenB,tokenGuest]){
 assert.deepEqual(await get('/wishlist_directory?select=user_id&user_id=eq.'+p(1),token),[]);
 assert.equal(await rpc('get_wishlist_public_profile',{profile_id:p(1)},token),null);
 assert.equal(await rpc('get_wishlist_public_list',{list_id:l(1)},token),null);
}
console.log('WISHLIST_DIRECTORY_REST_JWT_PASS '+JSON.stringify({httpRequests:assertions,roles:5,invalidSignature:true,expiredToken:true,roleEscalationDenied:true,withdrawalImmediate:true}));
