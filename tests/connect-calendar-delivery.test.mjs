import test from 'node:test';
import assert from 'node:assert/strict';
import {createCalendarHandler} from '../supabase/functions/_shared/calendar-feed-handler.mjs';
import {createPushHandler} from '../supabase/functions/_shared/calendar-push-handler.mjs';
import {safeSubscription,tokenHash,newToken} from '../supabase/functions/_shared/calendar-delivery.mjs';
const a='owner-a',b='owner-b',now=new Date().toISOString();
const endpoint='https://fcm.googleapis.com/fcm/send/fixture';
const keys={p256dh:'B'+'A'.repeat(86),auth:'A'.repeat(22)};
function fakeDb(){
 const tables={user_data:[],wishlist_occasions:[],wishlist_gift_tasks:[],wg_spaces:[],dashboard_calendar_feeds:[],dashboard_reminders:[{id:'a',user_id:a,title:'private A',due_at:now,completed:false,deleted_at:null},{id:'b',user_id:b,title:'private B',due_at:now,completed:false,deleted_at:null}],dashboard_push_subscriptions:[],dashboard_push_deliveries:[],dashboard_push_queue:[]};
 let cursor=null;let clock=Date.now();const db={tables,advance(ms){clock+=ms;},async rpc(name,args={}){const q=tables.dashboard_push_queue;const sub=tables.dashboard_push_subscriptions.find(s=>s.id===args.p_subscription);const add=(id,due,kind)=>{if(q.some(j=>j.subscription_id===sub.id&&j.event_id===id&&Date.parse(j.due_at)===Date.parse(due)))return 0;q.push({id:q.length+1,subscription_id:sub.id,event_id:id,due_at:due,source_kind:kind,state:'pending',attempts:0,available_at:clock});return 1;};let data=0;switch(name){case 'dashboard_push_cleanup':break;case 'dashboard_push_scan_cursor':data=cursor;break;case 'dashboard_push_advance_cursor':data=cursor===args.p_expected;if(data)cursor=args.p_next;break;case 'dashboard_push_enqueue_own':if(sub)for(const row of tables.dashboard_reminders.filter(r=>r.user_id===sub.user_id&&!r.completed&&!r.deleted_at))data+=add(row.id,row.due_at,'own');break;case 'dashboard_push_enqueue_connected':if(sub&&sub.user_id===args.p_owner&&JSON.stringify(sub.sources)===JSON.stringify(args.p_sources))for(const e of args.p_events)data+=add(e.event_id,e.due_at,'connected');break;case 'dashboard_push_claim':data=q.filter(j=>j.state==='pending'&&j.available_at<=clock).slice(0,args.p_limit);for(const j of data){j.state='leased';j.attempts++;j.lease_token='lease-'+j.id+'-'+j.attempts;j.lease_until=new Date(Date.now()+600000).toISOString();}data=structuredClone(data);break;case 'dashboard_push_finish':{const j=q.find(j=>j.id===args.p_id&&j.lease_token===args.p_token&&j.state==='leased');data=!!j;if(j){j.state=args.p_outcome==='retry'&&j.attempts<5?'pending':args.p_outcome==='sent'?'sent':'dead';j.available_at=clock+120000;}break;}default:throw Error(name);}return {data,error:null};},auth:{getUser:async token=>({data:{user:[a,b].includes(token)?{id:token,email_confirmed_at:now}:null}})},from(name){
  let filters=[],op='select',value,limit=Infinity;
  const q={select(){return q},eq(k,v){filters.push(r=>r[k]===v);return q},is(k,v){return q.eq(k,v)},gt(k,v){filters.push(r=>r[k]>v);return q},lte(k,v){filters.push(r=>r[k]<=v);return q},order(){return q},limit(n){limit=n;return q},insert(v){op='insert';value=v;return q},upsert(v){op='upsert';value=v;return q},update(v){op='update';value=v;return q},delete(){op='delete';return q},maybeSingle(){return Promise.resolve(execute()).then(r=>({...r,data:r.data?.[0]||null}))},then(ok,err){return Promise.resolve().then(execute).then(ok,err)}};
  function execute(){const rows=tables[name],match=r=>filters.every(f=>f(r));if(op==='select')return {data:rows.filter(match).slice(0,limit),error:null};if(op==='delete'){tables[name]=rows.filter(r=>!match(r));return {error:null}}if(op==='update'){rows.filter(match).forEach(r=>Object.assign(r,value));return {error:null}}if(op==='upsert'){tables[name]=rows.filter(r=>r.user_id!==value.user_id);tables[name].push(value);return {error:null}}if(name==='dashboard_push_deliveries'&&rows.some(r=>r.subscription_id===value.subscription_id&&r.reminder_id===value.reminder_id&&r.due_at===value.due_at))return {error:{code:'23505'}};rows.push({id:'s'+rows.length,...value});return {error:null};}return q;
 }};return db;
}
const post=(action,owner=a,extra={})=>new Request('https://fixture.invalid',{method:'POST',headers:{Origin:'https://toolya.app',Authorization:'Bearer '+owner},body:JSON.stringify({action,...extra})});
const get=token=>new Request('https://fixture.invalid?token='+token);
test('real feed handler rotates, revokes and isolates owners',async()=>{
 const db=fakeDb(),handler=createCalendarHandler({db,env:()=>undefined});
 const first=(await (await handler(post('rotate'))).json()).token;
 assert.equal(db.tables.dashboard_calendar_feeds[0].token_hash,await tokenHash(first));
 assert.notEqual(db.tables.dashboard_calendar_feeds[0].token_hash,first);
 const response=await handler(get(first));assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);
 const ics=await response.text();assert.match(ics,/private A/);assert.doesNotMatch(ics,/private B/);
 await handler(post('revoke',b));assert.equal((await handler(get(first))).status,200);
 const next=(await (await handler(post('rotate'))).json()).token;assert.notEqual(first,next);
 assert.equal((await handler(get(first))).status,404);await handler(post('revoke'));assert.equal((await handler(get(next))).status,404);
 assert.equal((await handler(post('rotate','invalid'))).status,401);
});
test('push endpoint validation rejects untrusted hosts and malformed keys',()=>{
 assert.ok(safeSubscription({endpoint,keys}));
 for(const bad of ['http://fcm.googleapis.com/a','https://fcm.googleapis.com.evil.test/a','https://127.0.0.1/a','https://fcm.googleapis.com:444/a','https://x@fcm.googleapis.com/a','https://fcm.googleapis.com/a#x'])assert.equal(safeSubscription({endpoint:bad,keys}),null,bad);
 assert.equal(safeSubscription({endpoint,keys:{...keys,auth:'x'}}),null);
 assert.notEqual(newToken(),newToken());
});
test('real handlers reject endpoint takeover and deduplicate scheduled delivery',async()=>{
 const db=fakeDb(),handler=createCalendarHandler({db,env:()=>undefined});
 assert.equal((await handler(post('push-register',a,{subscription:{endpoint,keys}}))).status,200);
 assert.equal((await handler(post('push-register',b,{subscription:{endpoint,keys}}))).status,409);
 await handler(post('push-revoke',b,{endpoint}));assert.equal(db.tables.dashboard_push_subscriptions.length,1);
 const secret='x'.repeat(32),calls=[];
 const dispatch=createPushHandler({db,env:k=>k==='DASHBOARD_PUSH_JOB_SECRET'?secret:'fixture',webpush:{setVapidDetails(){},sendNotification:async(s,p)=>calls.push(JSON.parse(p))}});
 const request=token=>new Request('https://fixture.invalid',{method:'POST',headers:{Authorization:'Bearer '+token}});
 assert.equal((await dispatch(request('wrong'))).status,403);
 assert.equal((await dispatch(request(secret))).status,200);
 assert.equal((await dispatch(request(secret))).status,200);
 assert.equal(calls.length,1);assert.deepEqual(calls[0],{kind:'toolya-reminder',locale:'de'});
 await handler(post('push-revoke',a,{endpoint}));assert.equal(db.tables.dashboard_push_subscriptions.length,0);
});

test('explicit consent exports annual occasions only for the owner and never estate data',async()=>{
 const db=fakeDb(),handler=createCalendarHandler({db,env:()=>undefined});
 const id='12345678-1234-4234-8234-123456789abc';
 db.tables.wishlist_occasions.push({id,user_id:a,title:'Leap birthday',occasion_date:'2024-02-29',repeats_yearly:true},{id,user_id:b,title:'Foreign secret',occasion_date:'2024-02-29',repeats_yearly:true});
 db.tables.user_data.push({user_id:a,tool:'digitaler-nachlass',data:{secret:'VAULT_SECRET'}});
 const base=(await(await handler(post('rotate'))).json()).token;
 assert.doesNotMatch(await(await handler(get(base))).text(),/Leap birthday/);
 const token=(await(await handler(post('rotate',a,{sources:['wishes','estate','digitaler-nachlass'],locale:'en'}))).json()).token;
 assert.deepEqual(db.tables.dashboard_calendar_feeds[0].sources,['wishes']);
 const ics=await(await handler(get(token))).text();
 assert.match(ics,/Occasion · Leap birthday/);assert.match(ics,/RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1/);
 assert.doesNotMatch(ics,/Foreign secret|VAULT_SECRET/);
 assert.equal((await handler(get(base))).status,404);
});
test('connected push requires explicit consent and deduplicates recurring occasions',async()=>{
 const db=fakeDb(),handler=createCalendarHandler({db,env:()=>undefined});
 db.tables.dashboard_reminders=[];
 const day=new Date(Date.now()-86400000).toISOString().slice(0,10);
 const today=new Date().toISOString().slice(0,10);
 const date=new Date().getUTCHours()>=9?today:day;
 db.tables.wishlist_occasions.push({id:'12345678-1234-4234-8234-123456789abc',user_id:a,title:'Private occasion',occasion_date:date,repeats_yearly:true},{id:'22345678-1234-4234-8234-123456789abc',user_id:b,title:'Foreign occasion',occasion_date:date});
 const secret='x'.repeat(32),calls=[];
 const dispatch=createPushHandler({db,env:k=>k==='DASHBOARD_PUSH_JOB_SECRET'?secret:'fixture',webpush:{setVapidDetails(){},sendNotification:async(s,p)=>calls.push(JSON.parse(p))}});
 const request=()=>new Request('https://fixture.invalid',{method:'POST',headers:{Authorization:'Bearer '+secret}});
 await handler(post('push-register',a,{subscription:{endpoint,keys}}));
 await dispatch(request());assert.equal(calls.length,0);
 await handler(post('push-register',a,{subscription:{endpoint,keys},sources:['wishes','estate','parking']}));
 assert.deepEqual(db.tables.dashboard_push_subscriptions[0].sources,['wishes']);
 assert.equal((await dispatch(request())).status,200);
 assert.equal((await dispatch(request())).status,200);
 assert.equal(calls.length,1);assert.deepEqual(calls[0],{kind:'toolya-reminder',locale:'de'});
 await handler(post('push-register',a,{subscription:{endpoint,keys},sources:[]}));
 db.tables.dashboard_push_deliveries=[];await dispatch(request());assert.equal(calls.length,1);
});

test('queue drains more than one batch and concurrent invocations do not duplicate sends',async()=>{
 const db=fakeDb(),handler=createCalendarHandler({db,env:()=>undefined});
 db.tables.dashboard_reminders=Array.from({length:145},(_,i)=>({id:'load-'+i,user_id:a,title:'fixture',due_at:now,completed:false,deleted_at:null}));
 await handler(post('push-register',a,{subscription:{endpoint,keys}}));
 let sent=0;const secret='x'.repeat(32);
 const dispatch=createPushHandler({db,env:k=>k==='DASHBOARD_PUSH_JOB_SECRET'?secret:'fixture',webpush:{setVapidDetails(){},sendNotification:async()=>{sent++;}}});
 const request=()=>new Request('https://fixture.invalid',{method:'POST',headers:{Authorization:'Bearer '+secret}});
 for(let i=0;i<8;i++)await Promise.all([dispatch(request()),dispatch(request())]);
 assert.equal(sent,145);assert.equal(db.tables.dashboard_push_queue.filter(j=>j.state==='sent').length,145);
});
test('only explicit throttling is retried; ambiguous provider failure is terminal',async()=>{
 const db=fakeDb(),handler=createCalendarHandler({db,env:()=>undefined});
 await handler(post('push-register',a,{subscription:{endpoint,keys}}));
 const secret='x'.repeat(32);let calls=0;
 const dispatch=createPushHandler({db,env:k=>k==='DASHBOARD_PUSH_JOB_SECRET'?secret:'fixture',webpush:{setVapidDetails(){},sendNotification:async()=>{calls++;if(calls===1)throw {statusCode:429};throw Error('unknown outcome');}}});
 const request=()=>new Request('https://fixture.invalid',{method:'POST',headers:{Authorization:'Bearer '+secret}});
 await dispatch(request());await dispatch(request());assert.equal(calls,1);
 db.advance(121000);await dispatch(request());assert.equal(calls,2);
 db.advance(121000);await dispatch(request());assert.equal(calls,2);
 assert.equal(db.tables.dashboard_push_queue[0].state,'dead');
});

test('staging origin is exact, production is not implicitly allowed, malformed settings fail closed',async()=>{
 const staging='https://calendar-preview.example.invalid';
 const req=(origin,method='POST')=>new Request('https://fixture.invalid',{method,headers:{...(origin===null?{}:{Origin:origin}),Authorization:'Bearer '+a},...(method==='POST'?{body:JSON.stringify({action:'rotate'})}:{})});
 const db=fakeDb(),handler=createCalendarHandler({db,env:k=>k==='DASHBOARD_ALLOWED_ORIGIN'?staging:undefined});
 const allowed=await handler(req(staging,'OPTIONS'));
 assert.equal(allowed.status,204);assert.equal(allowed.headers.get('Access-Control-Allow-Origin'),staging);
 for(const origin of ['https://toolya.app',staging+'.evil.invalid','null',null])assert.equal((await handler(req(origin))).status,403);
 assert.equal((await handler(req(staging))).status,200);
 for(const invalid of ['*','http://preview.example.invalid','https://preview.example.invalid/path','https://preview.example.invalid/','https://user@preview.example.invalid','']){
  const broken=createCalendarHandler({db,env:()=>invalid});
  const response=await broken(req(null,'OPTIONS'));assert.equal(response.status,403);assert.equal(response.headers.get('Access-Control-Allow-Origin'),null);
  assert.equal((await broken(req(staging))).status,403);
 }
});
