import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const flush=()=>new Promise(r=>setImmediate(r));
function fixture(lang){
 const source=readFileSync(new URL('../../'+(lang==='en'?'en/':'')+'index.html',import.meta.url),'utf8');
 const start=source.indexOf(source.includes('let globalBackupImportInProgress = false;')?'let globalBackupImportInProgress = false;':'async function importGlobalBackup(');
 const end=source.indexOf('window.openSettings = openSettings;',start);
 assert.ok(start>=0&&end>start);
 const readers=[],writes=[],alerts=[],map=new Map();let resolvePassword,accept=true,refreshes=0;let failConstructor=false;
 const c={FileReader:class{constructor(){if(failConstructor){failConstructor=false;throw Error('fixture constructor failure');}readers.push(this);}readAsText(file){this.file=file;if(file.throwRead)throw Error('fixture read failure');}},
  localStorage:{getItem:k=>map.get(k)??null,setItem:(k,v)=>{writes.push([k,v]);map.set(k,v)},removeItem:k=>map.delete(k)},
  isHelferleinBackupKey:k=>k==='hub_favorites',initFavorites:()=>refreshes++,alert:m=>alerts.push(m),confirm:()=>accept,
  crypto:{subtle:{}},requestBackupPassword:()=>new Promise(r=>resolvePassword=r),console};
 const api=runInNewContext(source.slice(start,end)+'\n({load:importGlobalBackup})',c);
 const input=(name='fixture.json',throwRead=false)=>({files:[{name,size:100,throwRead}],value:name,disabled:false});
 const payload=value=>JSON.stringify({app:'Toolya',version:'2.0',created:'2026-12-21T00:00:00Z',localStorage:{hub_favorites:value}});
 const encrypted=JSON.stringify({app:'Toolya',format:'encrypted-backup-v1',kdf:'PBKDF2-SHA256',cipher:'AES-256-GCM',iterations:600000});
 return {api,readers,writes,alerts,input,payload,encrypted,failNextConstructor:()=>failConstructor=true,resolvePassword:v=>resolvePassword(v),deny:()=>accept=false,refreshes:()=>refreshes,
  complete:(i,result)=>readers[i].onload({target:{result}})};
}
for(const lang of ['de','en']){
 test(lang+' ignores a second restore while reading and allows a later new restore',async()=>{
  const f=fixture(lang),first=f.input(),second=f.input();await f.api.load({target:first});await f.api.load({target:second});
  assert.equal(f.readers.length,1);assert.equal(first.disabled,true);await f.complete(0,f.payload('first'));assert.deepEqual(f.writes,[['hub_favorites','first']]);assert.equal(first.disabled,false);
  await f.api.load({target:second});await f.complete(1,f.payload('second'));assert.deepEqual(f.writes,[['hub_favorites','first'],['hub_favorites','second']]);assert.equal(second.disabled,false);
 });
 test(lang+' keeps restore locked during password prompt; cancellation releases it',async()=>{
  const f=fixture(lang),first=f.input(),second=f.input();await f.api.load({target:first});const work=f.complete(0,f.encrypted);await flush();
  await f.api.load({target:second});assert.equal(f.readers.length,1);assert.equal(f.writes.length,0);f.resolvePassword(null);await work;assert.equal(first.disabled,false);
  await f.api.load({target:second});await f.complete(1,f.payload('new'));assert.deepEqual(f.writes,[['hub_favorites','new']]);
 });
 for(const failure of ['parse','reject','error','abort','throw']){
  test(lang+' releases input after '+failure+' without writing',async()=>{
   const f=fixture(lang),first=f.input('fixture.json',failure==='throw');await f.api.load({target:first});
   if(failure==='parse')await f.complete(0,'invalid');
   if(failure==='reject'){f.deny();await f.complete(0,f.payload('rejected'));}
   if(failure==='error')f.readers[0].onerror();
   if(failure==='abort')f.readers[0].onabort?.();
   assert.equal(first.disabled,false);assert.equal(f.writes.length,0);
   const second=f.input();await f.api.load({target:second});assert.equal(f.readers.length,2);
   if(failure==='error'||failure==='abort'||failure==='throw'){
    await f.complete(0,f.payload('obsolete'));assert.equal(f.writes.length,0);assert.equal(second.disabled,true);
   }
   await f.complete(1,'invalid');assert.equal(second.disabled,false);
  });
 }
}

for(const lang of ['de','en']) test(lang+' releases lock when FileReader construction fails',async()=>{
 const f=fixture(lang),first=f.input(),second=f.input();f.failNextConstructor();await f.api.load({target:first});
 assert.equal(first.disabled,false);assert.equal(f.readers.length,0);assert.equal(f.writes.length,0);assert.equal(f.alerts.length,1);
 await f.api.load({target:second});assert.equal(f.readers.length,1);await f.complete(0,f.payload('new'));assert.deepEqual(f.writes,[['hub_favorites','new']]);assert.equal(second.disabled,false);
});
