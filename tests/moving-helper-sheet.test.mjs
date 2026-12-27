import test from 'node:test';
import assert from 'node:assert/strict';
import { arrivalTally,arrivalReportHtml,helperSheetGroups,helperSheetHtml,missingPartTally,readMissingParts } from '../tools/moving/moving-helper-sheet.mjs';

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

test('box 08 on the wrong trip or at the wrong home stays missing until correctly checked',()=>{
 const snapshot=example();
 snapshot.boxes[11].keepWithMe=false;
 const before=structuredClone(snapshot);
 const rows=helperSheetGroups(snapshot),tally=arrivalTally(rows);
 for(const wrong of [rows[1],rows[3]]){
  assert.deepEqual(tally.check(wrong,'08'),{state:'misrouted',target:rows[4]});
 }
 assert.deepEqual(tally.missing(rows[4]),[8,11]);
 for(const value of ['','1e1','8.0','13','-8'])assert.equal(tally.check(rows[4],value).state,'unknown');
 for(const row of rows)for(const id of row.boxIds){
  assert.equal(tally.check(row,String(id).padStart(2,'0')).state,'checked');
  assert.equal(tally.check(row,String(id)).state,'duplicate');
 }
 assert.deepEqual(rows.flatMap(tally.missing),[]);
 assert.equal(tally.undo(),12);
 assert.deepEqual(tally.missing(rows[5]),[12]);
 assert.deepEqual(snapshot,before);
});

test('misroute history survives correction and reopens after undo',()=>{
 const rows=helperSheetGroups(example()), tally=arrivalTally(rows);
 tally.check(rows[1],'08');
 tally.check(rows[3],'08');
 assert.deepEqual(tally.misroutes(),[
  {id:8,observed:1,expected:4,resolved:false},
  {id:8,observed:3,expected:4,resolved:false}
 ]);
 tally.check(rows[4],'08');
 tally.check(rows[4],'08');
 assert.equal(tally.misroutes().length,2);
 assert(tally.misroutes().every(row=>row.resolved));
 tally.undo();
 assert(tally.misroutes().every(row=>!row.resolved));
});

test('receipt requires all arrivals and is separate, reversible and group scoped',()=>{
 const rows=helperSheetGroups(example()), tally=arrivalTally(rows), group=rows[0];
 assert.equal(tally.confirmReceipt(group),false);
 for(const id of group.boxIds)tally.check(group,String(id));
 assert.equal(tally.receiptConfirmed(group),false);
 assert.equal(tally.confirmReceipt(group),true);
 assert.equal(tally.receiptConfirmed(rows[1]),false);
 assert.equal(tally.revokeReceipt(group),true);
 assert.equal(tally.confirmReceipt(group),true);
 tally.undo();
 assert.equal(tally.receiptConfirmed(group),false);
 assert.equal(tally.confirmReceipt(group),false);
});

test('a later wrong destination invalidates earlier arrival and receipt, and removes stale undo',()=>{
 const rows=helperSheetGroups(example()), tally=arrivalTally(rows), group=rows[0];
 for(const id of group.boxIds)tally.check(group,String(id));
 assert.equal(tally.confirmReceipt(group),true);
 assert.equal(tally.check(rows[1],String(group.boxIds[1])).state,'misrouted');
 assert.deepEqual(tally.missing(group),[group.boxIds[1]]);
 assert.equal(tally.receiptConfirmed(group),false);
 assert.equal(tally.confirmReceipt(group),false);
 assert.equal(tally.confirmReceipt({boxIds:[]}),false);
 assert.equal(tally.last,group.boxIds[0]);
 assert.equal(tally.misroutes()[0].resolved,false);
 assert.equal(tally.check(group,String(group.boxIds[1])).state,'checked');
 assert.equal(tally.misroutes()[0].resolved,true);
 assert.equal(tally.receiptConfirmed(group),false);
});

test('each missing part is checked and reopened independently, including duplicate labels',()=>{
 const names=readMissingParts(JSON.stringify({format:'toolya-missing-parts-v1',names:['Cable','Cable','Adapter']}));
 const tally=missingPartTally(names);
 assert.equal(tally.count,0);
 assert.equal(tally.setFound(0,true),true);
 tally.setFound(0,true);
 assert.equal(tally.count,1);
 tally.setFound(1,true);
 assert.equal(tally.count,2);
 tally.setFound(0,false);
 assert.equal(tally.count,1);
 for(const index of [-1,3,1.5,'1'])assert.equal(tally.setFound(index,true),false);
 assert.equal(tally.count,1);
 assert.equal(missingPartTally(names).count,0);
 assert.deepEqual(names,['Cable','Cable','Adapter']);
 assert.equal(readMissingParts(JSON.stringify({format:'toolya-missing-parts-v1',names:[' ']})),null);
});

test('a linked report contains only the reference and unique found positions, and legacy lists cannot report',async()=>{
 const {readMissingTransfer,foundPartsReport}=await import('../tools/moving/moving-helper-sheet.mjs');
 const reference='00000000-0000-4000-8000-000000000001';
 const transfer=readMissingTransfer(JSON.stringify({format:'toolya-missing-parts-v2',reference,names:['Cable','Cable']}));
 assert.deepEqual(JSON.parse(foundPartsReport(transfer,[1,0])),{format:'toolya-found-parts-v1',reference,found:[0,1]});
 assert.equal(foundPartsReport(transfer,[1,1]),null);
 assert.equal(foundPartsReport(transfer,[2]),null);
 assert.equal(foundPartsReport(readMissingTransfer(JSON.stringify({format:'toolya-missing-parts-v1',names:['Cable']})),[0]),null);
 assert.equal(readMissingTransfer(JSON.stringify({format:'toolya-missing-parts-v2',reference:'bad',names:['Cable']})),null);
});

test('personal arrival report contains only the active group and keeps verification distinct from receipt',()=>{
 const snapshot=example(),before=structuredClone(snapshot),rows=helperSheetGroups(snapshot),group=rows[0],tally=arrivalTally(rows);
 for(const id of group.boxIds)tally.check(group,String(id));
 assert.deepEqual(tally.report(group),{boxIds:[1,4],checked:[1,4],missing:[],receiptConfirmed:false});
 for(const en of [false,true]){
  const h=arrivalReportHtml(tally.report(group),en);
  assert.match(h,en?/Receipt not yet explicitly confirmed/:/Empfang noch nicht ausdrücklich bestätigt/);
  assert.match(h,en?/Box 4 · Checked/:/Kiste 4 · Geprüft/);
  assert.doesNotMatch(h,/PRIVATE|NO-CONTENTS|Trip 1|Apartment A|Kiste 2|Box 2|<script|https?:/);
 }
 assert.equal(tally.confirmReceipt(group),true);
 assert.match(arrivalReportHtml(tally.report(group)),/Empfang in dieser Sitzung ausdrücklich bestätigt/);
 tally.check(rows[1],'4');
 const corrected=tally.report(group);
 assert.deepEqual(corrected,{boxIds:[1,4],checked:[1],missing:[4],receiptConfirmed:false});
 assert.match(arrivalReportHtml(corrected,true),/Box 4 · Still missing/);
 assert.equal(tally.report({boxIds:[1]}),null);
 assert.deepEqual(snapshot,before);
 for(const x of [{...corrected,receiptConfirmed:true},{...corrected,boxIds:[1,1]},{...corrected,missing:[99]},{...corrected,missing:['<img>']},{...corrected,checked:[4]}]){
  assert.throws(()=>arrivalReportHtml(x),/invalid-arrival-report/);
 }
});

test('overview stays distinct from receipt across two trips and three destinations',()=>{
 const snapshot=example();snapshot.boxes[11].keepWithMe=false;
 const before=structuredClone(snapshot),rows=helperSheetGroups(snapshot),tally=arrivalTally(rows);
 assert.deepEqual(tally.overview(),{boxes:12,checked:0,groups:6,complete:0,received:0});
 for(const g of rows)for(const id of g.boxIds)tally.check(g,String(id));
 assert.deepEqual(tally.overview(),{boxes:12,checked:12,groups:6,complete:6,received:0});
 for(const g of rows)assert.equal(tally.confirmReceipt(g),true);
 assert.equal(tally.check(rows[4],'08').state,'duplicate');
 assert.deepEqual(tally.overview(),{boxes:12,checked:12,groups:6,complete:6,received:6});
 assert.equal(tally.check(rows[0],'08').state,'misrouted');
 assert.deepEqual(tally.overview(),{boxes:12,checked:11,groups:6,complete:5,received:5});
 tally.check(rows[4],'08');
 assert.deepEqual(tally.overview(),{boxes:12,checked:12,groups:6,complete:6,received:5});
 assert.equal(tally.undo(),8);
 assert.deepEqual(tally.overview(),{boxes:12,checked:11,groups:6,complete:5,received:5});
 assert.deepEqual(snapshot,before);
 assert.equal(arrivalTally(helperSheetGroups(example())).overview().boxes,11);
});

test('pending lists wrap, skip confirmations and reopen after contradictory observations',()=>{
 const groups=[1,2,3].map(id=>({boxIds:[id]}));
 const [a,b,c]=groups,t=arrivalTally(groups);
 assert.equal(t.nextPending(c),a);
 t.check(a,'1');t.check(b,'2');
 assert.equal(t.nextPending(c),a);
 t.confirmReceipt(a);
 assert.equal(t.nextPending(c),b);
 t.confirmReceipt(b);
 assert.equal(t.nextPending(c),null);
 assert.equal(t.nextPending(b),c);
 t.check(c,'1');
 assert.equal(t.nextPending(c),a);
 assert.deepEqual(t.missing(a),[1]);
 assert.equal(t.nextPending({}),null);
 assert.equal(arrivalTally([a]).nextPending(a),null);
});
