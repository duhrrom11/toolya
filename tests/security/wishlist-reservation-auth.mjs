// The actual Auth server creates users, signs JWTs, refreshes and revokes sessions.
// Only the admin provisioning credential is handcrafted, never a user token.
import assert from 'node:assert/strict';
import {createHmac,randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {exerciseKofiHttp} from './premium-kofi-http-fixture.mjs';
import {createDownloadHandler} from '../../supabase/functions/premium-download/access.mjs';
import {exerciseRealGiftBrowser} from './wishlist-reservation-auth-browser.mjs';
import {createGiftGroupTransport,bindGiftGroupAccount} from '../../tools/wishes/reservation-host.mjs';
function loopback(value){
 const url=new URL(value);assert.equal(url.protocol,'http:');assert.equal(url.hostname,'127.0.0.1');
 assert.ok(url.port);assert.equal(url.pathname,'/');assert.ok(!url.username&&!url.password&&!url.search&&!url.hash);return url;
}
const authUrl=loopback(process.env.TOOLYA_FIXTURE_AUTH_URL);
const restUrl=loopback(process.env.TOOLYA_FIXTURE_REST_URL);
const storageUrl=loopback(process.env.TOOLYA_FIXTURE_STORAGE_URL);
const secret=process.env.TOOLYA_FIXTURE_JWT_SECRET;
assert.ok(secret?.length>=32);
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const msg=encode({alg:'HS256',typ:'JWT'})+'.'+encode({role:'service_role',aud:'authenticated',exp:Math.floor(Date.now()/1000)+900});
const admin=msg+'.'+createHmac('sha256',secret).update(msg).digest('base64url');
let requests=0;
async function http(base,path,{token,body,method='POST',status=[200],withStatus=false,profile}={}){
 const url=new URL(path,base);assert.equal(url.origin,base.origin);
 const res=await fetch(url,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),
  ...(body===undefined?{}:{'Content-Type':'application/json'}),...(profile?{'Content-Profile':profile}:{})},body:body===undefined?undefined:JSON.stringify(body),
  redirect:'error',signal:AbortSignal.timeout(10000)});
 requests++;
 // Never include response body, passwords, bearer or refresh tokens in logs.
 assert.ok(status.includes(res.status),method+' '+url.pathname+' HTTP '+res.status);
 const raw=await res.text(),data=raw?JSON.parse(raw):null;return withStatus?{status:res.status,data}:data;
}
const auth=(path,options)=>http(authUrl,path,options);
const jwtClaims=token=>JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8'));
const validUUID=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
async function account(email=randomUUID()+'@example.com'){
 const password='Fixture!'+randomUUID();
 const user=await auth('/admin/users',{token:admin,body:{email,password,email_confirm:true},status:[200,201]});
 assert.ok(validUUID(user.id));
 return {email,password,id:user.id};
}
async function login(account){
 const session=await auth('/token?grant_type=password',{body:{email:account.email,password:account.password}});
 const claims=jwtClaims(session.access_token);
 assert.equal(claims.sub,account.id);assert.equal(claims.role,'authenticated');
 assert.ok(validUUID(claims.session_id));assert.ok(session.refresh_token);
 return session;
}
const refresh=(session,status=[200])=>auth('/token?grant_type=refresh_token',{body:{refresh_token:session.refresh_token},status});
const logout=(session,scope)=>auth('/logout?scope='+scope,{token:session.access_token,status:[204]});
const rpc=(session,name,body={},status=[200],withStatus=false)=>http(restUrl,'/rpc/'+name,{token:session.access_token,body,status,withStatus});
const valid=session=>rpc(session,'session_valid');
const premiumRpc=(session,name)=>http(restUrl,'/rpc/'+name,{token:session.access_token,body:{},profile:'toolya_premium_api'});
const fixtureBytes=new Uint8Array([0,5,127,255]);
let premiumReads=0;
const privatePath='/object/authenticated/premium-private/budget.zip';
async function storageRequest(path,{token=admin,method='GET',body,binary=false,upsert=false}={}){
 const url=new URL(path,storageUrl);assert.equal(url.origin,storageUrl.origin);
 const res=await fetch(url,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),
  ...(body===undefined?{}:{'Content-Type':binary?'application/octet-stream':'application/json'}),
  ...(upsert?{'x-upsert':'true'}:{})},body:body===undefined?undefined:binary?body:JSON.stringify(body),
  redirect:'error',signal:AbortSignal.timeout(10000)});
 requests++;return res;
}
async function storageOk(path,options){
 const res=await storageRequest(path,options);
 assert.ok(res.ok,'Storage '+(options?.method??'GET')+' '+path+' HTTP '+res.status);
 return res;
}
async function storageDenied(path,options){
 const res=await storageRequest(path,options);
 assert.ok([400,401,403,404].includes(res.status),'Storage denial '+(options?.method??'GET')+' '+path+' HTTP '+res.status);
 assert.notDeepEqual(new Uint8Array(await res.arrayBuffer()),fixtureBytes);
}
function storageSql(input){
 return execFileSync('docker',['exec','-i','toolya-fixture-storage-db','psql','-X','-qAt','-U','postgres','-d','premium_storage_test','-v','ON_ERROR_STOP=1'],{input,encoding:'utf8'}).trim();
}
async function verifyStorage(paid,unpaid){
 // Real bucket and object API; schema comes exclusively from Storage migrations.
 for(const id of ['premium-private','other-fixture']){
  await storageOk('/bucket',{method:'POST',body:{id,name:id,public:false}});
  await storageOk('/object/'+id+'/budget.zip',{method:'POST',body:fixtureBytes,binary:true});
 }
 // Deliberately broad permissive test rule: verify it works BEFORE the guard.
 storageSql('create policy fixture_broad on storage.objects for all to anon, authenticated using (true) with check (true); create policy fixture_bucket_broad on storage.buckets for all to anon, authenticated using (true) with check (true);');
 const a=paid.access_token,b=unpaid.access_token;
 assert.deepEqual(new Uint8Array(await (await storageOk(privatePath,{token:a})).arrayBuffer()),fixtureBytes);
 // Positive control: an ordinary token really can change bucket visibility
 // under the deliberately broad fixture policy, before the guard.
 const otherVisibility=async token=>{
  await storageOk('/bucket/other-fixture',{token,method:'PUT',body:{public:true}});
  assert.equal(storageSql("select public from storage.buckets where id='other-fixture';"),'t');
  assert.deepEqual(new Uint8Array(await (await storageOk('/object/public/other-fixture/budget.zip',{token:null})).arrayBuffer()),fixtureBytes);
  await storageOk('/bucket/other-fixture',{token,method:'PUT',body:{public:false}});
  assert.equal(storageSql("select public from storage.buckets where id='other-fixture';"),'f');
 };
 await otherVisibility(a);
 assert.equal((await (await storageOk('/bucket/premium-private',{token:a})).json()).public,false);
 storageSql(readFileSync(new URL('../../supabase/drafts/premium-storage-guard.sql',import.meta.url),'utf8'));
 const anonMsg=encode({alg:'HS256',typ:'JWT'})+'.'+encode({role:'anon',exp:Math.floor(Date.now()/1000)+900});
 const anon=anonMsg+'.'+createHmac('sha256',secret).update(anonMsg).digest('base64url');
 for(const token of [a,b,anon]){
  const opts={token};
  const publish=await storageRequest('/bucket/premium-private',{...opts,method:'PUT',body:{public:true}});
  // Some API versions return success for a zero-row RLS update. State and
  // an actual anonymous fetch, not the status code alone, are decisive.
  assert.ok(publish.ok||[400,401,403,404].includes(publish.status),'Bucket update HTTP '+publish.status);
  assert.equal(storageSql("select public from storage.buckets where id='premium-private';"),'f');
  await storageDenied('/object/public/premium-private/budget.zip',{token:null});
  const buckets=await storageOk('/bucket',opts);
  const names=(await buckets.json()).map(o=>o.id);
  assert.ok(names.includes('other-fixture'));
  assert.ok(!names.includes('premium-private'));
  await storageDenied('/bucket/premium-private',opts);
  // Cross-bucket operations must not export or overwrite protected objects.
  for(const operation of ['copy','move']){
   for(const [bucketId,destinationBucket] of [['premium-private','other-fixture'],['other-fixture','premium-private']]){
    await storageDenied('/object/'+operation,{...opts,method:'POST',body:{bucketId,sourceKey:'budget.zip',destinationBucket,destinationKey:'escape.zip'}});
   }
  }
  await storageDenied(privatePath,opts);
  await storageDenied('/object/premium-private/budget.zip',opts);
  await storageDenied('/object/sign/premium-private/budget.zip',{...opts,method:'POST',body:{expiresIn:60}});
  await storageDenied('/object/upload/sign/premium-private/new.zip',{...opts,method:'POST',body:{}});
  await storageDenied('/object/premium-private/new.zip',{...opts,method:'POST',body:fixtureBytes,binary:true});
  await storageDenied('/object/premium-private/budget.zip',{...opts,method:'POST',body:fixtureBytes,binary:true,upsert:true});
  await storageDenied('/object/premium-private/budget.zip',{...opts,method:'PUT',body:fixtureBytes,binary:true});
  const list=await storageRequest('/object/list/premium-private',{...opts,method:'POST',body:{prefix:'',limit:100,offset:0}});
  if(list.ok)assert.deepEqual(await list.json(),[]);
  else assert.ok([400,401,403,404].includes(list.status),'Storage list HTTP '+list.status);
  const del=await storageRequest('/object/premium-private',{...opts,method:'DELETE',body:{prefixes:['budget.zip']}});
  if(del.ok)assert.deepEqual(await del.json(),[]);
  else assert.ok([400,401,403,404].includes(del.status),'Storage delete HTTP '+del.status);
 }
 await storageDenied('/object/public/premium-private/budget.zip',{token:null});
 await storageDenied('/object/premium-private/budget.zip',{token:null});
 // Control: access to the other bucket is not broken by the restrictive guard.
 assert.deepEqual(new Uint8Array(await (await storageOk('/object/authenticated/other-fixture/budget.zip',{token:b})).arrayBuffer()),fixtureBytes);
 await storageOk('/object/other-fixture/control.zip',{token:b,method:'POST',body:fixtureBytes,binary:true});
 await otherVisibility(b);
 // Positive control for the same copy/move API and unchanged source bytes.
 await storageOk('/object/copy',{token:b,method:'POST',body:{bucketId:'other-fixture',sourceKey:'budget.zip',destinationKey:'copied.zip'}});
 await storageOk('/object/move',{token:b,method:'POST',body:{bucketId:'other-fixture',sourceKey:'copied.zip',destinationKey:'moved.zip'}});
 assert.deepEqual(new Uint8Array(await (await storageOk('/object/authenticated/other-fixture/moved.zip',{token:b})).arrayBuffer()),fixtureBytes);
 assert.deepEqual(new Uint8Array(await (await storageOk('/object/authenticated/other-fixture/budget.zip',{token:b})).arrayBuffer()),fixtureBytes);
 assert.equal(storageSql("select count(*) from storage.objects where name='escape.zip';"),'0');
 assert.equal((await (await storageOk('/bucket/premium-private')).json()).public,false);
 // Both the original data and the protected object set must remain intact.
 assert.deepEqual(new Uint8Array(await (await storageOk(privatePath)).arrayBuffer()),fixtureBytes);
 const list=await storageOk('/object/list/premium-private',{method:'POST',body:{prefix:'',limit:100,offset:0}});
 assert.deepEqual((await list.json()).map(o=>o.name),['budget.zip']);
 console.log('PREMIUM_REAL_STORAGE_BUCKET_GUARD_PASS');
 console.log('PREMIUM_REAL_STORAGE_CROSS_BUCKET_GUARD_PASS');
 console.log('PREMIUM_REAL_STORAGE_DIRECT_GUARD_PASS');
}
const download=createDownloadHandler({
 released:()=>['budget'],
 connect(token){return {
  async identity(){
   const result=await fetch(new URL('/user',authUrl),{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(10000)});
   requests++;return result.ok?await result.json():null;
  },
  status:()=>premiumRpc({access_token:token},'download_pass')
 };},
 async read(path){assert.equal(path,'budget.zip');premiumReads++;return (await storageOk(privatePath)).blob();}
});
async function checkDownload(session,allowed){
 const before=premiumReads;
 const response=await download(new Request('https://fixture.invalid/premium-download',{method:'POST',
  headers:{origin:'https://toolya.app',authorization:'Bearer '+session.access_token},body:JSON.stringify({tool:'budget'})}));
 if(allowed){assert.equal(response.status,200);assert.deepEqual(new Uint8Array(await response.arrayBuffer()),fixtureBytes);assert.equal(premiumReads,before+1);}
 else{assert.ok([401,403].includes(response.status),'unexpected denied status '+response.status);assert.equal(await response.text(),'');assert.equal(premiumReads,before);}
}

const sql=(input,vars={})=>{
 for(const v of Object.values(vars))assert.ok(validUUID(v));
 return execFileSync('docker',['exec','-i','toolya-fixture-auth-db','psql','-X','-qAt','-U','postgres','-d','gift_auth_test','-v','ON_ERROR_STOP=1',
  ...Object.entries(vars).flatMap(([k,v])=>['-v',k+'='+v])],{input,encoding:'utf8'}).trim();
};
const organizer=await account(),recipient=await account(),guest=await account(),abuser=await account();
const list=randomUUID(),profile=randomUUID();
sql(`
insert into public.wishlist_directory_profiles(id,owner_id,kind,visibility) values(:'profile',:'recipient','person','directory');
insert into public.wishlist_directory_lists(id,profile_id,name,url,visibility)
values(:'list',:'profile','Real Auth fixture','https://amazon.de/hz/wishlist/ls/GIFTAUTHFIXTURE','directory');
insert into public.toolya_kofi_payments(message_id,paid_at,payment_type,amount,currency)
 values('gift-real-auth',now()-interval '1 day','Shop Order',5,'EUR');
insert into public.toolya_pass_orders(message_id,purchase,proof,months,account,claimed_at)
 values('gift-real-auth',repeat('1',64),repeat('2',64),1,:'organizer',now());
`,{list,profile,recipient:recipient.id,organizer:organizer.id});
const a=await login(organizer),b=await login(organizer),g=await login(guest),x=await login(abuser),y=await login(abuser),owner=await login(recipient);
assert.notEqual(jwtClaims(a.access_token).session_id,jwtClaims(b.access_token).session_id);
assert.equal(await valid(a),true);assert.equal(await valid(b),true);
assert.equal(await valid(owner),true);
assert.equal(await premiumRpc(a,'session_valid'),true);assert.equal(await premiumRpc(b,'session_valid'),true);
assert.equal(await premiumRpc(g,'session_valid'),true);
assert.equal((await premiumRpc(a,'download_pass')).active,true);
assert.equal((await premiumRpc(g,'download_pass')).active,false);
await verifyStorage(a,g);
await checkDownload(a,true);await checkDownload(g,false);
const transport=createGiftGroupTransport({endpoint:restUrl.href});
let currentView=null,authEvent;
const host=bindGiftGroupAccount({
 auth:{onAuthStateChange(fn){authEvent=fn;return {data:{subscription:{unsubscribe(){}}}};},
  async getUser(token){
   // A real GET /user call, not a simulated server response. Some Auth versions
   // reject a revoked token here; the RPC check is required independently.
   const response=await fetch(new URL('/user',authUrl),{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(10000)});
   requests++;return response.ok?{data:{user:await response.json()}}:{error:true};
  }},
 view:{setSession(next){currentView=next;}},request:transport
});
authEvent('INITIAL_SESSION',a);await host.settled();
assert.equal(currentView?.accountId,organizer.id);assert.equal(currentView.canCreate,true);
assert.deepEqual(currentView.lists,[{id:list,label:'Real Auth fixture'}]);
const room=await rpc(a,'create_room',{p_list:list,p_labels:['Gift A','Gift B']});
assert.ok(validUUID(room));
const firstInvite=await rpc(a,'invite',{p_room:room});
assert.ok(validUUID(firstInvite));
assert.equal(await rpc(g,'join_room',{p_token:firstInvite}),room);
const item=(await rpc(g,'status',{p_room:room})).items[0].id;
const params={p_room:room,p_item:item};
assert.equal(await rpc(g,'reserve',params),'reserved');
assert.equal(await rpc(owner,'status',{p_room:room}),null);
const idA=jwtClaims(a.access_token).session_id,idB=jwtClaims(b.access_token).session_id;
assert.equal(sql("select count(*) from auth.sessions where id in (:'a',:'b');",{a:idA,b:idB}),'2');
await logout(a,'local');
assert.equal(await valid(a),false);assert.equal(await valid(b),true);
assert.equal(await premiumRpc(a,'session_valid'),false);assert.equal((await premiumRpc(a,'download_pass')).active,false);
assert.equal(await premiumRpc(b,'session_valid'),true);
await checkDownload(a,false);await checkDownload(b,true);
assert.equal(await rpc(a,'my_rooms'),null);assert.equal(await rpc(a,'my_privacy_rooms'),null);
assert.equal(await rpc(a,'delete_room',{p_room:room}),null);
assert.equal(await rpc(a,'invite',{p_room:room}),null);
assert.equal(await rpc(a,'reserve',params),'unavailable');
assert.equal(await rpc(a,'status',{p_room:room}),null);
assert.equal((await currentView.rpc('session_valid',{})).error,true);assert.equal(currentView,null);
authEvent('INITIAL_SESSION',a);await host.settled();assert.equal(currentView,null);
await refresh(a,[400,401,403]);
assert.equal((await rpc(b,'my_rooms'))[0].id,room);
const refreshed=await refresh(b);
assert.equal(jwtClaims(refreshed.access_token).session_id,idB);assert.equal(await valid(refreshed),true);
const c=await login(organizer);
await logout(refreshed,'global');
assert.equal(await valid(refreshed),false);assert.equal(await valid(c),false);assert.equal(await valid(g),true);
for(const sess of [refreshed,c]){assert.equal(await premiumRpc(sess,'session_valid'),false);assert.equal((await premiumRpc(sess,'download_pass')).active,false);await checkDownload(sess,false);}
await refresh(refreshed,[400,401,403]);await refresh(c,[400,401,403]);
assert.equal(await rpc(c,'my_rooms'),null);
const fresh=await login(organizer);
assert.equal(await valid(fresh),true);assert.equal((await rpc(fresh,'my_rooms'))[0].id,room);
assert.equal((await rpc(fresh,'status',{p_room:room})).items[0].state,'taken');
authEvent('SIGNED_IN',fresh);await host.settled();assert.equal(currentView?.accountId,organizer.id);host.destroy();
console.log('WISHLIST_REAL_AUTH_REVOCATION_PASS');
await checkDownload(fresh,true);
const expired=await login(organizer);
sql("update auth.sessions set not_after=now()-interval '1 second' where id=:'id';",{id:jwtClaims(expired.access_token).session_id});
assert.equal(await premiumRpc(expired,'session_valid'),false);
assert.equal((await premiumRpc(expired,'download_pass')).active,false);
await checkDownload(expired,false);await checkDownload(fresh,true);
console.log('PREMIUM_REAL_AUTH_REVOCATION_PASS');
// Two genuine sessions share one counter even when requests are concurrent.
const join=(s,t,status=[200],withStatus=false)=>rpc(s,'join_room',{p_token:t},status,withStatus);
const invalid=await Promise.all(Array.from({length:18},(_,i)=>join(i%2?x:y,randomUUID(),[200,429],true)));
assert.ok(invalid.every(v=>v.data===null));
assert.equal(invalid.filter(v=>v.status===200).length,12);assert.equal(invalid.filter(v=>v.status===429).length,6);
const counter=op=>sql("select attempts from toolya_reservation_pilot.quota where account=:'account' and operation='"+op+"';",{account:abuser.id});
assert.equal(counter('join'),'12');
const invite=await rpc(fresh,'invite',{p_room:room});
assert.ok(validUUID(invite));assert.equal(await join(x,invite,[429]),null);
const room2=await rpc(fresh,'create_room',{p_list:list,p_labels:['Gift C']});
const token2=await rpc(fresh,'invite',{p_room:room2});
assert.equal(await join(g,token2),room2);
sql("update toolya_reservation_pilot.quota set started=clock_timestamp()-interval '6 minutes' where account=:'account' and operation='join';",{account:abuser.id});
assert.equal(await join(y,invite),room);assert.equal(counter('join'),'1');
assert.equal(await rpc(y,'leave_room',{p_room:room}),true);
// Exhaust the organizer's creation quota without leaving unused rooms.
for(let i=0;i<10;i++){
 const temporary=await rpc(fresh,'create_room',{p_list:list,p_labels:['Temporary gift']});
 assert.ok(validUUID(temporary));assert.equal(await rpc(fresh,'delete_room',{p_room:temporary}),true);
}
assert.equal(await rpc(fresh,'create_room',{p_list:list,p_labels:['Rate limited']},[429]),null);
// Search and invitation caps are independent of creation. Existing initial
// calls count; exhaust remaining attempts and prove cleanup stays available.
for(let i=0;i<28;i++)assert.ok(Array.isArray(await rpc(fresh,'eligible_lists',{p_query:''})));
assert.equal(await rpc(fresh,'eligible_lists',{p_query:''},[429]),null);
for(let i=0;i<17;i++){
 const t=await rpc(fresh,'invite',{p_room:room});assert.ok(validUUID(t));
 assert.equal(await rpc(fresh,'revoke_invites',{p_room:room}),1);
}
assert.equal(await rpc(fresh,'invite',{p_room:room},[429]),null);
for(let i=0;i<59;i++)assert.equal(await rpc(g,'reserve',params),'already-yours');
assert.equal(await rpc(g,'reserve',params,[429]),'unavailable');
assert.equal(await rpc(g,'release',params),'released');
assert.equal(await rpc(g,'leave_room',{p_room:room}),true);
assert.equal(await rpc(fresh,'delete_room',{p_room:room}),true);
assert.deepEqual(await rpc(fresh,'my_privacy_rooms'),[{id:room2,organizer:true}]);
console.log('WISHLIST_REAL_AUTH_ABUSE_PASS '+requests+' isolated HTTP requests');

// Separate genuine test accounts for each browser language; no reused quota.
await exerciseRealGiftBrowser({authUrl,restUrl,list,recipient,provision:async()=>{
 const organizer=await account(),guest=await account();
 const payment=randomUUID();
 sql(`insert into public.toolya_kofi_payments(message_id,paid_at,payment_type,amount,currency) values(:'payment',now()-interval '1 day','Shop Order',5,'EUR');
 insert into public.toolya_pass_orders(message_id,purchase,proof,months,account,claimed_at) values(:'payment',encode(digest(:'payment','sha256'),'hex'),encode(digest(:'payment'||'proof','sha256'),'hex'),1,:'organizer',now());`,{payment,organizer:organizer.id});
 return {organizer,guest};
}});

// After all gift/browser assertions, reverse only the synthetic organizer pass.
sql("update public.toolya_pass_orders set reversed_at=now(),reversal_ref='fixture-reversed' where message_id='gift-real-auth';");
assert.equal(await premiumRpc(fresh,'session_valid'),true);
assert.equal((await premiumRpc(fresh,'download_pass')).active,false);
await checkDownload(fresh,false);
console.log('PREMIUM_REAL_AUTH_REVERSED_PASS '+requests+' isolated HTTP requests');
console.log('PREMIUM_REAL_STORAGE_HANDLER_PASS');

await exerciseKofiHttp({account,login,authUrl,restUrl,admin,premiumRpc,checkDownload,logout,sql,refresh,
 deleteAccount:user=>auth('/admin/users/'+user.id,{token:admin,method:'DELETE',body:{should_soft_delete:false},status:[200,204]}),
 rejectLogin:user=>auth('/token?grant_type=password',{body:{email:user.email,password:user.password},status:[400,401]})
});
