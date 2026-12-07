import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {wishesText} from '../../shared/toolya/i18n/wishes-copy.mjs';
const source=readFileSync(new URL('../../tools/wishes/my-reservations.mjs',import.meta.url),'utf8');
function fixture(accept=true){
 const start=source.indexOf(" cancel.addEventListener('click',async()=>"),end=source.indexOf('\n controls.append(cancel)',start);
 assert.ok(start>=0&&end>start);
 let handler,resolve,reject,renders=0,lang='de';
 const row={wish_id:'fixture'},cancel={disabled:false,addEventListener(_,fn){handler=fn}},article={isConnected:true},status={textContent:''},calls=[],dialogs=[];
 const pending=new Promise((a,b)=>{resolve=a;reject=b});
 const api=new Function('cancel','article','row','confirm','db','$','render',"let user={id:'fixture'},loading=false,rows=[row];const pendingCancellations=new Set();"+source.slice(start,end)+";return {rows:()=>rows,busy:()=>pendingCancellations.size,setUser:v=>user=v,setLoading:v=>loading=v}")(cancel,article,row,m=>{dialogs.push(wishesText(m,lang));return accept},{rpc:(name,payload)=>{calls.push({name,payload});return pending}},()=>status,()=>renders++);
 return {...api,cancel,article,status,calls,dialogs,resolve,reject,click:()=>handler(),renders:()=>renders,setLang:l=>lang=l};
}
test('reservation cancellation requires confirmation in both languages',async()=>{
 for(const lang of ['de','en']){const f=fixture(false);f.setLang(lang);await f.click();assert.equal(f.calls.length,0);assert.equal(f.dialogs[0],wishesText('Reservierung wirklich aufheben? Der Wunsch wird wieder frei.',lang))}
});
test('reservation cancellation excludes duplicate requests and removes only confirmed row',async()=>{
 const f=fixture(),p=f.click();await f.click();assert.equal(f.calls.length,1);assert.deepEqual(f.calls[0],{name:'wishlist_cancel_wish_reservation',payload:{p_wish_id:'fixture'}});f.resolve({data:true,error:null});await p;assert.equal(f.rows().length,0);assert.equal(f.renders(),1);assert.equal(f.busy(),0);assert.equal(f.cancel.disabled,false);
});
test('reservation rejection preserves row and releases controls',async()=>{
 const f=fixture(),p=f.click();f.reject(Error('offline'));await p;assert.equal(f.rows().length,1);assert.equal(f.renders(),0);assert.equal(f.busy(),0);assert.equal(f.cancel.disabled,false);assert.equal(wishesText(f.status.textContent,'en'),'The reservation could not be cancelled.');
});
test('reservation cancellation rejects stale controls, loading and missing session',async()=>{
 const f=fixture();f.article.isConnected=false;await f.click();f.article.isConnected=true;f.setLoading(true);await f.click();f.setLoading(false);f.setUser(null);await f.click();assert.equal(f.calls.length,0);assert.match(source,/if\(loading\|\|pendingCancellations.size\)return/);
});
test('reservation response after account change does not render old session',async()=>{
 const f=fixture(),p=f.click();f.setUser({id:'other'});f.resolve({data:true,error:null});await p;assert.equal(f.renders(),0);assert.equal(f.rows().length,1);assert.equal(f.busy(),0);
});
