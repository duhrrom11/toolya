import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../tools/wishes/app.mjs',import.meta.url),'utf8');
test('wishlist feed card validity rejects stale owner, revision, filter, sort, profile and detached cards',()=>{
 const start=source.indexOf('const isCurrentCard=card=>'),end=source.indexOf('\n',start);
 assert.ok(start>=0&&end>start);
 const state={revision:1,user:{id:'fixture'},filter:'mine',sort:'new',profile:null};
 const fields={feedFilter:{value:'mine'},feedSort:{value:'new'}};
 const fn=new Function('state','$','revision','feedUserId','filter','sort','feedProfileId', 'return card=>{const feedRevision=state.revision,user=state.user,selectedProfileId=state.profile;'+source.slice(start,end)+'return isCurrentCard(card)}')(state,id=>fields[id],1,'fixture','mine','new',null);
 const card={isConnected:true};assert.equal(fn(card),true);
 for(const [object,key,value] of [[state,'revision',2],[state,'user',{id:'other'}],[fields.feedFilter,'value','public'],[fields.feedSort,'value','priority'],[state,'profile','other'],[card,'isConnected',false]]){const old=object[key];object[key]=value;assert.equal(fn(card),false,key);object[key]=old;assert.equal(fn(card),true,key)}
});
test('wishlist feed guards precede local hide and cloud delete actions',()=>{
 for(const marker of ['hide.onclick=()=>{','hideProfile.onclick=run(async()=>{','remove.onclick=run(async()=>{']){
  const start=source.indexOf(marker,source.indexOf('const isCurrentCard=card=>'));
  assert.ok(start>=0,marker);assert.ok(source.slice(start+marker.length).startsWith('if(!isCurrentCard(div))return;'),marker);
 }
 assert.ok(source.includes('if(user?.id!==w.user_id||!isCurrentCard(div))'));
});
