import test from 'node:test';
import assert from 'node:assert/strict';
import { helperSheetGroups,helperSheetHtml } from '../tools/moving/moving-helper-sheet.mjs';

const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const example=()=>({
 locations:[{id:1,name:'PRIVATE-ADDRESS'}],
 boxes:Array.from({length:12},(_,i)=>({id:i+1,name:'PRIVATE-BOX-LABEL',contents:['NO-CONTENTS'],keepWithMe:i===11})),
 moving:{schemaVersion:1,
  projects:[{id:uid(1),name:'PRIVATE-PROJECT',status:'active'}],
  rooms:['Apartment A','Apartment B','Storage'].map((name,i)=>({name,id:uid(i+2),projectId:uid(1)})),
  assignments:Array.from({length:12},(_,i)=>({id:uid(i+10),projectId:uid(1),boxId:i+1,targetRoomId:uid(i%3+2),trip:i<6?'Trip 1':'Trip 2',status:'planned',priority:'normal',notes:'PRIVATE-NOTE'}))}
});
test('twelve boxes, three destinations and two trips use the existing inventory with no writes',()=>{
 const snapshot=example(),before=structuredClone(snapshot);
 const rows=helperSheetGroups(snapshot);
 assert.deepEqual(rows.map(({boxIds})=>boxIds),[[1,4],[2,5],[3,6],[7,10],[8,11],[9]]);
 assert.deepEqual(snapshot,before);
 assert.equal(rows.flatMap(r=>r.boxIds).includes(12),false);
});
test('draft, unassigned, private and archived destinations are excluded',()=>{
 const snapshot=example();
 snapshot.moving.assignments[2].trip='';
 snapshot.moving.rooms[0].archived=true;
 const ids=helperSheetGroups(snapshot).flatMap(r=>r.boxIds);
 assert.deepEqual(ids,[2,5,6,8,11,9]);
 snapshot.moving.projects[0].status='completed';
 assert.deepEqual(helperSheetGroups(snapshot),[]);
});
test('helper HTML is offline and contains only number identifiers, not project, room or trip labels',()=>{
 const g=helperSheetGroups(example())[0];
 for(const english of [false,true]){
  const h=helperSheetHtml(g.boxIds,english);
  assert.match(h,english?/Box 1/:/Kiste 1/);
  assert.match(h,english?/Box 4/:/Kiste 4/);
  assert.doesNotMatch(h,/PRIVATE|NO-CONTENTS|Trip 1|Apartment A|<script|https?:/);
  assert.equal((h.match(/type="checkbox"/g)||[]).length,2);
 }
 assert.throws(()=>helperSheetHtml(['<img>']));
});

test('same-named rooms keep their own stored level and never export it',()=>{
 const snapshot=example();
 snapshot.moving.rooms[0].name='Kitchen';
 snapshot.moving.rooms[1].name='Kitchen';
 snapshot.moving.rooms[0].floor='Apartment A';
 snapshot.moving.rooms[1].floor='Apartment B';
 const kitchens=helperSheetGroups(snapshot).filter(x=>x.trip==='Trip 1'&&x.room==='Kitchen');
 assert.deepEqual(kitchens.map(x=>[x.floor,x.boxIds]),[['Apartment A',[1,4]],['Apartment B',[2,5]]]);
 assert.doesNotMatch(helperSheetHtml(kitchens[1].boxIds,true),/Kitchen|Apartment/);
});
