import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

export function registerSaveSessionTests({tool,prefix,start,end,createController,incoming,empty,reportsStale=true}) {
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
    const notices=[],blocked=[];let uid='A',authHook=()=>{},anonymous=false;
    const auth={getUser:async()=>{await authHook();return {data:{user:{id:uid,is_anonymous:anonymous}},error:null};}};
    const context={
      window:{__toolyaUILocale:locale,toolyaNotice:(...args)=>notices.push(args)},
      supabaseClient:{auth},console:{error(){}},
      [prefix+'CloudReady']:true,[prefix+'CloudController']:first,[prefix+'CloudUserId']:'A',
      [prefix+'CloudBlock']:reason=>{blocked.push(reason);context[prefix+'CloudReady']=false;context[prefix+'CloudController']?.invalidate();}
    };
    const fns=runInNewContext(html.slice(begin,finish)+';'+(tool==='baking'?'persistRecipes':'saveData'),context);
    return {a,b,first,second,notices,blocked,
      switchAccount(){uid='B';context[prefix+'CloudController']=second;context[prefix+'CloudUserId']='B';},
      setAuthHook(hook){authHook=hook;},
      setAnonymous(){anonymous=true;},
      save(payload=incoming,revision,notify){return fns(tool==='baking'?payload.recipes:payload,revision,notify);}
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
      assert.equal(f.notices.length,reportsStale?1:0);if(reportsStale)assert.equal(f.notices[0][0],'error');assert.equal(f.blocked.length,0);
    });
    test(tool+' '+locale+' completed old-account save cannot update the new account UI',async()=>{
      const f=await fixture(locale);f.a.setHook(()=>f.switchAccount());
      assert.equal(await f.save(),false);assert.equal(f.a.writes,1);assert.equal(f.b.writes,0);
      assert.equal(f.notices.length,0);assert.equal(f.blocked.length,0);
    });
    test(tool+' '+locale+' another click during an in-flight write does not invalidate the original save',async()=>{
      const f=await fixture(locale);
      let release,started;
      const writing=new Promise(resolve=>started=resolve);
      const delay=new Promise(resolve=>release=resolve);
      f.a.setHook(()=>{started();return delay;});
      const first=f.save();await writing;
      try{
        assert.equal(await f.save(empty),false);
        assert.equal(f.a.writes,1);assert.deepEqual(f.blocked,[]);
        assert.equal(f.notices.length,1);assert.equal(f.notices[0][0],'error');
      }finally{release();await first;}
      assert.equal(await first,true);assert.equal(f.first.ready,true);assert.deepEqual(f.a.data,incoming);
      assert.equal(f.notices.filter(n=>n[0]==='success').length,1);
    });
    test(tool+' '+locale+' concurrent auth checks allow only one confirmed write',async()=>{
      const f=await fixture(locale);
      let releaseAuth,releaseWrite,startedWrite,authCalls=0;
      const authDelay=new Promise(resolve=>releaseAuth=resolve);
      const writeDelay=new Promise(resolve=>releaseWrite=resolve);
      const writing=new Promise(resolve=>startedWrite=resolve);
      f.setAuthHook(()=>++authCalls===1?authDelay:undefined);
      f.a.setHook(()=>{startedWrite();return writeDelay;});
      const delayed=f.save(empty),active=f.save();await writing;
      try{
        releaseAuth();assert.equal(await delayed,false);
        assert.equal(f.a.writes,1);assert.deepEqual(f.blocked,[]);
      }finally{releaseWrite();await active;}
      assert.equal(await active,true);assert.deepEqual(f.a.data,incoming);
      assert.equal(f.notices.filter(n=>n[0]==='success').length,1);
    });
    test(tool+' '+locale+' unknown write outcome blocks the old session without success or retry',async()=>{
      const f=await fixture(locale);f.a.setHook(()=>{throw Error('response lost after commit')});
      assert.equal(await f.save(),false);assert.equal(f.a.writes,1);assert.deepEqual(f.a.data,incoming);
      assert.equal(f.first.ready,false);assert.deepEqual(f.blocked,['save-unconfirmed']);assert.deepEqual(f.notices,[]);
    });
    test(tool+' '+locale+' an old-account rejection must not block or notify the new account',async()=>{
      const f=await fixture(locale);f.a.setHook(()=>{f.switchAccount();throw Error('response lost after commit')});
      assert.equal(await f.save(),false);assert.equal(f.a.writes,1);assert.equal(f.b.writes,0);
      assert.equal(f.second.ready,true);assert.deepEqual(f.blocked,[]);assert.deepEqual(f.notices,[]);
    });
    test(tool+' '+locale+' invalid or anonymous auth during revision change still blocks the session',async()=>{
      const f=await fixture(locale);f.setAuthHook(async()=>{await f.first.replace(empty);f.setAnonymous();});
      assert.equal(await f.save(),false);assert.equal(f.a.writes,1);assert.equal(f.first.ready,false);
      assert.deepEqual(f.blocked,['save-unconfirmed']);assert.deepEqual(f.notices,[]);
    });
    test(tool+' '+locale+' normal confirmed save retains payload and success',async()=>{
      const f=await fixture(locale);assert.equal(await f.save(),true);
      assert.equal(f.a.writes,1);assert.deepEqual(f.a.data,incoming);assert.equal(f.b.writes,0);
      assert.equal(f.notices.length,1);assert.equal(f.blocked.length,0);
    });
  }
}
