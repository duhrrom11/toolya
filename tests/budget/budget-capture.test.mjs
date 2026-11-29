import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyCapture,validateCapture,unitPrice,speechFields,occasionTotal,queueReceipts,consumeInbox,ocrLanguage,scanReceiptBatch,bookingCapturePatch,receiptArchive} from '../../tools/budget/budget-capture.mjs';
import {validateBudgetSnapshot} from '../../shared/toolya/cloud-controller.mjs';
const photo='data:image/png;base64,AAAA';
const receipt={id:'a',name:'receipt.png',photo};
test('capture defaults, cloud and JSON roundtrip',()=>{
 const capture=validateCapture({templates:[{id:'t',title:'Groceries',store:'Shop',category:'Lebensmittel',cents:1250}],inbox:[receipt],occasions:[{id:'o',title:'Trip',bookingIds:[1,1]}]});
 const snapshot={entries:[],budgets:{},goals:[],capture};
 assert.deepEqual(validateBudgetSnapshot(JSON.parse(JSON.stringify(snapshot))),snapshot);
 assert.deepEqual(validateCapture({}),emptyCapture());
 assert.throws(()=>validateBudgetSnapshot({...snapshot,capture:{inbox:[{...receipt,photo:'javascript:alert(1)'}]}}));
 assert.throws(()=>queueReceipts(capture,[receipt]));
 assert.deepEqual(consumeInbox(capture,'a').inbox,[]);
 assert.throws(()=>consumeInbox(capture,'missing'));
});
test('exact unit prices DE and EN',()=>{
 assert.deepEqual(unitPrice(199,'500','g'),{cents:398,unit:'kg'});
 assert.deepEqual(unitPrice(299,'0.75','l','en'),{cents:399,unit:'l'});
 assert.deepEqual(unitPrice(100,'3','pc'),{cents:33,unit:'pc'});
 assert.throws(()=>unitPrice(100,'0','kg'));
 assert.throws(()=>unitPrice(100,'1.5','kg','de'));
});
test('speech locale and OCR whitelist',()=>{
 assert.deepEqual(speechFields('Einkauf 12,50 Euro'),{title:'Einkauf',cents:1250});
 assert.deepEqual(speechFields('Groceries 12.50 euros','en'),{title:'Groceries',cents:1250});
 assert.deepEqual(speechFields('Groceries','en'),{title:'Groceries'});
 assert.equal(ocrLanguage('deu+eng'),'deu+eng');
 assert.throws(()=>ocrLanguage('unknown'));
});
test('occasion excludes income and transfers',()=>{
 assert.equal(occasionTotal([{id:1,price:12.50},{id:2,price:99,entryType:'einnahme'},{id:3,price:40,transferId:4}],{bookingIds:[1,2,3]}),1250);
});
test('batch isolates individual failures and stops on session change',async()=>{
 const rows=[receipt,{...receipt,id:'b'},{...receipt,id:'c'}];let count=0;
 const results=await scanReceiptBatch(rows,'eng',async()=>{if(++count===2)throw Error('ocr');return 'Total 12.50';});
 assert.deepEqual(results.map(r=>[r.id,r.error]),[['a',false],['b',true],['c',false]]);
 let current=true;
 await assert.rejects(scanReceiptBatch(rows,'deu',async()=>{current=false;return 'text';},()=>current));
});

test('booking and inbox consumption form one immutable backup-compatible patch',()=>{
 const state=queueReceipts(emptyCapture(),[receipt]);
 const entries=[{id:1,title:'Receipt',price:12.50,photos:[photo]}];
 const patch=bookingCapturePatch(entries,state,'a',1);
 assert.equal(patch.entries[0].inboxReceiptId,'a');
 assert.deepEqual(patch.capture.inbox,[]);
 assert.equal(state.inbox.length,1);
 assert.equal(entries[0].inboxReceiptId,undefined);
 assert.throws(()=>bookingCapturePatch(entries,patch.capture,'a',1));
 assert.throws(()=>bookingCapturePatch([{id:1,photos:[]}],state,'a',1));
 assert.throws(()=>bookingCapturePatch([...entries,{id:2,inboxReceiptId:'a'}],state,'a',1));
 const snapshot={...patch,budgets:{},goals:[]};
 assert.deepEqual(validateBudgetSnapshot(JSON.parse(JSON.stringify(snapshot))),snapshot);
});
test('receipt ZIP preserves bytes with unique safe names and rejects invalid input',()=>{
 const state=queueReceipts(emptyCapture(),[{...receipt,name:'../../private.png'}]);
 const entries=[{id:1,title:'PRIVATE',note:'SECRET',photos:['data:image/png;base64,MTIzNDU2Nzg5']}];
 const before=JSON.stringify({entries,state}),zip=Buffer.from(receiptArchive(entries,state));
 assert.equal(zip.readUInt32LE(0),0x04034b50);
 assert.equal(zip.readUInt32LE(14),0xcbf43926);
 assert.equal(zip.readUInt32LE(18),9);
 const n=zip.readUInt16LE(26),end=30+n+9;
 assert.equal(zip.subarray(30,30+n).toString(),'booking-0001.png');
 assert.equal(zip.subarray(30+n,end).toString(),'123456789');
 assert.equal(zip.readUInt32LE(end),0x04034b50);
 assert.equal(zip.readUInt16LE(zip.length-12),2);
 assert.equal(zip.readUInt32LE(zip.length-22),0x06054b50);
 assert(!zip.includes(Buffer.from('PRIVATE'))&&!zip.includes(Buffer.from('SECRET'))&&!zip.includes(Buffer.from('../')));
 assert.equal(JSON.stringify({entries,state}),before);
 assert.throws(()=>receiptArchive([],emptyCapture()));
 assert.throws(()=>receiptArchive([{photos:['https://example.invalid/photo']}],state));
 assert.throws(()=>receiptArchive([{photos:Array(1001).fill(photo)}],state),/archive limit/);
});

test('receipt consumption rejects ambiguous booking IDs and existing different receipt links',()=>{
 const state=queueReceipts(emptyCapture(),[receipt]);const row={id:1,photos:[photo]};
 assert.throws(()=>bookingCapturePatch([row,{...row,id:'1'}],state,'a',1),/ambiguous/);
 assert.throws(()=>bookingCapturePatch([{...row,inboxReceiptId:'other'}],state,'a',1),/already linked/);
 assert.equal(state.inbox.length,1);
});
