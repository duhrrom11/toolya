import test from 'node:test';
import assert from 'node:assert/strict';
import {saveProfile,saveRule,removePreference,suggestCategory,bulkEdit} from '../../tools/budget/budget-organization.mjs';
import {bankPreview,applyBankImport} from '../../tools/budget/bank-import.mjs';
test('profile roundtrip, rename and deletion',()=>{
 const p={id:'p1',name:'Bank',source:'A',encoding:'utf-8',delimiter:';',locale:'de',dateFormat:'DMY',mode:'signed',mapping:{date:0,title:1,amount:2}};
 const list=saveProfile([],p);
 assert.equal(list[0].mapping.amount,2);
 assert.equal(saveProfile(list,{...p,name:'Renamed'})[0].name,'Renamed');
 assert.deepEqual(removePreference(list,'p1'),[]);
 assert.throws(()=>saveProfile([],{...p,mapping:{date:-1}}));
});
test('literal longest rule wins and manual category overrides',()=>{
 const rules=[{id:'a',match:'REWE',category:'Lebensmittel'},{id:'b',match:'REWE Tankstelle',category:'Auto'}].reduce(saveRule,[]);
 assert.equal(suggestCategory('REWE TANKSTELLE',rules),'Auto');
 const config={source:'A',delimiter:';',locale:'de',dateFormat:'DMY',mode:'signed',date:0,title:1,amount:2,rules,fileDigest:'abc'};
 const rows=bankPreview('Date;Title;Amount\n28.11.2026;REWE;-10,00',config);
 assert.equal(rows[0].suggestedCategory,'Lebensmittel');
 rows[0].category='Sonstiges';
 const imported=applyBankImport([],rows,'batch',100);
 assert.equal(imported.entries[0].category,'Sonstiges');
 assert.equal(bankPreview('Date;Title;Amount\n28.11.2026;REWE;-10,00',config,imported.entries)[0].status,'duplicate');
 assert.equal(applyBankImport(imported.entries,rows,'another',200).added,0);
});
test('bulk edit protects hidden and split bookings',()=>{
 const rows=[{id:1,category:'Auto'},{id:2,category:'Wohnen',splits:[{}]}];
 assert.throws(()=>bulkEdit(rows,[2],[1],{needsReview:true}));
 assert.throws(()=>bulkEdit(rows,[2],[2],{category:'Auto'}));
 const result=bulkEdit(rows,[1],[1],{needsReview:true});
 assert.equal(result.changed,1);assert.equal(result.entries[0].needsReview,true);
 assert.equal(result.entries[1],rows[1]);assert.equal(rows[0].needsReview,undefined);
});

test('review status persists through validated snapshot and can be cleared without changing other fields',async()=>{
 const {validateBudgetSnapshot}=await import('../../shared/toolya/cloud-controller.mjs');
 const row={id:1,title:'Private purchase',date:'2026-03-10',price:12.5,category:'Auto',note:'Private note'};
 const base={entries:[row],budgets:{},goals:[]};
 const marked=bulkEdit(base.entries,[1],[1],{needsReview:true});
 const stored=validateBudgetSnapshot(JSON.parse(JSON.stringify({...base,entries:marked.entries})));
 assert.equal(stored.entries[0].needsReview,true);
 const cleared=bulkEdit(stored.entries,[1],[1],{needsReview:false});
 const restored=validateBudgetSnapshot(JSON.parse(JSON.stringify({...stored,entries:cleared.entries})));
 assert.equal(restored.entries[0].needsReview,false);
 assert.deepEqual(restored.entries[0],{...row,needsReview:false});
 assert.equal(row.needsReview,undefined);
});

test('bank mapping rejects overlapping active columns and permits unused fields',()=>{
 const p={id:'p1',name:'Bank',source:'A',encoding:'utf-8',delimiter:';',locale:'de',dateFormat:'DMY',mode:'signed',mapping:{date:0,title:1,amount:2}};
 assert.throws(()=>saveProfile([],{...p,mapping:{...p.mapping,transactionId:2}}));
 assert.throws(()=>saveProfile([],{...p,mapping:{...p.mapping,title:0}}));
 assert.equal(saveProfile([],{...p,mapping:{...p.mapping,debit:2}}).length,1);
 const config={source:'A',delimiter:';',locale:'de',dateFormat:'DMY',mode:'signed',date:0,title:1,amount:2};
 const csv='Date;Title;Amount\n28.11.2026;REWE;-10,00';
 assert.throws(()=>bankPreview(csv,{...config,transactionId:2}));
 assert.throws(()=>bankPreview(csv,{...config,title:0}));
 assert.equal(bankPreview(csv,config)[0].status,'ready');
});

test('bulk category edit rejects linked transfers, refunds and ambiguous IDs atomically',()=>{
 const rows=[{id:1,category:'Auto'},{id:2,category:'Auto',transferId:3},{id:3,category:'Einnahme',transferId:2},{id:4,category:'Auto',refundOf:1}];
 for(const id of [2,3,4])assert.throws(()=>bulkEdit(rows,[1,id],[1,id],{category:'Wohnen'}),/protected/);
 assert.throws(()=>bulkEdit([...rows,{id:'1'}],[1],[1],{needsReview:true}),/ambiguous/);
 assert.equal(rows[0].category,'Auto');
 assert.equal(bulkEdit(rows,[2],[2],{needsReview:true}).entries[1].needsReview,true);
});
test('category suggestions ignore malformed stored rules',()=>{
 assert.equal(suggestCategory('Market',[null,{id:'bad id',match:'Market',category:'Auto'},{id:'valid',match:'Market',category:'Lebensmittel'}]),'Lebensmittel');
});
