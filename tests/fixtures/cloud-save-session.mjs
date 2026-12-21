import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

export function registerSaveSessionTests({tool,prefix,start,end,createController,incoming,empty}) {
  async function fixture(locale) {
    const html=await readFile(new URL('../../tools/'+tool+'/index.html',import.meta.url),'utf8');
    const begin=html.indexOf(start),finish=html.indexOf(end,begin);
    assert.ok(begin>=0&&finish>begin);
    const repo=()=>{let row=structuredClone(empty),revision=1,writes=0,hook=()=>{};return {
      get writes(){return writes;},get data(){return structuredClone(row);},setHook(fn){hook=fn;},
      read:async()=>({exists:true,data:structuredClone(row),revision}),
      save:async(data,expected)=>{assert.equal(expected,revision);writes++;row=structuredClone(data);revision++;await hook();return {data:structuredClone(row),revision};}
    };};
    const a=repo(),b=repo(),first=createController(a),second=createController(b);
    await first.load();await second.load();
    const notices=[],blocked=[];let uid='A',authHook=()=>{};
    const auth={getUser:async()=>{await authHook();return {data:{user:{id:uid,is_anonymous:false}},error:null};}};
    const context={
      window:{__toolyaUILocale:locale,toolyaNotice:(...args)=>notices.push(args)},
      supabaseClient:{auth},console:{error(){}},
      [prefix+'CloudReady']:true,[prefix+'CloudController']:first,[prefix+'CloudUserId']:'A',
      [prefix+'CloudBlock']:reason=>blocked.push(reason)
    };
    const fns=runInNewContext(html.slice(begin,finish)+';'+(tool==='baking'?'persistRecipes':'saveData'),context);
    return {a,b,first,second,notices,blocked,
      switchAccount(){uid='B';context[prefix+'CloudController']=second;context[prefix+'CloudUserId']='B';},
      setAuthHook(hook){authHook=hook;},
      save(){return fns(tool==='baking'?incoming.recipes:incoming);}
    };
  }
  for(const locale of ['de','en']){
    test(tool+' '+locale+' save does not follow a switched account during auth',async()=>{
      const f=await fixture(locale);f.setAuthHook(()=>f.switchAccount());
      assert.equal(await f.save(),false);assert.equal(f.a.writes,0);assert.equal(f.b.writes,0);
      assert.equal(f.notices.length,0);assert.equal(f.blocked.length,0);
    });
    test(tool+' '+locale+' save rejects same-controller relogin at same revision',async()=>{
      const f=await fixture(locale);f.setAuthHook(async()=>{f.first.invalidate();await f.first.load();});
      assert.equal(await f.save(),false);assert.equal(f.a.writes,0);assert.equal(f.notices.length,0);assert.equal(f.blocked.length,0);
    });
    test(tool+' '+locale+' save does not overwrite newer confirmed revision during auth',async()=>{
      const f=await fixture(locale);f.setAuthHook(()=>f.first.replace(empty));
      assert.equal(await f.save(),false);assert.equal(f.a.writes,1);assert.deepEqual(f.a.data,empty);
      assert.equal(f.notices.length,1);assert.equal(f.notices[0][0],'error');assert.equal(f.blocked.length,0);
    });
    test(tool+' '+locale+' completed old-account save cannot update the new account UI',async()=>{
      const f=await fixture(locale);f.a.setHook(()=>f.switchAccount());
      assert.equal(await f.save(),false);assert.equal(f.a.writes,1);assert.equal(f.b.writes,0);
      assert.equal(f.notices.length,0);assert.equal(f.blocked.length,0);
    });
    test(tool+' '+locale+' normal confirmed save retains payload and success',async()=>{
      const f=await fixture(locale);assert.equal(await f.save(),true);
      assert.equal(f.a.writes,1);assert.deepEqual(f.a.data,incoming);assert.equal(f.b.writes,0);
      assert.equal(f.notices.length,1);assert.equal(f.blocked.length,0);
    });
  }
}
