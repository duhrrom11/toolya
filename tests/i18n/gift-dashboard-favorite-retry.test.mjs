import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../tools/wishes/gift-start.mjs',import.meta.url),'utf8');
function fixture(outcome){
 const start=source.indexOf("favorite.addEventListener('click',async()=>");
 const end=source.indexOf(';card.append(preview,apply,favorite)',start);
 assert.ok(start>=0&&end>start);
 let handler,rendered=0,calls=0;
 const favorite={disabled:false,addEventListener(_,fn){handler=fn}};
 const view={name:'Fixture',is_favorite:false},status={textContent:''};
 const chain={update(){calls++;return this},eq(){return this},select(){return this},single:async()=>{if(outcome instanceof Error)throw outcome;return outcome}};
 const state=new Function('favorite','view','$','db','renderCloudCheckpointViewCards',"let currentUser='fixture',cloudCheckpointOwner='fixture',cloudCheckpointBusy=false;"+source.slice(start,end)+";return {busy:()=>cloudCheckpointBusy}")(favorite,view,()=>status,{from:()=>chain},()=>rendered++);
 return {favorite,view,status,click:()=>handler(),busy:state.busy,calls:()=>calls,rendered:()=>rendered};
}
for(const outcome of [new Error('offline'),{data:null,error:new Error('denied')}])test('favorite failure releases button and permits retry: '+(outcome.message||'response error'),async()=>{
 const f=fixture(outcome);await f.click();assert.equal(f.favorite.disabled,false);assert.equal(f.busy(),false);assert.equal(f.view.is_favorite,false);assert.equal(f.rendered(),0);assert.equal(f.status.textContent,'Favoritenstatus konnte nicht gespeichert werden.');await f.click();assert.equal(f.calls(),2);
});
test('favorite success preserves confirmed server value and unlocks',async()=>{
 const f=fixture({data:{is_favorite:true},error:null});await f.click();assert.equal(f.view.is_favorite,true);assert.equal(f.rendered(),1);assert.equal(f.favorite.disabled,false);assert.equal(f.busy(),false);
});
