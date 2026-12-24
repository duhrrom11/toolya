import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {runInNewContext} from 'node:vm';
import {buildAllDayCalendar} from '../../shared/toolya/calendar-export.mjs';

const src=readFileSync(resolve(import.meta.dirname,'../../tools/loans/index.html'),'utf8');
const start=src.indexOf('async function downloadICS('),end=src.indexOf('function escapeHtml(',start);
const dateHelpers=src.slice(src.indexOf('function formatLoanDate('),src.indexOf('async function exportPDF('));
assert.ok(dateHelpers.includes('function parseLoanCalendarDay('));
test('loan ICS uses shared exporter, stable UID and literal personal details',async()=>{
 assert.ok(start>=0&&end>start);
 const fn=dateHelpers+src.slice(start,end).replace("await import('../../shared/toolya/calendar-export.mjs')",'await calendarModule');
 let finish;
 const calendarModule=new Promise(resolve=>finish=resolve);
 const exported=[],alerts=[];
 const window={__toolyaUILocale:'en'};
 const context={window,calendarModule,alert:v=>alerts.push(v),Date,Number};
 const pending=runInNewContext(fn+";downloadICS('Mias, Öl & Küche','2026-12-05','Tester & Co',19)",context);
 window.__toolyaUILocale='de';
 finish({downloadAllDayCalendar:entry=>exported.push(entry)});
 await pending;
 const event=exported[0];
 assert.equal(event.title,'Return: Mias, Öl & Küche (Tester & Co)');
 assert.equal(event.description,'Item due for return');
 assert.equal(event.uid,'loan-19@toolya.app');
 assert.equal(event.date,'2026-12-05');
 const ics=buildAllDayCalendar({...event,now:new Date('2026-11-22T01:00:00Z')});
 assert.ok(ics.includes('SUMMARY:Return: Mias\\, Öl & Küche (Tester & Co)\r\n'));
 assert.ok(ics.includes('DTSTART;VALUE=DATE:20261205\r\n'));
 assert.ok(ics.includes('UID:loan-19@toolya.app\r\n'));
 assert.deepEqual(alerts,[]);
});
test('invalid loan date aborts before calendar import',async()=>{
 const fn=dateHelpers+src.slice(start,end).replace("await import('../../shared/toolya/calendar-export.mjs')",'await calendarModule');
 let read=0,alerts=[];
 const context={window:{__toolyaUILocale:'en'},calendarModule:{then(){read++}},alert:v=>alerts.push(v),Date,Number};
 await runInNewContext(fn+";downloadICS('test','2026-02-31','borrower',7)",context);
 assert.equal(read,0);
 assert.equal(alerts[0],'Invalid return date.');
 const german=[];
 await runInNewContext(fn+";downloadICS('test','2026-02-31','borrower',7)",
  {window:{__toolyaUILocale:'de'},calendarModule:{then(){throw Error('unexpected import')}},alert:v=>german.push(v),Date,Number});
 assert.equal(german[0],'Ungültiges Rückgabedatum.');
});
test('calendar and reminder UI follows selected locale, preserving item IDs',()=>{
 for(const phrase of ['Friendly reminder','Urgent return','Just checking when','in the next few days','Item due for return','Google Calendar','en-GB'])
  assert.ok(src.includes(phrase),phrase);
 assert.match(src,/case 'ics': void downloadICS\(item\.title,item\.returnDate,item\.person,item\.id\)/);
 assert.match(src,/new Date\(rd\.getTime\(\) \+ 86400000\)/);
 assert.match(src,/document\.addEventListener\('click',event=>loanItemAction\(event,'click'\)\)/);
});

test('actual loan date helpers and extension preserve civil and legacy dates in three zones',async()=>{
 const extend=src.slice(src.indexOf('async function extendReturnDate('),src.indexOf('async function deleteItem('));
 assert.ok(extend.includes('function extendReturnDate('));
 const savedTZ=process.env.TZ;
 try{
  for(const zone of ['America/Los_Angeles','Europe/Berlin','Pacific/Auckland']){
   process.env.TZ=zone;
   const FixedDate=class extends Date{constructor(...args){super(...(args.length?args:['2028-03-10T01:00:00Z']))}};
   let state={items:[{id:1,returnDate:'2028-03-10'},{id:2,returnDate:''},{id:3,returnDate:'2028-02-31'},{id:4,returnDate:'9999-12-29'}]},writes=0,alerts=[];
   const context={Date:FixedDate,window:{__toolyaUILocale:'en'},getData:()=>structuredClone(state),saveData:async value=>{state=value;writes++;return true},renderApp(){},alert:v=>alerts.push(v)};
   const result=runInNewContext(dateHelpers+`
    [formatLoanDate('2028-02-29','en-GB'),formatLoanDate('2028-02-29T02:00:00Z','en-GB'),
     formatLoanDate('2027-02-29','en-GB'),formatLoanDate('2028-02-31','de-DE'),
     formatLoanDate(null,'en-GB'),loanLocalToday()]`,context);
   assert.deepEqual(Array.from(result),['29/02/2028',zone==='America/Los_Angeles'?'28/02/2028':'29/02/2028','Check date','Datum prüfen','Check date',zone==='America/Los_Angeles'?'2028-03-09':'2028-03-10'],zone);
   await runInNewContext(dateHelpers+extend+';(async()=>{for(const id of [1,2,3,4])await extendReturnDate(id,7)})()',context);
   assert.equal(state.items[0].returnDate,'2028-03-17',zone);
   assert.equal(state.items[1].returnDate,zone==='America/Los_Angeles'?'2028-03-16':'2028-03-17',zone);
   assert.equal(state.items[2].returnDate,'2028-02-31',zone);
   assert.equal(state.items[3].returnDate,'9999-12-29',zone);
   assert.equal(writes,2,zone);
   assert.equal(alerts.filter(v=>v==='Check the return date before extending it.').length,2,zone);
  }
 }finally{if(savedTZ===undefined)delete process.env.TZ;else process.env.TZ=savedTZ;}
});
