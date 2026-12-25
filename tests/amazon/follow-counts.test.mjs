import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {followCounts} from '../../tools/wishes/follow-counts.mjs';

test('follow totals are read in one call and failures stay visible as unknown',async()=>{
 const calls=[];
 const db={rpc:async(name,args)=>{calls.push([name,args]);return {data:[{profile_id:'a',followers:'2',following:1}],error:null}}};
 assert.deepEqual([...await followCounts(db,['a','b'])],[['a',{followers:2,following:1}]]);
 assert.deepEqual(calls,[['wishlist_follow_counts',{p_profile_ids:['a','b']}]]);
 assert.equal((await followCounts(db,[])).size,0);
 assert.equal(await followCounts({rpc:async()=>({data:null,error:{message:'x'}})},['a']),null);
 assert.equal(await followCounts({rpc:async()=>{throw Error('offline')}},['a']),null);
});

test('every remaining relation query is limited to the signed-in account',()=>{
 for(const file of ['app','social-dashboard','social-feed','discover','profile']){
  const source=readFileSync('tools/wishes/'+file+'.mjs','utf8');
  for(const [,query] of source.matchAll(/from\('wishlist_follows'\)((?:\.\w+\([^)]*\))+)/g))
   assert.match(query,/\.insert\(|\.eq\('(?:follower_id|followed_id)',(?:user\.id|viewer\.id|ownerId|searchingUserId)\)/,file+': '+query);
 }
});
