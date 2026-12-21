import { test } from 'node:test';
import assert from 'node:assert/strict';
import { confirmCloudReplacement, exportJsonBackup } from '../shared/toolya/cloud-backup.mjs';
import { createCarCloudController, createBudgetCloudController } from '../shared/toolya/cloud-controller.mjs';

function repository(initial) {
  let data = structuredClone(initial), revision = 1, writes = 0;
  return {
    get writes() { return writes; },
    get data() { return structuredClone(data); },
    async read() { return { exists:true, data:structuredClone(data), revision }; },
    async save(next, expected) {
      if (expected !== revision) throw Error('conflict');
      data = structuredClone(next);revision = ++writes + 1;
      return { data:structuredClone(data), revision };
    }
  };
}
test('cancel before backup leaves cloud untouched', async () => {
  const repo = repository({cars:[],events:[],tires:[]});
  const controller = createCarCloudController(repo);await controller.load();
  const result = await confirmCloudReplacement({
    controller,incoming:{cars:[{id:1}],events:[],tires:[]},
    validate:x=>x,confirm:async()=>false,exportBackup:async()=>{throw Error('should not run');}
  });
  assert.equal(result.status,'cancelled');assert.equal(repo.writes,0);
});
test('backup not confirmed prevents overwrite', async () => {
  const repo = repository({entries:[],budgets:{},goals:[]});
  const controller = createBudgetCloudController(repo);await controller.load();
  await assert.rejects(confirmCloudReplacement({
    controller,incoming:{entries:[{id:1}],budgets:{},goals:[]},
    validate:x=>x,confirm:async()=>true,exportBackup:async()=>false
  }),/Sicherung nicht bestätigt/);
  assert.equal(repo.writes,0);
});
test('double consent and confirmed backup allow overwrite', async () => {
  const repo = repository({cars:[],events:[],tires:[]});
  const controller = createCarCloudController(repo);await controller.load();
  let confirmations=0,backups=0;
  const result=await confirmCloudReplacement({
    controller,incoming:{cars:[{id:1}],events:[],tires:[]},
    validate:x=>x,confirm:async()=>{confirmations++;return true;},
    exportBackup:async()=>{backups++;return true;}
  });
  assert.equal(result.status,'confirmed');assert.equal(confirmations,2);
  assert.equal(backups,1);assert.equal(repo.writes,1);
});
test('changing revision during backup aborts import', async () => {
  const repo=repository({cars:[],events:[],tires:[]});
  const controller=createCarCloudController(repo);await controller.load();
  await assert.rejects(confirmCloudReplacement({
    controller,incoming:{cars:[{id:1}],events:[],tires:[]},validate:x=>x,
    confirm:async()=>true,
    exportBackup:async()=>{await controller.replace({cars:[{id:2}],events:[],tires:[]});return true;}
  }),/geändert/);
  assert.equal(repo.writes,1);assert.deepEqual(repo.data.cars,[{id:2}]);
});

test('session invalidation during confirmation blocks cloud import', async () => {
  const repo=repository({cars:[],events:[],tires:[]});
  const controller=createCarCloudController(repo);
  await controller.load();
  let confirmations=0;
  await assert.rejects(confirmCloudReplacement({
    controller,incoming:{cars:[{id:7}],events:[],tires:[]},validate:x=>x,
    confirm:async()=>{
      confirmations++;
      if (confirmations===2) controller.invalidate();
      return true;
    },
    exportBackup:async()=>true
  }),/Cloud-Sitzung/);
  assert.equal(repo.writes,0);
  assert.equal(controller.ready,false);
});

test('logout and reload at identical revision cannot authorize stale backup import', async () => {
  const repo=repository({cars:[],events:[],tires:[]});
  const controller=createCarCloudController(repo);
  await controller.load();
  let confirmations=0;
  await assert.rejects(confirmCloudReplacement({
    controller,incoming:{cars:[{id:9}],events:[],tires:[]},validate:x=>x,
    confirm:async()=>{
      confirmations++;
      if (confirmations===2) {
        controller.invalidate();
        await controller.load();
      }
      return true;
    },
    exportBackup:async()=>true
  }),/Cloud-Sitzung/);
  assert.equal(repo.writes,0);
  assert.equal(controller.ready,true);
  assert.equal(controller.revision,1);
});

test('non-serializable backup is rejected before any consent or write', async () => {
  const repo=repository({cars:[],events:[],tires:[]});
  const controller=createCarCloudController(repo);await controller.load();
  const cyclic={cars:[],events:[],tires:[]};cyclic.self=cyclic;
  let confirmations=0;
  await assert.rejects(confirmCloudReplacement({
    controller,incoming:cyclic,validate:x=>x,
    confirm:async()=>{confirmations++;return true;},
    exportBackup:async()=>true
  }),/gültiges JSON/);
  assert.equal(confirmations,0);
  assert.equal(repo.writes,0);
});

test('invalid backup export never creates a download', () => {
  let created=0;
  const doc={createElement(){created++;throw Error('must not create download');}};
  const cyclic={cars:[]};cyclic.self=cyclic;
  assert.throws(()=>exportJsonBackup(cyclic,'backup.json',doc),/als JSON/);
  assert.throws(()=>exportJsonBackup(null,'backup.json',doc),/gültigen Daten/);
  assert.throws(()=>exportJsonBackup(42,'backup.json',doc),/gültigen Daten/);
  assert.throws(()=>exportJsonBackup([],'backup.json',doc),/gültigen Daten/);
  assert.equal(created,0);
});

// The actual page handlers must bind a file-picker operation to the original
// verified account, including async file reads and module loading.
import fs from 'node:fs';
const carPage=fs.readFileSync(new URL('../tools/car/index.html',import.meta.url),'utf8');
const carImport=carPage.slice(carPage.indexOf('function importBackup(event) {'),carPage.indexOf('</script>',carPage.indexOf('function importBackup(event) {')));
const carSafeImport=carPage.slice(carPage.indexOf('async function toolyaSafeCloudImport(snapshot) {'),carPage.indexOf('function toolyaCloudBlock(',carPage.indexOf('async function toolyaSafeCloudImport(snapshot) {'))).replaceAll('await import(','await loadModule(');
async function carImportFixture({switchAt,lang='en'}={}){
 const initial={cars:[{id:1,name:'synthetic initial'}],events:[],tires:[]},incoming={cars:[{id:2,name:'synthetic imported'}],events:[],tires:[]};
 const repoA=repository(initial),repoB=repository({cars:[{id:3,name:'synthetic other account'}],events:[],tires:[]});
 const a=createCarCloudController(repoA),b=createCarCloudController(repoB);await a.load();await b.load();
 let callback,confirmations=0,backups=0,alerts=[],renders=0,fixture;
 const FileReader=class{readAsText(){callback=()=>this.onload({target:{result:JSON.stringify(incoming)}});}};
 const loadModule=async path=>{if(switchAt==='module'&&path.endsWith('cloud-backup.mjs'))fixture.switchAccount();return path.endsWith('cloud-backup.mjs')?{confirmCloudReplacement,exportJsonBackup(){backups++;}}:{validateCarSnapshot:x=>x};};
 const window={__toolyaUILocale:lang,confirm(){confirmations++;if(switchAt==='confirm'&&confirmations===1)fixture.switchAccount();return true;}};
 const input={value:'synthetic.json',files:[{size:100}]};
 fixture=Function('a','b','loadModule','FileReader','window','alert','loadCarDropdowns','renderApp',`
 let toolyaCloudController=a,toolyaCloudReady=true,toolyaCloudUserId='A';
 ${carSafeImport}\n${carImport}\nreturn {start(input){importBackup({target:input})},switchAccount(){a.invalidate();toolyaCloudController=b;toolyaCloudUserId='B'}};`)(a,b,loadModule,FileReader,window,m=>alerts.push(m),()=>{},()=>renders++);
 fixture.start(input);
 if(switchAt==='file')fixture.switchAccount();
 if(switchAt==='revision')await a.replace({...initial,cars:[{id:4,name:'newer same-account data'}]});
 await callback();
 return {writesA:repoA.writes,writesB:repoB.writes,dataA:repoA.data,dataB:repoB.data,initial,incoming,confirmations,backups,alerts,renders,input};
}
for(const lang of ['de','en']){
 for(const switchAt of ['file','module','confirm','revision'])test(`${lang}: vehicle backup rejects stale ${switchAt} context`,async()=>{
  const r=await carImportFixture({switchAt,lang});
  assert.equal(r.writesA,switchAt==='revision'?1:0);assert.equal(r.writesB,0);assert.equal(r.renders,0);assert.equal(r.input.value,'');
  assert.deepEqual(r.dataB.cars,[{id:3,name:'synthetic other account'}]);
  if(switchAt!=='confirm'){assert.equal(r.confirmations,0);assert.equal(r.backups,0);}
  assert.equal(r.alerts.length,1);
 });
 test(`${lang}: current vehicle backup still restores after confirmed safety download`,async()=>{
  const r=await carImportFixture({lang});assert.equal(r.writesA,1);assert.equal(r.writesB,0);assert.deepEqual(r.dataA,r.incoming);assert.equal(r.backups,1);assert.equal(r.confirmations,3);assert.equal(r.renders,1);assert.equal(r.alerts.length,1);
 });
}
