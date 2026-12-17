// Real network round-trips to the isolated, loopback-only PostgREST fixture.
// All accounts, pass orders and tokens are synthetic; no production URL/key.
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {createGiftGroupTransport,bindGiftGroupAccount} from '../../tools/wishes/reservation-host.mjs';
const base=new URL(process.env.TOOLYA_FIXTURE_REST_URL||'');
assert.equal(base.protocol,'http:');assert.equal(base.hostname,'127.0.0.1');
assert.ok(base.port);assert.equal(base.pathname,'/');
const secret=process.env.TOOLYA_FIXTURE_JWT_SECRET;
assert.ok(secret?.length>=32);
const uid=n=>'c9300000-0000-4000-8000-'+String(n).padStart(12,'0');
const list=n=>'c9320000-0000-4000-8000-'+String(n).padStart(12,'0');
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function jwt(claims,signing=secret) {
 const msg=enc({alg:'HS256',typ:'JWT'})+'.'+enc({exp:Math.floor(Date.now()/1000)+300,...claims});
 return msg+'.'+createHmac('sha256',signing).update(msg).digest('base64url');
}
const sid=n=>'c9330000-0000-4000-8000-'+String(n).padStart(12,'0');
const token=(n,claims={})=>jwt({role:'authenticated',sub:uid(n),session_id:sid(n),...claims});
const organizer=token(9),guestA=token(10),guestB=token(11),outsider=token(12),recipient=token(1);
const denied=[401,403,404,406];
const isUuid=v=>typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v);
let requests=0;
async function request(path,{auth,status=200,body,profile,method='POST'}={}){
 const u=new URL(path,base);assert.equal(u.origin,base.origin);
 const res=await fetch(u,{method,headers:{...(auth?{Authorization:'Bearer '+auth}:{}),
  ...(body===undefined?{}:{'Content-Type':'application/json'}),
  ...(profile?{[method==='GET'?'Accept-Profile':'Content-Profile']:profile}:{})},
  body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)});
 const raw=await res.text();let data;try{data=JSON.parse(raw)}catch{data=raw}
 assert.ok((Array.isArray(status)?status:[status]).includes(res.status),
  method+' '+u.pathname+' unexpected status '+res.status+' '+JSON.stringify(data).slice(0,250));requests++;
 return data;
}
const rpc=(name,body,auth,status=200,profile)=>request('/rpc/'+name,{body,auth,status,profile});
const recovery=auth=>rpc('my_rooms',{},auth);
const group=async(auth,room)=>rpc('status',{p_room:room},auth);
for(const auth of [undefined,jwt({role:'anon'}),jwt({role:'service_role'})]){
 await rpc('my_rooms',{},auth,denied);
 await rpc('eligible_lists',{p_query:''},auth,denied);
 await rpc('my_privacy_rooms',{},auth,denied);
 await rpc('delete_room',{p_room:list(1)},auth,denied);
 await rpc('leave_room',{p_room:list(1)},auth,denied);
 await rpc('create_room',{p_list:list(1),p_labels:['Forbidden']},auth,denied);
}
await rpc('my_rooms',{},jwt({role:'authenticated',sub:uid(9)},'different-synthetic-signing-key-only-123456'),401);
await rpc('my_rooms',{},token(9,{exp:Math.floor(Date.now()/1000)-3600}),401);
await rpc('my_rooms',{},jwt({role:'toolya_reservation_executor',sub:uid(9)}),[400,401,403]);
for(const id of [6,7,8,99]) assert.equal(await recovery(token(id)),null);
for(const n of [6,7,8,99]){
 assert.equal(await rpc('eligible_lists',{p_query:'Synthetic list'},token(n)),null);
 assert.equal(await rpc('my_privacy_rooms',{},token(n)),null);
}
assert.equal(await rpc('session_valid',{},organizer),true);
for(const claims of [{session_id:null},{session_id:'not-a-uuid'},{session_id:sid(10)},{session_id:sid(99)}]){
 assert.equal(await rpc('session_valid',{},token(9,claims)),false);
 assert.equal(await recovery(token(9,claims)),null);
}
const eligible=await rpc('eligible_lists',{p_query:'Synthetic list'},organizer);
assert.deepEqual(eligible,[{id:list(1),label:'Synthetic list 1'}]);
// The initial host query is deliberately unfiltered; earlier directory CI
// leaves other legitimate public fixture lists in this same database.
const allEligible=await rpc('eligible_lists',{p_query:''},organizer);
assert.ok(allEligible.length<=100&&allEligible.some(x=>x.id===list(1)));
assert.ok(allEligible.every(x=>Object.keys(x).sort().join(',')==='id,label'&&!([list(2),list(3),list(4)].includes(x.id))));
const transport=createGiftGroupTransport({endpoint:base.href});
let currentView=null,authEvent;
const host=bindGiftGroupAccount({
 auth:{onAuthStateChange(fn){authEvent=fn;return {data:{subscription:{unsubscribe(){}}}};},
 // Synthetic Auth server response; actual JWT signature/role validation is by
 // the real PostgREST fixture reached through the production-shaped transport.
 async getUser(accessToken){return accessToken===organizer?{data:{user:{id:uid(9),is_anonymous:false,email_confirmed_at:'confirmed'}}}:{error:true};}},
 view:{setSession(next){currentView=next;}},request:transport
});
authEvent('INITIAL_SESSION',{access_token:organizer,user:{id:uid(9)}});await host.settled();
assert.equal(currentView?.accountId,uid(9));assert.deepEqual(currentView.lists,allEligible);
assert.deepEqual((await currentView.rpc('my_privacy_rooms',{})).data,[]);
const oldRpc=currentView.rpc;authEvent('SIGNED_OUT',null);
assert.equal(currentView,null);assert.equal((await oldRpc('my_privacy_rooms',{})).error,true);
host.destroy();
assert.deepEqual(await rpc('eligible_lists',{p_query:'Synthetic list'},recipient),[]);
assert.deepEqual(await rpc('eligible_lists',{p_query:'%_'},organizer),[]);
assert.equal(await rpc('eligible_lists',{p_query:'x'.repeat(121)},organizer),null);
assert.equal(await rpc('eligible_lists',{p_query:'Synthetic list'},guestA),null);
assert.equal(await rpc('eligible_lists',{p_query:'Synthetic list'},token(12,{user_metadata:{premium:true}})),null);
assert.deepEqual(await recovery(organizer),[]);
assert.deepEqual(await recovery(guestA),[]);
assert.equal(await rpc('create_room',{p_list:list(1),p_labels:['Forbidden']},recipient),null);
assert.equal(await rpc('create_room',{p_list:list(1),p_labels:['Forbidden']},token(12,{user_metadata:{premium:true,role:'admin'}})),null);
assert.equal(await rpc('create_room',{p_list:list(2),p_labels:['Private']},organizer),null);
assert.equal(await rpc('create_room',{p_list:list(3),p_labels:['Link only']},organizer),null);
const room=await rpc('create_room',{p_list:list(1),p_labels:['HTTP recovery gift','Other gift']},organizer);
assert.ok(isUuid(room));
const other=await rpc('create_room',{p_list:list(1),p_labels:['Other group']},organizer);
assert.ok(isUuid(other)&&other!==room);
assert.deepEqual((await recovery(organizer)).sort((a,b)=>a.label.localeCompare(b.label)),[
 {id:room,label:'HTTP recovery gift',open:true,organizer:true},{id:other,label:'Other group',open:true,organizer:true}
]);
const initial=await group(organizer,room);
assert.deepEqual(Object.keys(initial).sort(),['items','open']);
assert.equal(initial.items[0].label,'HTTP recovery gift');
const item=initial.items[0].id;
const otherItem=(await group(organizer,other)).items[0].id;
assert.equal(await rpc('reserve',{p_room:room,p_item:otherItem},organizer),'unavailable');
for(const auth of [guestA,guestB,outsider,recipient,token(6),token(7),token(8)]){
 assert.equal(await group(auth,room),null);
 assert.equal(await rpc('revoke_invites',{p_room:room},auth),null);
 assert.equal(await rpc('invite',{p_room:room},auth),null);
 assert.equal(await rpc('reserve',{p_room:room,p_item:item},auth),'unavailable');
}
// Neither a direct table path, the internal schema profile, nor an internal function is an endpoint.
for(const table of ['rooms','members','items','invites','reservations','quota']){
 await request('/'+table+'?select=*',{auth:organizer,method:'GET',status:denied});
 await request('/'+table+'?select=*',{auth:organizer,method:'GET',profile:'toolya_reservation_pilot',status:406});
}
for(const name of ['actor','source_key','lock_room','find_eligible_lists','purge_expired','consume']) await rpc(name,{},organizer,denied);
await rpc('my_rooms',{},organizer,406,'toolya_reservation_pilot');
await rpc('status',{p_room:room,p_actor:uid(9)},outsider,[400,404]);
const first=await rpc('invite',{p_room:room},organizer);
const second=await rpc('invite',{p_room:room},organizer);
const third=await rpc('invite',{p_room:room},organizer);
assert.ok([first,second,third].every(isUuid)&&new Set([first,second,third]).size===3);
assert.equal(await rpc('join_room',{p_token:first},recipient),null);
assert.equal(await rpc('join_room',{p_token:first},token(6)),null);
assert.equal(await rpc('join_room',{p_token:first},guestA),room);
assert.equal(await rpc('join_room',{p_token:first},outsider),null);
assert.deepEqual(await recovery(guestA),[{id:room,label:'HTTP recovery gift',open:true,organizer:false}]);
assert.deepEqual(await recovery(guestB),[]);
assert.deepEqual(await recovery(outsider),[]);
assert.deepEqual(await recovery(recipient),[]);
assert.equal(await rpc('revoke_invites',{p_room:room},guestA),null);
assert.equal(await rpc('reserve',{p_room:room,p_item:item},guestA),'reserved');
assert.equal(await rpc('revoke_invites',{p_room:room},organizer),2);
assert.equal(await rpc('revoke_invites',{p_room:room},organizer),0);
for(const invitation of [second,third])assert.equal(await rpc('join_room',{p_token:invitation},guestB),null);
// A fresh invitation after revocation works; revocation never removes joined members.
const fresh=await rpc('invite',{p_room:room},organizer);
assert.ok(isUuid(fresh));
assert.equal(await rpc('join_room',{p_token:fresh},guestB),room);
assert.equal((await group(guestA,room)).items[0].state,'yours');
const theirs=await group(guestB,room);
assert.equal(theirs.items[0].state,'taken');
assert.deepEqual(Object.keys(theirs.items[0]).sort(),['id','label','state']);
assert.equal(await rpc('release',{p_room:room,p_item:item},guestB),'unavailable');
assert.equal(await rpc('release',{p_room:room,p_item:item},guestA),'released');
const race=await Promise.all([rpc('reserve',{p_room:room,p_item:item},guestA),rpc('reserve',{p_room:room,p_item:item},guestB)]);
assert.deepEqual(race.sort(),['reserved','taken']);
// Race revoke vs. join: either join commits first (member stays), or revoke
// commits first (token cannot be redeemed). Neither result may contradict state.
const finalCode=await rpc('invite',{p_room:room},organizer);
const [revoked,joined]=await Promise.all([rpc('revoke_invites',{p_room:room},organizer),rpc('join_room',{p_token:finalCode},outsider)]);
assert.ok((revoked===1&&joined===null)||(revoked===0&&joined===room));
assert.equal((await recovery(outsider)).length,joined===room?1:0);
assert.equal(await rpc('join_room',{p_token:finalCode},token(3)),null);
// Privacy actions run on a separate group: keep the two recovery fixtures intact.
const privacy=await rpc('create_room',{p_list:list(1),p_labels:['Privacy gift']},organizer);
const privacyItem=(await group(organizer,privacy)).items[0].id;
const privacyCode=await rpc('invite',{p_room:privacy},organizer);
assert.equal(await rpc('join_room',{p_token:privacyCode},guestA),privacy);
assert.equal(await rpc('reserve',{p_room:privacy,p_item:privacyItem},guestA),'reserved');
assert.ok((await rpc('my_privacy_rooms',{},guestA)).some(x=>JSON.stringify(Object.keys(x).sort())==='["id","organizer"]'&&x.id===privacy&&x.organizer===false));
for(const auth of [guestA,outsider,recipient,token(7)])assert.equal(await rpc('delete_room',{p_room:privacy},auth),null);
assert.equal(await rpc('leave_room',{p_room:privacy},organizer),null);
assert.equal(await rpc('leave_room',{p_room:privacy},outsider),null);
assert.equal(await rpc('leave_room',{p_room:privacy},guestA),true);
assert.equal(await group(guestA,privacy),null);
assert.equal(await rpc('reserve',{p_room:privacy,p_item:privacyItem},guestA),'unavailable');
assert.equal((await group(organizer,privacy)).items[0].state,'free');
assert.ok(!(await rpc('my_privacy_rooms',{},guestA)).some(x=>x.id===privacy));
const pendingCode=await rpc('invite',{p_room:privacy},organizer);
assert.equal(await rpc('delete_room',{p_room:privacy},organizer),true);
assert.equal(await rpc('delete_room',{p_room:privacy},organizer),null);
assert.equal(await rpc('join_room',{p_token:pendingCode},guestB),null);
assert.equal(await group(organizer,privacy),null);
assert.deepEqual(await rpc('eligible_lists',{p_query:'Synthetic list'},organizer),eligible);
assert.ok(!(await rpc('my_privacy_rooms',{},organizer)).some(x=>x.id===privacy));
console.log('WISHLIST_RESERVATION_REST_JWT_PASS '+JSON.stringify({requests,invalidSignature:true,expiredToken:true,roleEscalationDenied:true,recovery:true,revocation:true,contention:true,eligibleLists:true,privacyErasure:true}));
