import {test} from 'node:test';
import assert from 'node:assert/strict';
import {giftCode,giftLabels,giftStatus,createGiftGroupPilot} from '../tools/wishes/reservation-pilot.mjs';

const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const LIST=id(1),ROOM=id(2),ITEM=id(3),TOKEN=id(4),USER=id(5);
const reply=data=>({data,error:null});
const good=(state='free',open=true)=>({open,items:[{id:ITEM,label:'<img src=x onerror=alert(1)>',state}]});
const session=rpc=>({verified:true,accountId:USER,canCreate:true,lists:[{id:LIST,label:'Birthday'}],rpc});
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {resolve,promise};};

test('validates exact bounded labels, codes and status projection; rejects identity data',()=>{
 assert.equal(giftCode(' '+ROOM.toUpperCase()+' '),ROOM);
 for(const code of [null,'abc',ROOM+'x',{}]) assert.equal(giftCode(code),null);
 assert.deepEqual(giftLabels(' Cake  \n\nBook \r\n'),['Cake','Book']);
 for(const labels of ['','Cake\n cake','A  B\na b','A\u0000B','X'.repeat(121),Array.from({length:31},(_,i)=>'Gift '+i).join('\n')]) assert.equal(giftLabels(labels),null);
 assert.deepEqual(giftStatus(good()),good());
 for(const bad of [{...good(),owner:USER},{open:true,items:[{...good().items[0],buyer:USER}]},{open:true,items:[{...good().items[0],state:'purchased'}]},{open:1,items:good().items},{open:true,items:[]},{open:true,items:[...good().items,...good().items]}]) assert.equal(giftStatus(bad),null);
});

test('requires a verified adapter and eligible list; creates then reads confirmed status',async()=>{
 const calls=[],p=createGiftGroupPilot();
 const rpc=async(n,a)=>{calls.push([n,a]);return reply(n==='create_room'?ROOM:good());};
 p.setSession({...session(rpc),verified:false});await p.create(LIST,'Book');await p.join(TOKEN);assert.equal(calls.length,0);
 p.setSession(session(rpc));await p.create(id(99),'Book');assert.equal(calls.length,0);
 await p.create(LIST,'Book');assert.deepEqual(calls,[['create_room',{p_list:LIST,p_labels:['Book']}],['status',{p_room:ROOM}]]);
 assert.equal(p.snapshot().message,'created');assert.deepEqual(p.snapshot().status,good());
});

test('one invite, status and cancellation use only the room/item and no buyer metadata',async()=>{
 let state='free';const calls=[];
 const p=createGiftGroupPilot();p.setSession(session(async(n,a)=>{
  calls.push([n,a]);if(n==='reserve'){state='yours';return reply('reserved');}
  if(n==='release'){state='free';return reply('released');}
  if(n==='invite')return reply(TOKEN);
  return reply(good(state));
 }));
 await p.open(ROOM);await p.invite();assert.equal(p.snapshot().invitation,TOKEN);
 await p.reserve(ITEM);assert.equal(p.snapshot().invitation,null);assert.equal(p.snapshot().message,'reserved');
 await p.release(ITEM);assert.equal(p.snapshot().message,'released');assert.equal(p.snapshot().status.items[0].state,'free');
 assert.deepEqual(calls.map(x=>x[0]),['status','invite','status','reserve','status','release','status']);
 assert.deepEqual(calls[3][1],{p_room:ROOM,p_item:ITEM});
});

test('no optimistic claim, duplicate click or release of other member; newest status wins',async()=>{
 const pending=deferred();let state='free',calls=0;
 const p=createGiftGroupPilot();p.setSession(session(async(n)=>{
  if(n==='reserve'){calls++;return pending.promise;}return reply(good(state));
 }));
 await p.open(ROOM);const first=p.reserve(ITEM);await p.reserve(ITEM);
 assert.equal(p.snapshot().busy,true);assert.equal(p.snapshot().status.items[0].state,'free');assert.equal(calls,1);
 state='taken';pending.resolve(reply('taken'));await first;assert.equal(p.snapshot().message,'taken');
 await p.release(ITEM);assert.equal(calls,1);assert.equal(p.snapshot().status.items[0].state,'taken');
});

test('expired group permits own release only; guests cannot create or invite',async()=>{
 let calls=[];const p=createGiftGroupPilot();p.setSession({...session(async(n)=>{calls.push(n);return reply(n==='release'?'released':good('yours',false));}),canCreate:false});
 await p.open(ROOM);await p.reserve(ITEM);await p.invite();await p.create(LIST,'Book');
 await p.release(ITEM);assert.deepEqual(calls,['status','release','status']);
 assert.equal(p.snapshot().message,'updated'); // contradictory newer snapshot overrides earlier success
});

test('auth transition drops late create/join/invite/status/reserve/release and never starts a follow-up RPC',async()=>{
 for(const method of ['create','join','invite','open','reserve','release']){
  const pending=deferred(),calls=[];
  let blocked=false;const p=createGiftGroupPilot();p.setSession(session(async(n)=>{
   calls.push(n);if(blocked)return pending.promise;
   return reply(good(method==='release'?'yours':'free'));
  }));
  if(['invite','reserve','release'].includes(method)) await p.open(ROOM);
  blocked=true;
  const arg=method==='create'?[LIST,'Book']:method==='join'?[TOKEN]:method==='open'?[ROOM]:[ITEM];
  const result=p[method](...arg);const count=calls.length;
  const newer=[];p.setSession({...session(async(n)=>{newer.push(n);return reply(good('taken'));}),accountId:id(6)});
  await p.open(id(7));pending.resolve(reply(method==='open'?good():method==='invite'?TOKEN:method==='reserve'?'reserved':method==='release'?'released':ROOM));await result;
  assert.equal(calls.length,count);assert.deepEqual(newer,['status']);assert.equal(p.snapshot().room,id(7));
  assert.equal(p.snapshot().invitation,null);assert.equal(p.snapshot().status.items[0].state,'taken');
 }
});

test('malformed, denied and ambiguous replies hide data; confirmed room code permits explicit recovery',async()=>{
 let mode='failed';const p=createGiftGroupPilot();let calls=[];
 p.setSession(session(async(n)=>{calls.push(n);if(n==='create_room')return reply(ROOM);
  if(mode==='failed')throw Error('private backend detail');
  return reply(mode==='denied'?null:mode==='malformed'?{...good(),buyer:USER}:good());}));
 await p.create(LIST,'Book');assert.equal(p.snapshot().message,'unconfirmed');assert.equal(p.snapshot().room,ROOM);assert.equal(p.snapshot().status,null);
 mode='malformed';await p.refresh();assert.equal(p.snapshot().status,null);assert.equal(p.snapshot().message,'unconfirmed');
 mode='ok';await p.refresh();assert.equal(p.snapshot().message,'updated');assert.equal(p.snapshot().status.items[0].state,'free');
 mode='denied';await p.refresh();assert.equal(p.snapshot().room,null);assert.equal(p.snapshot().status,null);
 assert.deepEqual(calls,['create_room','status','status','status','status']);
 p.setSession(null);assert.equal(p.snapshot().signedIn,false);assert.equal(p.snapshot().status,null);assert.equal(p.snapshot().invitation,null);
});

test('recovery lists only strict bounded summaries and securely reopens selected group',async()=>{
 const p=createGiftGroupPilot(),calls=[];
 const groups=[{id:ROOM,label:'Book',open:true,organizer:true},{id:id(8),label:'Other',open:false,organizer:false}];
 p.setSession(session(async(n,a)=>{calls.push([n,a]);return reply(n==='my_rooms'?groups:good());}));
 await p.recover();assert.deepEqual(p.snapshot().groups,groups);
 await p.open(ROOM);assert.equal(p.snapshot().organizer,true);assert.equal(p.snapshot().groups,null);
 assert.deepEqual(calls,[['my_rooms',{}],['status',{p_room:ROOM}]]);
 p.setSession(null);assert.equal(p.snapshot().groups,null);assert.equal(p.snapshot().organizer,null);
});

test('revoke is organizer-only, clears the code, confirms response and works after expiry',async()=>{
 let count=0;const calls=[],p=createGiftGroupPilot();
 p.setSession({...session(async(n,a)=>{
  calls.push([n,a]);if(n==='my_rooms')return reply([{id:ROOM,label:'Book',open:false,organizer:true}]);
  if(n==='revoke_invites'){count++;return reply(2);}
  return reply(good('yours',false));
 }),canCreate:false});
 await p.recover();await p.open(ROOM);await p.revoke();assert.equal(count,1);
 assert.equal(p.snapshot().message,'revoked');assert.equal(p.snapshot().invitation,null);
 assert.deepEqual(calls.at(-2),['revoke_invites',{p_room:ROOM}]);
 p.setSession(session(async(n)=>reply(n==='my_rooms'?[{id:ROOM,label:'Book',open:true,organizer:false}]:good())));
 await p.recover();await p.open(ROOM);await p.revoke();assert.equal(count,1);assert.equal(p.snapshot().organizer,false);
});

test('malformed summaries, revoked sources and stale recovery or revocation clear private data',async()=>{
 const p=createGiftGroupPilot();let mode='malformed',calls=0;
 const pending=deferred();
 p.setSession(session(async(n)=>{
  if(n==='my_rooms')return mode==='malformed'?reply([{id:ROOM,label:'Book',open:true,organizer:true,buyer:USER}]):mode==='late'?pending.promise:reply([]);
  if(n==='revoke_invites')return pending.promise;
  if(n==='status'){calls++;return reply(good());}
 }));
 await p.open(ROOM);await p.recover();assert.equal(p.snapshot().message,'unconfirmed');assert.equal(p.snapshot().status,null);
 mode='empty';await p.recover();assert.deepEqual(p.snapshot().groups,[]);
 mode='late';const work=p.recover();p.setSession(null);pending.resolve(reply([{id:ROOM,label:'Book',open:true,organizer:true}]));
 await work;assert.equal(p.snapshot().groups,null);assert.equal(p.snapshot().status,null);
 const late=deferred();p.setSession(session(async(n)=>{
  if(n==='my_rooms')return reply([{id:ROOM,label:'Book',open:true,organizer:true}]);
  if(n==='status'){calls++;return reply(good());}
  return late.promise;
 }));
 await p.recover();await p.open(ROOM);const before=calls;const revoke=p.revoke();p.setSession(null);late.resolve(reply(1));await revoke;
 assert.equal(calls,before);assert.equal(p.snapshot().room,null);
});

test('privacy list is minimal, requires explicit confirmation, never retries an uncertain deletion',async()=>{
 const p=createGiftGroupPilot(),calls=[],second=id(55);
 let result=true;
 p.setSession({...session(async(n,a)=>{
  calls.push([n,a]);
  if(n==='my_privacy_rooms')return reply([{id:ROOM,organizer:true},{id:second,organizer:false}]);
  return reply(result);
 }),canCreate:false});
 await p.privacyGroups();assert.deepEqual(p.snapshot().privacy,[{id:ROOM,organizer:true},{id:second,organizer:false}]);
 await p.erase(ROOM,false);await p.erase(id(99),true);assert.equal(calls.length,1);
 await p.erase(ROOM,true);assert.equal(p.snapshot().message,'deleted');assert.equal(p.snapshot().privacy,null);
 assert.deepEqual(calls.at(-1),['delete_room',{p_room:ROOM}]);
 await p.privacyGroups();result=null;await p.erase(second,true);
 assert.equal(p.snapshot().message,'unavailable');assert.deepEqual(calls.at(-1),['leave_room',{p_room:second}]);
 await p.erase(second,true);assert.equal(calls.length,4);
});
test('list search rejects malformed projections and revoked access; privacy data disappears on account switch',async()=>{
 const p=createGiftGroupPilot(),calls=[];
 let response=[{id:LIST,label:'Birthday'}];
 p.setSession(session(async(n,a)=>{calls.push([n,a]);return reply(response);}));
 await p.searchLists(' Birth ');assert.deepEqual(calls.at(-1),['eligible_lists',{p_query:'Birth'}]);
 assert.deepEqual(p.snapshot().lists,response);
 response=[{id:LIST,label:'Birthday',owner:USER}];await p.searchLists('Birth');assert.deepEqual(p.snapshot().lists,[]);
 assert.equal(p.snapshot().message,'unconfirmed');
 response=null;await p.searchLists('Birth');assert.equal(p.snapshot().canCreate,false);
 response=[{id:ROOM,organizer:true,label:'Private'}];await p.privacyGroups();assert.equal(p.snapshot().privacy,null);
 const pending=deferred();p.setSession(session(async()=>pending.promise));
 const work=p.privacyGroups();p.setSession(null);pending.resolve(reply([{id:ROOM,organizer:true}]));await work;
 assert.equal(p.snapshot().privacy,null);
});

test('verified account host uses server user, exact token, and clears all pending requests on auth change',async()=>{
 const {bindGiftGroupAccount}=await import('../tools/wishes/reservation-host.mjs');
 let callback,unsubscribed=false,verification=deferred(),calls=[],current=null;
 const auth={onAuthStateChange(fn){callback=fn;return {data:{subscription:{unsubscribe(){unsubscribed=true;}}}};},
  getUser(token){calls.push(['verify',token]);return verification.promise;}};
 const emit=(event,token,accountId=USER)=>callback(event,token?{access_token:token,user:{id:accountId}}:null);
 const verified=(id=USER,extra={})=>({data:{user:{id,is_anonymous:false,email_confirmed_at:'confirmed',...extra}},error:null});
 const hold=deferred();
 const host=bindGiftGroupAccount({auth,view:{setSession(x){current=x;}},request:async x=>{
  calls.push(['request',x.accessToken,x.name]);
  if(x.name==='session_valid')return reply(true);
  return x.name==='eligible_lists'?reply([{id:LIST,label:'Birthday'}]):hold.promise;
 }});
 emit('INITIAL_SESSION','old');await new Promise(r=>setTimeout(r,5));assert.equal(current,null);
 const old=host.settled(),oldVerification=verification;verification=deferred();emit('SIGNED_IN','new',id(6));await new Promise(r=>setTimeout(r,5));
 verification.resolve(verified(id(6)));await host.settled();
 assert.equal(current.accountId,id(6));assert.equal(current.canCreate,true);
 const adapter=current.rpc;const pending=adapter('status',{p_room:ROOM});
 assert.deepEqual(calls.at(-1),['request','new','status']);
 emit('SIGNED_OUT');assert.equal(current,null);
 hold.resolve(reply(good()));assert.equal((await pending).error,true);
 const count=calls.length;assert.equal((await adapter('status',{p_room:ROOM})).error,true);assert.equal(calls.length,count);
 // An unverified cached identity or a different server user never mounts the view.
 for(const user of [verified(USER),verified(id(6),{is_anonymous:true}),verified(id(6),{email_confirmed_at:null}),verified(id(6),{deleted_at:'now'})]){
  verification=deferred();emit('SIGNED_IN','later',id(6));verification.resolve(user);await host.settled();assert.equal(current,null);
 }
 host.destroy();assert.equal(unsubscribed,true);assert.equal(current,null);
 // Resolve the abandoned initial getUser after destruction.
 // Its generation is no longer current, so it cannot rebind the UI.
 oldVerification.resolve(verified(USER));await old;assert.equal(current,null);
});
test('explicit transport allows only private RPCs, binds auth header and rejects redirects/secret keys',async()=>{
 const {createGiftGroupTransport}=await import('../tools/wishes/reservation-host.mjs');
 const calls=[];
 const transport=createGiftGroupTransport({endpoint:'http://127.0.0.1:49123/',fetchImpl:async(url,options)=>{
  calls.push([url.href,options]);return {ok:true,json:async()=>true};
 }});
 assert.deepEqual(await transport({accessToken:'fixed',name:'delete_room',args:{p_room:ROOM}}),reply(true));
 assert.equal(calls[0][0],'http://127.0.0.1:49123/rpc/delete_room');
 assert.equal(calls[0][1].headers.Authorization,'Bearer fixed');
 assert.equal(calls[0][1].headers['Content-Profile'],'toolya_reservation_api');
 assert.equal(calls[0][1].redirect,'error');
 assert.equal(calls[0][1].credentials,'omit');
 for(const [name,args] of [['actor',{}],['delete_room',{p_room:ROOM,p_actor:USER}],['../status',{}]]){
  assert.equal((await transport({accessToken:'fixed',name,args})).error,true);
 }
 assert.equal(calls.length,1);
 for(const endpoint of ['http://example.test/','https://example.test/not-rest/','https://example.test/rest/v1/?x=1'])
  assert.throws(()=>createGiftGroupTransport({endpoint,publishableKey:'sb_publishable_fake'}));
 assert.throws(()=>createGiftGroupTransport({endpoint:'https://example.test/rest/v1/',publishableKey:'sb_secret_fake'}));
 assert.throws(()=>createGiftGroupTransport({endpoint:'http://127.0.0.1:49123/',publishableKey:'sb_secret_fake'}));
});


test('a verified Auth user without an active server session cannot bind the private view',async()=>{
 const {bindGiftGroupAccount}=await import('../tools/wishes/reservation-host.mjs');
 let callback,current,active=false,calls=[];
 const auth={onAuthStateChange(fn){callback=fn;return {data:{subscription:{unsubscribe(){}}}};},
  async getUser(){return {data:{user:{id:USER,is_anonymous:false,email_confirmed_at:'confirmed'}}};}};
 const host=bindGiftGroupAccount({auth,view:{setSession(x){current=x;}},request:async x=>{
   calls.push(x.name);return reply(x.name==='session_valid'?active:null);
 }});
 callback('SIGNED_IN',{access_token:'revoked',user:{id:USER}});await host.settled();
 assert.equal(current,null);assert.deepEqual(calls,['session_valid']);
 active=true;callback('SIGNED_IN',{access_token:'active',user:{id:USER}});await host.settled();
 assert.equal(current.accountId,USER);assert.equal(current.canCreate,false);
 host.destroy();
});

test('temporary quota denial preserves eligible lists and permits explicit search retry and privacy actions',async()=>{
 const p=createGiftGroupPilot(),calls=[];
 let limited=true;
 p.setSession(session(async(n)=>{
  calls.push(n);
  if(n==='eligible_lists')return limited?{data:null,error:true,reason:'rateLimited'}:reply([{id:LIST,label:'Birthday'}]);
  if(n==='my_privacy_rooms')return reply([{id:ROOM,organizer:true}]);
  return reply(true);
 }));
 await p.searchLists('Birthday');assert.equal(p.snapshot().message,'rateLimited');
 assert.equal(p.snapshot().canCreate,true);assert.equal(p.snapshot().canSearch,true);
 assert.deepEqual(p.snapshot().lists,[{id:LIST,label:'Birthday'}]);
 await p.privacyGroups();await p.erase(ROOM,true);assert.equal(p.snapshot().message,'deleted');
 limited=false;await p.searchLists('Birthday');assert.equal(p.snapshot().message,'listsFound');
 assert.deepEqual(calls,['eligible_lists','my_privacy_rooms','delete_room','eligible_lists']);
 p.setSession({...session(async()=>reply([{id:LIST,label:'Birthday'}])),canCreate:false,canSearch:true,lists:[]},'rateLimited');
 assert.equal(p.snapshot().canCreate,false);assert.equal(p.snapshot().message,'rateLimited');
 await p.searchLists('Birthday');assert.equal(p.snapshot().canCreate,true);
});

test('host distinguishes a revoked session from generic target denial and clears data without retrying a write',async()=>{
 const {bindGiftGroupAccount,createGiftGroupTransport}=await import('../tools/wishes/reservation-host.mjs');
 let callback,active=true,calls=[],current=null,reason;
 const auth={onAuthStateChange(fn){callback=fn;return{}},async getUser(){return {data:{user:{id:USER,is_anonymous:false,email_confirmed_at:'confirmed'}}}}};
 const host=bindGiftGroupAccount({auth,view:{setSession(next,why){current=next;reason=why;}},request:async x=>{
  calls.push(x.name);
  return x.name==='session_valid'?reply(active):x.name==='eligible_lists'?reply([{id:LIST,label:'Birthday'}]):reply(null);
 }});
 callback('SIGNED_IN',{access_token:'test',user:{id:USER}});await host.settled();
 const adapter=current.rpc;
 assert.equal((await adapter('join_room',{p_token:TOKEN})).data,null);assert.ok(current);
 active=false;assert.equal((await adapter('delete_room',{p_room:ROOM})).error,true);
 assert.equal(current,null);assert.equal(reason,'sessionEnded');
 assert.deepEqual(calls,['session_valid','eligible_lists','join_room','session_valid','delete_room','session_valid']);
 const count=calls.length;await adapter('delete_room',{p_room:ROOM});assert.equal(calls.length,count);host.destroy();
 for(const [status,reason] of [[429,'rateLimited'],[401,'sessionEnded'],[403,undefined],[500,undefined]]){
  const transport=createGiftGroupTransport({endpoint:'http://127.0.0.1:49123/',fetchImpl:async()=>({ok:false,status,json(){throw Error('must not inspect backend messages')}})});
  const result=await transport({accessToken:'fixed',name:'join_room',args:{p_token:TOKEN}});
  assert.equal(result.error,true);assert.equal(result.reason,reason);assert.equal(result.data,null);
 }
});

test('initial rate cap keeps Basic-safe controls and a later old-token check cannot invalidate the next account',async()=>{
 const {bindGiftGroupAccount}=await import('../tools/wishes/reservation-host.mjs');
 let callback,current,reason;
 const deferredCheck=deferred();let delayed=false;
 const auth={onAuthStateChange(fn){callback=fn;return{}},async getUser(token){return {data:{user:{id:token==='new'?id(6):USER,is_anonymous:false,email_confirmed_at:'confirmed'}}}}};
 const host=bindGiftGroupAccount({auth,view:{setSession(next,why){current=next;reason=why;}},request:async ({name,accessToken})=>{
  if(name==='session_valid')return delayed&&accessToken==='old'?deferredCheck.promise:reply(true);
  if(name==='eligible_lists')return accessToken==='old'?{data:null,error:true,reason:'rateLimited'}:reply([]);
  return reply(null);
 }});
 callback('SIGNED_IN',{access_token:'old',user:{id:USER}});await host.settled();
 assert.equal(current.canCreate,false);assert.equal(current.canSearch,true);assert.equal(reason,'rateLimited');
 delayed=true;const oldAdapter=current.rpc,pending=oldAdapter('status',{p_room:ROOM});
 await new Promise(r=>setTimeout(r,0));
 callback('SIGNED_IN',{access_token:'new',user:{id:id(6)}});await host.settled();
 deferredCheck.resolve(reply(false));await pending;assert.equal(current.accountId,id(6));host.destroy();
});
