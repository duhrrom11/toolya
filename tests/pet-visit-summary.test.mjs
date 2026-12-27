import test from 'node:test';
import assert from 'node:assert/strict';
import { visitSummary,visitSummaryHtml } from '../tools/pet-health/visit-summary.mjs';
const seed=()=>({pets:[{id:1,name:'Poppy',chip:'PRIVATE-CHIP',vet:{tel:'PRIVATE-PHONE'}},{id:2,name:'PRIVATE-OTHER-PET'}],
 events:[
  {id:1,petId:1,date:'2026-12-15',title:'Observed <span>change</span>',type:'Kontrolle',cost:99,receipt:'PRIVATE-RECEIPT'},
  {id:2,petId:2,date:'2026-12-15',title:'PRIVATE-OTHER-VISIT'},
  {id:3,petId:1,date:'2026-12-16',title:'Future'},
  {id:4,petId:1,date:'2026-11-15',title:'Old'},
  {id:5,petId:1,date:'2026-12-15',title:'PRIVATE-UNCHECKED'},
  {id:6,petId:1,date:'2026-11-31',title:'Impossible'}
 ]});
test('select one pet, date range and explicit records, without changing source',()=>{
 const snapshot=seed(),clone=structuredClone(snapshot);
 const v=visitSummary(snapshot,1,'2026-12-15',30,true);
 assert.deepEqual(v.rows.map(row=>row.id),[5,1]);
 assert.deepEqual(visitSummary(snapshot,1,'2026-12-15',90,true).rows.map(row=>row.id),[5,1,4]);
 assert.equal(visitSummary(snapshot,3,'2026-12-15',30),null);
 assert.deepEqual(snapshot,clone);
});
test('only selected record content appears; other records, attachments and private fields do not',()=>{
 const v=visitSummary(seed(),1,'2026-12-15',30,true);
 assert.throws(()=>visitSummaryHtml(v,new Set()));
 const html=visitSummaryHtml(v,new Set([1,2]),true);
 assert.match(html,/Poppy/);assert.match(html,/Check-up/);
 assert.match(html,/&lt;span&gt;change&lt;\/span&gt;/);
 assert.doesNotMatch(html,/PRIVATE|99|<span>change/);
 assert.match(visitSummaryHtml(visitSummary(seed(),1,'2026-12-15',30),new Set([1])),/Kontrolle/);
});
