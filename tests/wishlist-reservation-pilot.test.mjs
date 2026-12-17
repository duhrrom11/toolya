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
