import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../tools/wishes/collection.mjs',import.meta.url),'utf8');
function fixture(initial='available'){
 const start=source.indexOf("button.addEventListener('click',async()=>{if(button.disabled"),end=source.indexOf('\n   body.append(state,button)',start);
 assert.ok(start>=0&&end>start);
 let handler,resolve,reject,renders=0;
 const pending=new Promise((a,b)=>{resolve=a;reject=b}),calls=[];
 const button={disabled:false,addEventListener(_,fn){handler=fn}},card={isConnected:true},state={textContent:''},wish={id:'fixture'};
 const api=new Function('button','card','state','wish','db','show','initial','let current=initial;'+source.slice(start,end)+';return ()=>current')(button,card,state,wish,{rpc:(name,payload)=>{calls.push({name,payload});return pending}},()=>renders++,initial);
 return {button,card,state,calls,resolve,reject,current:api,click:()=>handler(),renders:()=>renders};
}
test('collection reserve rejects duplicate clicks and uses confirmed status',async()=>{
 const f=fixture(),p=f.click();await f.click();assert.equal(f.calls.length,1);assert.deepEqual(f.calls[0],{name:'wishlist_reserve_wish',payload:{p_wish_id:'fixture'}});f.resolve({data:'reserved_by_you',error:null});await p;assert.equal(f.current(),'reserved_by_you');assert.equal(f.button.disabled,false);
});
test('collection rejected request preserves status and unlocks',async()=>{
 const f=fixture(),p=f.click();f.reject(Error('offline'));await p;assert.equal(f.current(),'available');assert.equal(f.renders(),0);assert.equal(f.button.disabled,false);assert.equal(f.state.textContent,'Aktion fehlgeschlagen. Bitte erneut versuchen.');
});
test('collection cancellation requires valid response',async()=>{
 const f=fixture('reserved_by_you'),p=f.click();f.resolve({data:null,error:null});await p;assert.equal(f.current(),'reserved_by_you');assert.equal(f.button.disabled,false);
 const g=fixture('reserved_by_you'),q=g.click();g.resolve({data:true,error:null});await q;assert.equal(g.current(),'available');
});
test('collection blocks detached or unavailable card',async()=>{
 const f=fixture();f.card.isConnected=false;await f.click();assert.equal(f.calls.length,0);const g=fixture('unknown');await g.click();assert.equal(g.calls.length,0);
});

test('collection reserve rejects an unexpected available response',async()=>{
 const f=fixture(),p=f.click();f.resolve({data:'available',error:null});await p;assert.equal(f.current(),'available');assert.equal(f.renders(),0);assert.equal(f.button.disabled,false);assert.equal(f.state.textContent,'Aktion fehlgeschlagen. Bitte erneut versuchen.');
});
test('collection cancellation accepts false as already absent for current owner',async()=>{
 const f=fixture('reserved_by_you'),p=f.click();f.resolve({data:false,error:null});await p;assert.equal(f.current(),'available');assert.equal(f.button.disabled,false);
});
