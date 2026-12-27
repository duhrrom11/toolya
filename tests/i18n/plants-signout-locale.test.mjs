import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const tools=['baking','budget','car','housemates','loans','meters','moving','parking','pet-health','plants'];
for(const tool of tools)test(tool+' sign-out errors follow the locale and never show provider text',()=>{
 const html=readFileSync(new URL('../../tools/'+tool+'/index.html',import.meta.url),'utf8');
 const expressions=[...html.matchAll(/return alert\((window\.__toolyaUILocale === 'en' \? 'Sign-out failed\. Try again\.' : 'Abmeldung fehlgeschlagen\. Bitte versuche es erneut\.')\);/g)].map(m=>m[1]);
 assert.equal(expressions.length,1);
 for(const [locale,expected] of [['en','Sign-out failed. Try again.'],['de','Abmeldung fehlgeschlagen. Bitte versuche es erneut.']])
  assert.equal(runInNewContext(expressions[0],{window:{__toolyaUILocale:locale}}),expected);
 assert.doesNotMatch(html,/(?:Sign-out failed|Abmeldung fehlgeschlagen): /);
});
test('housemates keeps the shared household cache when sign-out fails and clears it only after success',async()=>{
 const html=readFileSync(new URL('../../tools/housemates/index.html',import.meta.url),'utf8');
 const start=html.indexOf('async function supabaseLogout()'),end=html.indexOf('async function checkUserSession()',start);
 assert.ok(start>0&&end>start);
 for(const [outcome,dirty] of [['reject',false],['throw',false],['success',true],['success',false]]){
  const removed=[],alerts=[];let calls=0,reloads=0;
  const context={wgBinId:'fixture',isSecureWgId:()=>true,secureWgSaving:Promise.resolve(),secureWgDirty:dirty,alert:text=>alerts.push(text),checkUserSession(){},
   localStorage:{removeItem:key=>removed.push(key)},window:{__toolyaUILocale:'de',location:{reload(){reloads++}}},
   supabaseClient:{auth:{async signOut(){calls++;if(outcome==='throw')throw Error('SYNTHETIC');return {error:outcome==='reject'?{message:'SYNTHETIC'}:null}}}}};
  runInNewContext(html.slice(start,end),context);await runInNewContext('supabaseLogout()',context);
  const done=outcome==='success'&&!dirty;
  assert.equal(calls,dirty?0:1);assert.equal(removed.length>0,done);assert.equal(reloads,done?1:0);assert.equal(alerts.length,done?0:1);
  assert.ok(alerts.every(text=>!text.includes('SYNTHETIC')));
 }
});
