import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

// Exercise actual page handlers, with two real cloud controllers and synthetic repositories.
// No network or browser storage; file reading, auth and save completion are controlled.
export function registerImportSessionTests({tool,prefix,createController,incoming,empty}) {
  const blockName=prefix+'CloudBlock';
  const readyName=prefix+'CloudReady', controllerName=prefix+'CloudController', userName=prefix+'CloudUserId';
  async function fixture(locale) {
    const html=await readFile(new URL('../../tools/'+tool+'/index.html',import.meta.url),'utf8');
    const start=html.indexOf(tool==='moving'?'let movingSaveInProgress = false;':'async function saveData(data)');
    const end=html.indexOf(tool==='moving'?'function checkDeepLink()':tool==='meters'?'function loadTarifs()':'async function petImage(',start);
    const importStart=html.indexOf(tool==='moving'?'function importBackup(event)':'async function importBackup(event)');
    const importEnd=html.indexOf(tool==='moving'?'let scannerOpening = false;':tool==='meters'?'async function exportPDF()':'</script>',importStart);
    assert.ok(start>=0&&end>start&&importStart>=0&&importEnd>importStart);
    const repo=()=>{let row=structuredClone(empty),revision=1,writes=0,responseHook=()=>{};return {
      setResponseHook(hook){responseHook=hook;},
      get writes(){return writes;},get data(){return structuredClone(row);},
      read:async()=>({exists:true,data:structuredClone(row),revision}),
      save:async(data,expected)=>{assert.equal(expected,revision);writes++;row=structuredClone(data);const result={data:structuredClone(row),revision:++revision};await responseHook();return result;}
    };};
    const a=repo(),b=repo(),first=createController(a),second=createController(b);
    await first.load();await second.load();
    const alerts=[],notices=[],blocked=[],confirmed=[],rendered=[];
    let authId='A',authHook=()=>{},reader;
    const auth={getUser:async()=>{await authHook();return {data:{user:{id:authId,is_anonymous:false}},error:null};}};
    const context={
      window:{__toolyaUILocale:locale,toolyaNotice:(...args)=>notices.push(args),supabaseClient:{auth}},
      supabaseClient:{auth},console:{error(){}},Event,document:{dispatchEvent(){}},
      [readyName]:true,[controllerName]:first,[userName]:'A',
      [blockName]:reason=>blocked.push(reason),
      getData:()=>context[controllerName].snapshot(),
      exportBackup:()=>{},loadLocationsDropdown(){},loadPetDropdowns(){},loadTarifs(){},
      renderApp:()=>rendered.push(true),renderInventory:()=>rendered.push(true),
      alert:message=>alerts.push(message),confirm:message=>{confirmed.push(message);return true;},
      FileReader:class{constructor(){reader=this;}readAsText(){}}
    };
    const fns=runInNewContext(html.slice(start,end)+';'+html.slice(importStart,importEnd)+';({importBackup,saveData})',context);
    return {a,b,first,second,alerts,notices,blocked,confirmed,rendered,
      switchAccount(){authId='B';context[controllerName]=second;context[userName]='B';},
      setAuthHook(hook){authHook=hook;},
      async begin(){await fns.importBackup({target:{files:[{size:200}],value:'backup.json'}});assert.ok(reader);},
      finish:()=>reader.onload({target:{result:JSON.stringify(incoming)}}),
      save:()=>fns.saveData(incoming)
    };
  }
  for(const locale of ['de','en']){
    test(tool+' '+locale+' import rejects switched account during file read',async()=>{
      const f=await fixture(locale);await f.begin();f.switchAccount();await f.finish();
      assert.equal(f.a.writes,0);assert.equal(f.b.writes,0);
      assert.equal(f.notices.length,0);assert.equal(f.rendered.length,0);assert.equal(f.confirmed.length,0);
      assert.deepEqual(f.b.data,empty);
    });
    test(tool+' '+locale+' import rejects same-account revision changed during file read',async()=>{
      const f=await fixture(locale);await f.begin();await f.first.replace(empty);await f.finish();
      assert.equal(f.a.writes,1);assert.equal(f.b.writes,0);assert.deepEqual(f.a.data,empty);
      assert.equal(f.notices.length,0);assert.equal(f.confirmed.length,0);
    });
    test(tool+' '+locale+' import rejects same-controller relogin at same revision',async()=>{
      const f=await fixture(locale);await f.begin();f.first.invalidate();await f.first.load();await f.finish();
      assert.equal(f.a.writes,0);assert.equal(f.notices.length,0);assert.equal(f.confirmed.length,0);
    });
    test(tool+' '+locale+' import rejects switched account during auth verification',async()=>{
      const f=await fixture(locale);await f.begin();f.setAuthHook(()=>f.switchAccount());await f.finish();
      assert.equal(f.a.writes,0);assert.equal(f.b.writes,0);assert.equal(f.notices.length,0);
      assert.equal(f.blocked.length,0,'must not block newly loaded account');
    });
    test(tool+' '+locale+' import rejects revision changed during auth verification',async()=>{
      const f=await fixture(locale);await f.begin();f.setAuthHook(()=>f.first.replace(empty));await f.finish();
      assert.equal(f.a.writes,1);assert.deepEqual(f.a.data,empty);assert.equal(f.notices.length,0);
      assert.equal(f.blocked.length,0,'must not invalidate newer confirmed data');
    });
    test(tool+' '+locale+' delayed response from original account never confirms in the new account',async()=>{
      const f=await fixture(locale);await f.begin();
      f.a.setResponseHook(()=>f.switchAccount());
      await f.finish();
      assert.equal(f.a.writes,1,'already initiated write can finish only in the original repository');
      assert.deepEqual(f.a.data,incoming);
      assert.equal(f.b.writes,0);assert.deepEqual(f.b.data,empty);
      assert.equal(f.notices.length,0);assert.equal(f.rendered.length,0);assert.equal(f.blocked.length,0);
      assert.equal(f.alerts.length,0,'no old-session success or misleading retry prompt');
    });
    test(tool+' '+locale+' uncertain write response blocks instead of asking the user to retry the import',async()=>{
      const f=await fixture(locale);await f.begin();
      f.a.setResponseHook(()=>{throw Error('response lost after mock persistence')});
      await f.finish();
      assert.equal(f.a.writes,1);assert.deepEqual(f.a.data,incoming);
      assert.equal(f.b.writes,0);assert.equal(f.first.ready,false);
      assert.deepEqual(f.blocked,['save-unconfirmed']);
      assert.equal(f.notices.length,0);assert.equal(f.rendered.length,0);
      assert.equal(f.alerts.length,0,'unknown outcome must not suggest retrying the import');
    });
    test(tool+' '+locale+' same-session import writes once and confirms success',async()=>{
      const f=await fixture(locale);await f.begin();await f.finish();
      assert.equal(f.a.writes,1);assert.equal(f.b.writes,0);assert.deepEqual(f.a.data,incoming);
      assert.equal(f.notices.length,1);assert.equal(f.rendered.length,1);assert.ok(f.confirmed.length);
    });
  }
}
