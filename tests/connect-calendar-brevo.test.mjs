import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrevoAlertSender} from '../supabase/functions/_shared/calendar-monitor-brevo.mjs';
import {flushMonitorAlerts} from '../supabase/functions/_shared/calendar-dispatch-monitor.mjs';
const id='12345678-1234-4234-8234-123456789abc';
const job={kind:'missing_dispatch',event_id:id,lease_token:'fixture-lease'};
const config={DASHBOARD_MONITOR_CHANNEL:'brevo',BREVO_API_KEY:'synthetic-not-a-key',ESTATE_MAIL_FROM:'sender@example.invalid',DASHBOARD_MONITOR_EMAIL_TO:'operator@example.invalid'};
const env=k=>config[k];
test('fixed Brevo endpoint, stable UUID, minimal data, receipt required',async()=>{
 const bodies=[];let status=429;let receipt={messageId:'synthetic'};
 const send=async(url,opts)=>{assert.equal(url,'https://api.brevo.com/v3/smtp/email');assert.equal(opts.redirect,'error');assert.equal(opts.headers['api-key'],'synthetic-not-a-key');bodies.push(JSON.parse(opts.body));return Response.json(receipt,{status});};
 const deliver=createBrevoAlertSender(env,send);
 assert.equal(await deliver(job),false);status=201;receipt={};assert.equal(await deliver(job),false);receipt={messageId:'synthetic'};assert.equal(await deliver({...job,privateData:'never-send'}),true);
 assert.equal(bodies.length,3);for(const b of bodies){assert.equal(b.headers.idempotencyKey,id);assert.deepEqual(b.to,[{email:'operator@example.invalid'}]);assert.equal(JSON.stringify(b).includes('never-send'),false);}
 assert.equal(await deliver({...job,kind:'unexpected'}),false);assert.equal(await deliver({...job,event_id:'invalid'}),false);
});
test('queue stays pending on rejection; accepted receipt completes; incomplete config never claims',async()=>{
 const calls=[];let status=503;
 const db={async rpc(name,args){calls.push([name,args]);return {data:name.endsWith('claim')?[job]:true};}};
 const send=async()=>Response.json({messageId:'synthetic'},{status});
 await flushMonitorAlerts({db,env,send,warn:()=>{}});assert.equal(calls.at(-1)[1].p_ok,false);
 status=201;await flushMonitorAlerts({db,env,send,warn:()=>{}});assert.equal(calls.at(-1)[1].p_ok,true);
 const n=calls.length;await flushMonitorAlerts({db,env:k=>k==='BREVO_API_KEY'?undefined:env(k),send,warn:()=>{}});assert.equal(calls.length,n);
});
