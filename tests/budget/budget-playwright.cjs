// Isolated real Chromium UI regression. No external network or production data.
const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve('.');
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(url.pathname==='/fixture')return res.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><html><body><input id="receiptTitle"><input id="receiptStore"><input id="receiptPrice"><select id="receiptCategory"><option>Food</option></select><select id="receiptOcrLanguage"><option>deu</option></select><div id="capture"></div><div id="integrations"></div><div id="household"></div><div id="planning"></div><div id="bank"></div></body></html>');
 const file=path.resolve(root,'.'+url.pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
 res.writeHead(200,{'content-type':'text/javascript'}).end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage();await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/fixture');
 await page.evaluate(async()=>{
  window.__toolyaUILocale='en';
  const {mountBankImport}=await import('/tools/budget/bank-import-ui.mjs');
  const {mountCapture}=await import('/tools/budget/budget-capture-ui.mjs');
  const {mountIntegrations}=await import('/tools/budget/budget-integrations-ui.mjs');
  const {mountHousehold}=await import('/tools/budget/budget-household-ui.mjs');
  const {mountPlanning}=await import('/tools/budget/budget-planning-ui.mjs');
  const {validatePlanning}=await import('/tools/budget/budget-planning.mjs');
  const {validateCapture}=await import('/tools/budget/budget-capture.mjs');
  const uid='00000000-0000-0000-0000-000000000001',hid='10000000-0000-0000-0000-000000000001';
  const member='00000000-0000-0000-0000-000000000002',incoming='10000000-0000-0000-0000-000000000002';
  const ctx={user:uid};let active=true;
  let planning=validatePlanning({plans:[{id:'contract',title:'Contract',start:'2020-01-01',end:'2021-01-01',interval:'monthly',direction:'expense',cents:1000,cancelBy:'2020-12-01'}]}),invites=[{household_id:incoming,owner_id:member,invitee_id:uid,accepted:false}];
  let state=validateCapture({}),entries=[{id:1,title:'Private expense',date:'2026-01-01',price:12.5,category:'Food',note:'SECRET',photos:[]}],shares=[];
  const api={context:()=>ctx,sameContext:c=>active&&c===ctx,capture:()=>structuredClone(state),entries:()=>structuredClone(entries),saveCapture:async(c,fn)=>{if(!api.sameContext(c))throw Error('session');state=validateCapture(fn(structuredClone(state)));},openInbox:async()=>{},readSource:async(c,tool)=>tool==='zaehlerstaende-erfassen'?{readings:[{id:1,type:'Strom',name:'Meter A',date:'2026-01-01',value:100},{id:2,type:'Strom',name:'Meter A',date:'2026-02-01',value:150}],tarifs:{Strom:{priceHT:.35,priceNT:.25}}}:{events:[{id:88,carId:1,title:'Fuel',date:'2026-02-01',cost:42.5}]},apply:async(c,fn)=>{if(!api.sameContext(c))throw Error('session');const result=fn(structuredClone(entries));entries=result.entries;return result;}};
  let preferences={profiles:[],rules:[]},failPreferences=false;
  api.preferences=()=>structuredClone(preferences);
  api.categoryLabel=k=>k;
  api.savePreferences=async(c,fn)=>{if(!api.sameContext(c)||failPreferences)throw Error('save');preferences=structuredClone(fn(structuredClone(preferences)));};
  const bankMount=mountBankImport(document.querySelector('#bank'),api);
  api.planning=()=>structuredClone(planning);api.savePlanning=async(c,fn)=>{if(!api.sameContext(c))throw Error('session');planning=validatePlanning(fn(structuredClone(planning)));};
  const client={auth:{getSession:async()=>({data:{session:{access_token:'household-fixture-token'}},error:null}),getUser:async()=>({data:{user:{id:uid,email:'test@example.invalid',email_confirmed_at:'2026-01-01',is_anonymous:false}},error:null})},from(table){let mode='read',payload,filters={};const q={setHeader(key,value){if(key!=='Authorization'||value!=='Bearer household-fixture-token')throw Error('invalid fixture authorization');return q},select(){return q},insert(v){mode='insert';payload=v;return q},update(v){mode='update';payload=v;return q},delete(){mode='delete';return q},eq(k,v){filters[k]=v;return q},single(){return q},then(resolve,reject){try{let data=[];if(table==='budget_households'){data=[{id:hid,owner_id:uid,title:'Test household'}];if(invites.some(i=>i.household_id===incoming&&i.accepted))data.push({id:incoming,owner_id:member,title:'Invited household'});}if(table==='budget_household_invites'){const matches=i=>Object.entries(filters).every(([k,v])=>i[k]===v);if(mode==='insert'){invites.push({...payload,accepted:false});data=payload;}else if(mode==='update'){const row=invites.find(matches);if(!row)throw Error('missing invitation');Object.assign(row,payload);data=row;}else if(mode==='delete'){data=invites.find(matches);invites=invites.filter(i=>!matches(i));}else data=structuredClone(invites);}if(table==='budget_household_shares'){if(mode==='insert'){shares.push(payload);data=payload;}else if(mode==='delete'){shares=shares.filter(s=>String(s.booking_id)!==String(filters.booking_id));data={booking_id:filters.booking_id};}else data=structuredClone(shares);}return Promise.resolve({data,error:null}).then(resolve,reject);}catch(e){return Promise.reject(e).then(resolve,reject);}}};return q;}};
  mountCapture(document.querySelector('#capture'),api);mountIntegrations(document.querySelector('#integrations'),api);const household=mountHousehold(document.querySelector('#household'),api,client);
  mountPlanning(document.querySelector('#planning'),api);
  window.fixture={preferences:()=>structuredClone(preferences),failPreferences:v=>{failPreferences=v;},state:()=>structuredClone({state,entries,shares,invites,planning}),lock:()=>{active=false;household.clear();bankMount.clear();}};
 });
 // Isolated real bulk panel: visible-only edits, cancellation and stale view protection.
 await page.evaluate(async()=>{
  const {mountBulkEdit}=await import('/tools/budget/budget-bulk-ui.mjs');
  const root=document.createElement('div');root.id='bulkRace';document.body.append(root);
  let generation=1,writes=0,rows=[{id:1,date:'2026-01-01',title:'Visible',price:12,category:'Auto'},{id:2,date:'2026-01-02',title:'Hidden',price:3,category:'Auto'}];
  const api={context:()=>generation,sameContext:c=>c===generation,categoryLabel:k=>k,apply:async(c,fn)=>{if(c!==generation)throw Error('session');const result=fn(structuredClone(rows));rows=result.entries;writes++;return result;}};
  const panel=mountBulkEdit(root,api);panel.render([rows[0]]);
  window.bulkRace={rows:()=>structuredClone(rows),writes:()=>writes,rerender:()=>panel.render([rows[1]]),lock:()=>{generation++;panel.clear();}};
 });
 const bulk=page.locator('#bulkRace');await bulk.locator('summary').click();
 await bulk.getByRole('button',{name:'Select all visible'}).click();
 page.once('dialog',d=>d.dismiss());await bulk.getByRole('button',{name:'Mark for review'}).click();
 assert.equal(await page.evaluate(()=>window.bulkRace.writes()),0);
 page.once('dialog',d=>d.accept());await bulk.getByRole('button',{name:'Mark for review'}).click();
 await page.waitForFunction(()=>window.bulkRace.writes()===1);
 assert.deepEqual(await page.evaluate(()=>window.bulkRace.rows().map(r=>r.needsReview===true)),[true,false]);
 await page.evaluate(()=>window.bulkRace.rerender());
 assert.equal(await bulk.getByRole('button',{name:'Mark for review'}).isDisabled(),true);
 await bulk.getByRole('checkbox').check();
 await page.evaluate(()=>window.bulkRace.lock());
 assert.equal(await bulk.getByRole('checkbox').count(),0);
 assert.equal(await page.evaluate(()=>window.bulkRace.writes()),1);
 await page.evaluate(()=>document.querySelector('#bulkRace').remove());
 // Isolated relation panel: splits, refunds, transfers and stale view rejection.
 await page.evaluate(async()=>{
  const {mountRelations}=await import('/tools/budget/budget-relations-ui.mjs');
  const root=document.createElement('div');root.id='relationRace';document.body.append(root);
  let generation=1,writes=0,rows=[{id:1,title:'Purchase',date:'2026-01-01',price:10,category:'Auto'},{id:2,title:'Refund',date:'2026-01-02',price:2,category:'Einnahme'},{id:3,title:'Debit',date:'2026-01-01',price:5,category:'Auto'},{id:4,title:'Credit',date:'2026-01-02',price:5,category:'Einnahme'}];
  const api={context:()=>generation,sameContext:c=>c===generation,entries:()=>structuredClone(rows),categoryLabel:k=>k,apply:async(c,fn)=>{if(c!==generation)throw Error('session');const result=fn(structuredClone(rows));rows=result.entries;writes++;return result;}};
  const panel=mountRelations(root,api);
  window.relationRace={rows:()=>structuredClone(rows),writes:()=>writes,edit:()=>{rows[0].title='Changed';},lock:()=>{generation++;panel.clear();}};
 });
 const rel=page.locator('#relationRace');await rel.locator('summary').click();
 await rel.getByRole('textbox',{name:'Split amount'}).nth(0).fill('4.00');
 await rel.getByRole('textbox',{name:'Split amount'}).nth(1).fill('6.00');
 await rel.getByRole('button',{name:'Save split'}).click();
 await page.waitForFunction(()=>window.relationRace.writes()===1);
 assert.deepEqual(await page.evaluate(()=>window.relationRace.rows()[0].splits.map(p=>p.cents)),[400,600]);
 await rel.getByRole('combobox',{name:'Transaction',exact:true}).selectOption('2');
 await rel.getByRole('combobox',{name:'Original purchase'}).selectOption('1');
 await rel.getByRole('button',{name:'Link refund'}).click();
 await page.waitForFunction(()=>window.relationRace.writes()===2);
 assert.equal(await page.evaluate(()=>window.relationRace.rows()[1].refundOf),1);
 await rel.getByRole('combobox',{name:'Transaction',exact:true}).selectOption('3');
 await rel.getByRole('combobox',{name:'Matching transaction'}).selectOption('4');
 await rel.getByLabel('This account',{exact:true}).fill('A');await rel.getByLabel('Other account',{exact:true}).fill('B');
 await rel.getByRole('button',{name:'Link transfer'}).click();
 await page.waitForFunction(()=>window.relationRace.writes()===3);
 assert.deepEqual(await page.evaluate(()=>window.relationRace.rows().slice(2).map(r=>r.transferId)),[4,3]);
 await page.evaluate(()=>window.relationRace.edit());
 await rel.getByRole('button',{name:'Remove split'}).click();
 await rel.getByRole('status').filter({hasText:'Change not saved.'}).waitFor();
 assert.equal(await page.evaluate(()=>window.relationRace.writes()),3);
 await page.evaluate(()=>window.relationRace.lock());
 assert.equal(await rel.getByRole('combobox',{name:'Transaction',exact:true}).count(),0);
 await page.evaluate(()=>document.querySelector('#relationRace').remove());
 // Isolated planning panel: invalidated recurring payment and stale editor.
 await page.evaluate(async()=>{
  const {mountPlanning}=await import('/tools/budget/budget-planning-ui.mjs');
  const {validatePlanning}=await import('/tools/budget/budget-planning.mjs');
  const root=document.createElement('div');root.id='planningRace';document.body.append(root);
  let generation=1,writes=0,rows=[{id:1,title:'Rent',date:'2026-03-01',price:100,entryType:'ausgabe',planOccurrence:'rent:2026-03-01'}];
  let p=validatePlanning({plans:[{id:'rent',title:'Rent',start:'2026-03-01',end:'2026-03-01',interval:'monthly',direction:'expense',cents:10000}]});
  const api={context:()=>generation,sameContext:c=>c===generation,entries:()=>structuredClone(rows),planning:()=>structuredClone(p),savePlanning:async(c,fn)=>{if(c!==generation)throw Error('session');p=validatePlanning(fn(structuredClone(p)));writes++;}};
  const panel=mountPlanning(root,api);
  window.planningRace={edit:()=>{rows[0].price=90;panel.render();},change:()=>{p={...p,payday:5};},writes:()=>writes,lock:()=>{generation++;panel.clear();}};
 });
 const pl=page.locator('#planningRace');await pl.locator('summary').click();
 const period=async()=>{await pl.getByLabel('From',{exact:true}).fill('2026-03-01');await pl.getByLabel('To',{exact:true}).fill('2026-03-31');};
 await period();await pl.getByText('Expected expenses: €0.00',{exact:true}).waitFor();
 await page.evaluate(()=>window.planningRace.edit());await period();
 await pl.getByText('Expected expenses: €100.00',{exact:true}).waitFor();
 await page.evaluate(()=>window.planningRace.change());
 await pl.getByRole('button',{name:'Save settings',exact:true}).click();
 await pl.getByRole('status').filter({hasText:'Not saved.'}).waitFor();
 assert.equal(await page.evaluate(()=>window.planningRace.writes()),0);
 await page.evaluate(()=>window.planningRace.lock());
 assert.equal(await pl.getByLabel('From',{exact:true}).count(),0);
 await page.evaluate(()=>document.querySelector('#planningRace').remove());
 // Isolated meter and car source review with delayed reads and concurrent booking changes.
 await page.evaluate(async()=>{
  const {mountIntegrations}=await import('/tools/budget/budget-integrations-ui.mjs');
  const root=document.createElement('div');root.id='integrationRace';document.body.append(root);
  let generation=1,writes=0,rows=[],release;
  const meters={readings:[{id:1,date:'2026-01-01',type:'Strom',name:'Meter',value:100},{id:2,date:'2026-02-01',type:'Strom',name:'Meter',value:150}],tarifs:{Strom:{priceHT:.35,priceNT:.25}}};
  const car={events:[{id:88,carId:1,title:'Fuel',date:'2026-02-01',cost:42.5}]};
  const api={context:()=>generation,sameContext:c=>c===generation,entries:()=>structuredClone(rows),readSource:async(c,tool)=>tool==='zaehlerstaende-erfassen'?new Promise(resolve=>{release=()=>resolve(meters);}):structuredClone(car),apply:async(c,fn)=>{if(c!==generation)throw Error('session');const result=fn(structuredClone(rows));rows=result.entries;writes++;return result;}};
  const panel=mountIntegrations(root,api);
  window.integrationRace={ready:()=>typeof release==='function',release:()=>{const fn=release;release=null;fn();},edit:()=>{rows.push({id:9,title:'Concurrent booking'});},writes:()=>writes,lock:()=>{generation++;panel.clear();}};
 });
 const ir=page.locator('#integrationRace');await ir.locator('summary').click();
 await ir.getByRole('button',{name:'Load my meter readings'}).click();await page.waitForFunction(()=>window.integrationRace.ready());
 await ir.getByRole('combobox',{name:'Electricity rate'}).selectOption('NT');
 await page.evaluate(()=>window.integrationRace.release());
 await ir.getByRole('button',{name:'Load my meter readings'}).click();await page.waitForFunction(()=>window.integrationRace.ready());
 await page.evaluate(()=>window.integrationRace.release());
 await ir.getByText(/Meter.*12.50/).waitFor();
 await ir.getByRole('button',{name:'Review my car expenses'}).click();await ir.getByText(/New.*Fuel/).waitFor();
 await page.evaluate(()=>window.integrationRace.edit());
 page.once('dialog',d=>d.accept());await ir.getByRole('button',{name:'Confirm',exact:true}).click();
 await ir.getByRole('status').filter({hasText:'Check connection or data version.'}).waitFor();
 assert.equal(await page.evaluate(()=>window.integrationRace.writes()),0);
 await page.evaluate(()=>window.integrationRace.lock());assert.equal(await ir.getByText(/Fuel/).count(),0);
 await page.evaluate(()=>document.querySelector('#integrationRace').remove());
 // Isolated capture panel: superseded speech callbacks and cloud lock.
 await page.evaluate(async()=>{
  const {mountCapture}=await import('/tools/budget/budget-capture-ui.mjs');
  const root=document.createElement('div');root.id='captureRace';document.body.append(root);
  let generation=1,writes=0;window.captureSpeeches=[];
  const old=window.SpeechRecognition;
  window.SpeechRecognition=class{start(){window.captureSpeeches.push(this);}abort(){this.aborted=true;}};
  const api={context:()=>generation,sameContext:c=>c===generation,capture:()=>({templates:[],inbox:[],occasions:[]}),entries:()=>[],saveCapture:async()=>{writes++;}};
  const panel=mountCapture(root,api);
  window.captureRace={lock:()=>{generation++;panel.clear();},writes:()=>writes,restore:()=>{window.SpeechRecognition=old;}};
 });
 const cr=page.locator('#captureRace');await cr.locator('summary').click();
 await cr.getByRole('button',{name:'Start microphone'}).click();await cr.getByRole('button',{name:'Start microphone'}).click();
 await page.evaluate(()=>{window.captureSpeeches[1].onresult({results:[[{transcript:'New 12.50'}]]});window.captureSpeeches[0].onresult({results:[[{transcript:'Old 99.00'}]]});});
 assert.equal(await cr.getByRole('textbox',{name:'Title and amount, e.g. Groceries 12.50'}).inputValue(),'New 12.50');
 assert.equal(await page.evaluate(()=>window.captureSpeeches[0].aborted),true);
 await page.evaluate(()=>window.captureRace.lock());
 await page.evaluate(()=>window.captureSpeeches[1].onresult({results:[[{transcript:'Private'}]]}));
 assert.equal(await cr.getByRole('textbox',{name:'Title and amount, e.g. Groceries 12.50'}).count(),0);
 assert.equal(await page.evaluate(()=>window.captureRace.writes()),0);
 await page.evaluate(()=>{window.captureRace.restore();document.querySelector('#captureRace').remove();});
 // Bank labels are generated in the active locale, even without the global translator.
 // Bank profile lifecycle through the actual import panel, with isolated cloud persistence.
 const bank=page.locator('#bank');
 const bankField=(label,tag)=>bank.locator('label').filter({has:page.getByText(label,{exact:true})}).locator(tag);
 await bank.locator('summary').first().click();
 await bank.getByText('Bank profiles and category rules',{exact:true}).click();
 await bankField('Import source (optional for default account)','input').fill('Test account');
 await bankField('Choose file (CSV)','input').setInputFiles({name:'bank.csv',mimeType:'text/csv',buffer:Buffer.from('Date;Title;Amount\n28.11.2026;Market;-12,34')});
 await bankField('Date','select').waitFor({state:'attached'});
 await bank.getByText('Advanced settings (optional)',{exact:true}).locator('..').evaluate(n=>n.open=true);
 await bankField('Date','select').selectOption('0');
 await bankField('Description','select').selectOption('1');
 await bankField('Amount','select').selectOption('2');
 await bankField('Profile name','input').fill('Initial profile');
 await bank.getByRole('button',{name:'Save profile',exact:true}).click();
 await page.waitForFunction(()=>window.fixture.preferences().profiles.length===1);
 const saved=await page.evaluate(()=>window.fixture.preferences().profiles[0]);
 assert.equal(await bankField('Bank profile','select').inputValue(),saved.id);
 await bank.getByRole('button',{name:'Save profile',exact:true}).click();
 await bank.getByRole('status').filter({hasText:'Settings saved.'}).waitFor();
 assert.equal((await page.evaluate(()=>window.fixture.preferences())).profiles.length,1);
 // Selecting a saved profile clears the CSV mapping controls. Rename without rereading a file.
 await bankField('Bank profile','select').selectOption('');
 await bankField('Bank profile','select').selectOption(saved.id);
 await bankField('Profile name','input').fill('Renamed profile');
 await bank.getByRole('button',{name:'Save profile',exact:true}).click();
 await page.waitForFunction(()=>window.fixture.preferences().profiles[0]?.name==='Renamed profile');
 const renamed=await page.evaluate(()=>window.fixture.preferences().profiles);
 assert.deepEqual(renamed,[{...saved,name:'Renamed profile'}]);
 await page.evaluate(()=>window.fixture.failPreferences(true));
 page.once('dialog',d=>d.accept());await bank.getByRole('button',{name:'Delete profile',exact:true}).click();
 await bank.getByRole('status').filter({hasText:'Settings not saved.'}).waitFor();
 assert.equal(await bankField('Bank profile','select').inputValue(),saved.id);
 assert.deepEqual(await page.evaluate(()=>window.fixture.preferences().profiles),renamed);
 await page.evaluate(()=>window.fixture.failPreferences(false));
 page.once('dialog',d=>d.accept());await bank.getByRole('button',{name:'Delete profile',exact:true}).click();
 await page.waitForFunction(()=>window.fixture.preferences().profiles.length===0);
 assert.equal(await bankField('Bank profile','select').inputValue(),'');
 // Bank replay and protected undo in separate isolated view; original shared fixture untouched.
 await page.evaluate(async()=>{
  const {mountBankImport}=await import('/tools/budget/bank-import-ui.mjs');
  const root=document.createElement('div');root.id='bankRace';document.body.append(root);
  let entries=[],generation=1,writes=0;
  const api={context:()=>generation,sameContext:c=>c===generation,entries:()=>structuredClone(entries),preferences:()=>({profiles:[],rules:[]}),categoryLabel:k=>k,apply:async(c,fn)=>{if(c!==generation)throw Error('session');const result=fn(structuredClone(entries));entries=result.entries;writes++;return result;}};
  const mounted=mountBankImport(root,api);
  window.bankRace={entries:()=>structuredClone(entries),writes:()=>writes,edit:()=>{entries[0].note='Keep';},switch:()=>{generation++;mounted.clear();}};
 });
 const br=page.locator('#bankRace');
 await br.locator('summary').first().click();
 const bf=(label,tag)=>br.locator('label').filter({has:page.getByText(label,{exact:true})}).locator(tag);
 const readBank=async()=>{
  await bf('Import source (optional for default account)','input').fill('Fixture account');
  await bf('Choose file (CSV)','input').setInputFiles({name:'fixture.csv',mimeType:'text/csv',buffer:Buffer.from('Date;Title;Amount\n28.11.2026;Market;-12,34\n29.11.2026;Bus;-3,00')});
  await bf('Date','select').waitFor({state:'attached'});
  await br.getByText('Advanced settings (optional)',{exact:true}).locator('..').evaluate(n=>n.open=true);
  await bf('Date','select').selectOption('0');
  await bf('Description','select').selectOption('1');
  await bf('Amount','select').selectOption('2');
  await br.getByRole('button',{name:'Open preview',exact:true}).click();
 };
 await readBank();
 // Language roundtrip keeps the selected local file, mapping, category override and row choices.
 await br.getByRole('combobox',{name:'Category for row 2'}).selectOption('Auto');
 await br.getByRole('checkbox').nth(1).uncheck();
 await page.evaluate(()=>{window.__toolyaUILocale='de';document.dispatchEvent(new Event('toolya:locale-change'));});
 assert.equal(await br.getByRole('combobox',{name:'Kategorie für Zeile 2'}).inputValue(),'Auto');
 assert.equal(await br.getByRole('checkbox').nth(1).isChecked(),false);
 assert.equal(await bf('Importquelle (optional bei Standardkonto)','input').inputValue(),'Fixture account');
 assert.equal(await bf('Datum','select').inputValue(),'0');
 assert.equal(await bf('Datei auswählen (CSV)','input').evaluate(n=>n.files[0].name),'fixture.csv');
 await br.getByRole('button',{name:'1 Buchungen übernehmen',exact:true}).waitFor();
 await page.evaluate(()=>{window.__toolyaUILocale='en';document.dispatchEvent(new Event('toolya:locale-change'));});
 assert.equal(await br.getByRole('combobox',{name:'Category for row 2'}).inputValue(),'Auto');
 assert.equal(await br.getByRole('checkbox').nth(1).isChecked(),false);
 await br.getByRole('button',{name:'Import 1 transactions',exact:true}).waitFor();
 await br.getByRole('checkbox').nth(1).check();
 // Verify the confirmation uses the active language, without writing on cancellation.
 let prompt='';page.once('dialog',async d=>{prompt=d.message();await d.dismiss();});
 await br.getByRole('button',{name:'Import 2 transactions',exact:true}).click();
 assert.match(prompt,/Save 2 transactions/);assert.equal(await page.evaluate(()=>window.bankRace.writes()),0);
 page.once('dialog',d=>d.accept());await br.getByRole('button',{name:'Import 2 transactions',exact:true}).click();
 await page.waitForFunction(()=>window.bankRace.writes()===1);
 await readBank();
 assert.equal(await br.getByRole('checkbox').count(),2);
 assert.equal(await br.getByRole('button',{name:'Import 0 transactions',exact:true}).isDisabled(),true);
 assert.equal(await page.evaluate(()=>window.bankRace.writes()),1);
 await page.evaluate(()=>window.bankRace.edit());
 page.once('dialog',d=>d.accept());await br.getByRole('button',{name:'Review undo',exact:true}).click();
 await page.waitForFunction(()=>window.bankRace.writes()===2);
 assert.equal((await page.evaluate(()=>window.bankRace.entries())).length,1);
 assert.equal((await page.evaluate(()=>window.bankRace.entries()))[0].note,'Keep');
 await readBank();
 await page.evaluate(()=>window.bankRace.switch());
 assert.equal(await br.getByRole('checkbox').count(),0);
 assert.equal(await page.evaluate(()=>window.bankRace.writes()),2);
 await page.evaluate(()=>document.querySelector('#bankRace').remove());
 await page.locator('#capture summary').click();
 // Exercise microphone callback with an isolated recognition stub, never a real microphone.
 await page.evaluate(()=>{window.SpeechRecognition=class{start(){window.fixtureSpeechLocale=this.lang;this.onresult({results:[[{transcript:'Groceries 12.50'}]]});}};});
 await page.getByRole('button',{name:'Start microphone'}).click();
 assert.equal(await page.evaluate(()=>window.fixtureSpeechLocale),'en-GB');
 assert.equal(await page.getByRole('textbox',{name:'Title and amount, e.g. Groceries 12.50'}).inputValue(),'Groceries 12.50');
 await page.getByRole('button',{name:'Apply text',exact:true}).click();
 assert.equal(await page.locator('#receiptTitle').inputValue(),'Groceries');
 assert.equal(await page.locator('#receiptPrice').inputValue(),'12.50');
 await page.getByRole('button',{name:'Save current fields as template'}).click();
 await page.getByRole('button',{name:'Apply',exact:true}).waitFor();
 await page.locator('#receiptTitle').fill('');await page.getByRole('button',{name:'Apply',exact:true}).click();
 assert.equal(await page.locator('#receiptTitle').inputValue(),'Groceries');
 await page.getByRole('textbox',{name:'Price',exact:true}).fill('2.50');
 await page.getByRole('textbox',{name:'Quantity',exact:true}).fill('500');
 await page.getByRole('button',{name:'Calculate',exact:true}).click();
 await page.getByText('€5.00 / kg',{exact:true}).waitFor();
 await page.getByRole('textbox',{name:'Occasion',exact:true}).fill('Holiday');
 await page.getByRole('button',{name:'Create occasion'}).click();
 await page.getByRole('button',{name:'Assign',exact:true}).waitFor();
 await page.getByRole('button',{name:'Assign',exact:true}).click();
 await page.waitForFunction(()=>window.fixture.state().state.occasions[0]?.bookingIds.includes(1));
 // Real browser file input and FileReader through the production capture panel.
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=','base64');
 await page.getByLabel('Receipt images',{exact:true}).setInputFiles([{name:'receipt-one.png',mimeType:'image/png',buffer:png},{name:'receipt-two.png',mimeType:'image/png',buffer:png}]);
 await page.getByRole('button',{name:'Save images to inbox'}).click();
 await page.waitForFunction(()=>window.fixture.state().state.inbox.length===2);
 await page.getByText('receipt-one.png',{exact:false}).first().waitFor();
 const uploaded=await page.evaluate(()=>window.fixture.state().state.inbox);
 assert.equal(uploaded.length,2);
 assert(uploaded.every(r=>r.photo.startsWith('data:image/png;base64,')));
 // Real ZIP download: both selected inbox files are exported byte-for-byte; no writes.
 const beforeArchive=await page.evaluate(()=>window.fixture.state());
 const zipPromise=page.waitForEvent('download');page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Download all receipt images as ZIP'}).click();
 const zipDownload=await zipPromise;assert.equal(zipDownload.suggestedFilename(),'toolya-receipts.zip');
 const archive=fs.readFileSync(await zipDownload.path());
 let at=0;
 for(let i=1;i<=2;i++){
  assert.equal(archive.readUInt32LE(at),0x04034b50);
  const size=archive.readUInt32LE(at+18),nameLength=archive.readUInt16LE(at+26);
  assert.equal(archive.subarray(at+30,at+30+nameLength).toString(),'inbox-000'+i+'.png');
  assert.deepEqual(archive.subarray(at+30+nameLength,at+30+nameLength+size),png);
  at+=30+nameLength+size;
 }
 assert.equal(archive.readUInt32LE(at),0x02014b50);
 assert.deepEqual(await page.evaluate(()=>window.fixture.state()),beforeArchive);
 // Test production batch OCR orchestration with deterministic local recognition.
 await page.route('**/shared/toolya/receipt-ocr.mjs',route=>route.fulfill({contentType:'text/javascript',body:"export async function loadOcrLibrary(){return {async createWorker(language){window.testOcrLanguage=language;return {async recognize(){if(window.deferOcr)await new Promise(resolve=>{window.releaseOcr=resolve});return {data:{text:'Total 12.50'}}},async terminate(){window.testOcrTerminated=true}}}}}"}));
 await page.getByRole('button',{name:'Review batch with OCR'}).click();
 await page.waitForFunction(()=>window.testOcrTerminated===true);
 assert.equal(await page.evaluate(()=>window.testOcrLanguage),'deu');
 assert.equal(await page.getByText('Total 12.50',{exact:true}).count(),2);
 assert.equal((await page.evaluate(()=>window.fixture.state())).entries.length,1);
 // Delayed browser API callbacks must not affect a replacement view or account.
 await page.evaluate(()=>{window.SpeechRecognition=class{start(){window.delayedSpeech=this;}};});
 await page.getByRole('button',{name:'Start microphone'}).click();
 await page.locator('#capture summary').click();
 await page.locator('#capture summary').click();
 const transcript=page.getByRole('textbox',{name:'Title and amount, e.g. Groceries 12.50'});
 await transcript.fill('New form');
 const captureStatus=page.locator('#capture [role=status]');
 const priorStatus=await captureStatus.textContent();
 await page.evaluate(()=>{window.delayedSpeech.onresult({results:[[{transcript:'STALE PRIVATE'}]]});window.delayedSpeech.onerror();});
 assert.equal(await transcript.inputValue(),'New form');
 assert.equal(await captureStatus.textContent(),priorStatus);
 // Separate fixture for reversible session changes and worker-controlled OCR.
 await page.evaluate(async()=>{
  const {mountCapture}=await import('/tools/budget/budget-capture-ui.mjs');
  const root=document.createElement('div');root.id='raceCapture';document.body.append(root);
  let generation=1,writes=0;
  const capture=window.fixture.state().state;
  const api={context:()=>generation,sameContext:c=>c===generation,capture:()=>structuredClone(capture),entries:()=>[],saveCapture:async()=>{writes++;}};
  const mounted=mountCapture(root,api);
  window.captureRace={switch:()=>{generation++;mounted.render();},writes:()=>writes};
 });
 const race=page.locator('#raceCapture');
 await race.locator('summary').click();
 await race.getByRole('button',{name:'Start microphone'}).click();
 await page.evaluate(()=>window.captureRace.switch());
 await race.getByRole('textbox',{name:'Title and amount, e.g. Groceries 12.50'}).fill('New account');
 await page.evaluate(()=>{window.delayedSpeech.onresult({results:[[{transcript:'OLD ACCOUNT'}]]});window.delayedSpeech.onerror();});
 assert.equal(await race.getByRole('textbox',{name:'Title and amount, e.g. Groceries 12.50'}).inputValue(),'New account');
 for(const change of ['view','session']){
  await page.evaluate(()=>{window.testOcrTerminated=false;window.deferOcr=true;window.releaseOcr=null;});
  await race.getByRole('button',{name:'Review batch with OCR'}).click();
  await page.waitForFunction(()=>typeof window.releaseOcr==='function');
  if(change==='view'){await race.locator('summary').click();await race.locator('summary').click();}
  else await page.evaluate(()=>window.captureRace.switch());
  await page.evaluate(()=>{window.deferOcr=false;window.releaseOcr();});
  await page.waitForFunction(()=>window.testOcrTerminated===true);
  assert.equal(await race.getByText('Total 12.50',{exact:true}).count(),0);
  assert.equal(await page.evaluate(()=>window.captureRace.writes()),0);
 }
 await page.evaluate(()=>document.querySelector('#raceCapture').remove());
 await page.locator('#integrations summary').click();
 await page.getByRole('button',{name:'Load my meter readings'}).click();
 await page.getByText(/Meter A.*17.50/).waitFor();
 assert.equal((await page.evaluate(()=>window.fixture.state())).entries.length,1);
 await page.getByRole('button',{name:'Review my car expenses'}).click();
 await page.getByText(/New.*Fuel/).waitFor();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Confirm',exact:true}).click();
 await page.waitForFunction(()=>window.fixture.state().entries.length===2);
 await page.getByRole('button',{name:'Review my car expenses'}).click();
 await page.getByText(/Imported.*Fuel/).waitFor();
 await page.locator('#household summary').click();
 await page.getByRole('heading',{name:'Test household'}).waitFor();
 assert.equal(await page.getByRole('heading',{name:'Invited household'}).count(),0);
 await page.getByRole('button',{name:'Accept',exact:true}).click();
 await page.getByRole('heading',{name:'Invited household'}).waitFor();
 await page.getByRole('textbox',{name:'Member invitation ID'}).fill('00000000-0000-0000-0000-000000000002');
 await page.getByRole('button',{name:'Invite',exact:true}).click();
 await page.getByText('00000000-0000-0000-0000-000000000002 · Pending',{exact:false}).filter({has:page.getByRole('button',{name:'Remove',exact:true})}).waitFor();
 assert.equal((await page.evaluate(()=>window.fixture.state())).invites.length,2);
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Remove',exact:true}).click();
 await page.waitForFunction(()=>window.fixture.state().invites.length===1);
 await page.getByRole('button',{name:'Leave household'}).waitFor();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Leave household'}).click();
 await page.getByRole('heading',{name:'Invited household'}).waitFor({state:'detached'});
 await page.getByRole('heading',{name:'Test household'}).waitFor();
 assert.equal((await page.evaluate(()=>window.fixture.state())).invites.length,0);
 await page.getByRole('combobox',{name:'Choose expense'}).selectOption('1');
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Share expense'}).click();
 await page.getByRole('button',{name:'Revoke share'}).waitFor();
 const shared=(await page.evaluate(()=>window.fixture.state())).shares[0];assert.equal(shared.cents,1250);assert(!Object.hasOwn(shared,'note'));assert(!Object.hasOwn(shared,'photos'));
 await page.getByRole('button',{name:'Revoke share'}).click();
 await page.waitForFunction(()=>window.fixture.state().shares.length===0);
 // Cancellation deadline survives edit and language roundtrip without altering bookings.
 await page.locator('#planning summary').click();
 await page.getByLabel('Payment schedule').selectOption('contract');
 await page.getByText('Cancellation deadline: 2020-12-01 (passed)',{exact:true}).waitFor();
 await page.getByLabel('Cancel by (optional)').fill('2020-11-30');
 await page.getByRole('button',{name:'Save schedule'}).click();
 await page.waitForFunction(()=>window.fixture.state().planning.plans[0].cancelBy==='2020-11-30');
 await page.getByLabel('Payment schedule').selectOption('contract');
 await page.getByText('Cancellation deadline: 2020-11-30 (passed)',{exact:true}).waitFor();
 await page.evaluate(()=>{window.__toolyaUILocale='de';document.dispatchEvent(new Event('toolya:locale-change'));});
 await page.locator('#planning label').filter({has:page.getByText('Zahlungsplan',{exact:true})}).locator('select').selectOption('contract');
 await page.getByText('Kündigungsfrist: 2020-11-30 (verstrichen)',{exact:true}).waitFor();
 await page.evaluate(()=>{window.__toolyaUILocale='en';document.dispatchEvent(new Event('toolya:locale-change'));});
 // Execute original application entrypoints in the isolated browser, not reimplemented copies.
 const source=fs.readFileSync(path.join(root,'tools/budget/index.html'),'utf8');
 const section=(start,end)=>{const a=source.indexOf(start),b=source.indexOf(end,a+start.length);assert(a>=0&&b>a);return source.slice(a,b);};
 // Exercise the original CSV export functions in Chromium with an empty isolated dataset.
 const csvCode=section('function steuerCsvFeld(value) {','function buildHaushaltsbuchBackup(snapshot) {');
 const csvDialogs=await page.evaluate(async code=>{
  const {translateToolDialog}=await import('/shared/toolya/i18n/interface.mjs');
  const messages=[];
  const exports=Function('getData','alert',code+';return {exportAllBookingsCSV,exportSteuerCSV};')(()=>[],message=>messages.push(translateToolDialog('budget',window.__toolyaUILocale,message)));
  const previous=window.__toolyaUILocale;
  try{for(const locale of ['de','en']){window.__toolyaUILocale=locale;exports.exportAllBookingsCSV();exports.exportSteuerCSV();}}
  finally{window.__toolyaUILocale=previous;}
  return messages;
 },csvCode);
 assert.deepEqual(csvDialogs,['Keine Buchungen für den CSV-Export vorhanden.','Keine steuerrelevanten Buchungen gefunden!','No transactions available for CSV export.','No tax-relevant transactions found.']);
 // Exercise both warranty reminder handlers in Chromium without external navigation.
 const cashflowCsv=await page.evaluate(async code=>{
  const {signedBookingCents}=await import('/tools/budget/budget-relations.mjs');
  const {decimalCents,parseCSV}=await import('/tools/budget/budget-domain.mjs');
  window.toolyaBudgetMoney={signedBookingCents,decimalCents};
  const rows=[{id:1,title:'=1+1',price:-12.5,entryType:'ausgabe'},{id:2,price:12.5,entryType:'ausgabe'},{id:3,price:-2,entryType:'einnahme'},{id:4,price:'invalid',entryType:'ausgabe'},{id:5,price:5,transferId:6}];
  let blob;
  const fakeDocument={createElement:()=>({click(){}})};
  const fakeURL={createObjectURL:value=>{blob=value;return 'blob:fixture';},revokeObjectURL(){}};
  Function('getData','document','URL','setTimeout',code+';exportAllBookingsCSV();')(()=>rows,fakeDocument,fakeURL,()=>{});
  const parsed=parseCSV(await blob.text(),';').slice(1);
  return {safeTitle:parsed[0][2],cashflows:parsed.map(row=>row[20])};
 },csvCode);
 assert.deepEqual(cashflowCsv,{safeTitle:"'=1+1",cashflows:['12.50','-12.50','-2.00','','0.00']});
 const warrantyCode=section('function openGoogleCalendar(id) {','/* --- Export & Import --- */');
 const warrantyDialogs=await page.evaluate(async code=>{
  const {translateToolDialog}=await import('/shared/toolya/i18n/interface.mjs');
  const messages=[];
  const handlers=Function('getData','parseReceiptDate','alert',code+';return {openGoogleCalendar,downloadICS};')(()=>[{id:1,date:'invalid',warrantyMonths:0}],()=>new Date(NaN),message=>messages.push(translateToolDialog('budget',window.__toolyaUILocale,message)));
  const previous=window.__toolyaUILocale;
  try{for(const locale of ['de','en']){window.__toolyaUILocale=locale;handlers.openGoogleCalendar(1);handlers.downloadICS(1);}}
  finally{window.__toolyaUILocale=previous;}
  return messages;
 },warrantyCode);
 assert.deepEqual(warrantyDialogs,Array(2).fill('Für diesen Beleg fehlt ein gültiges Kaufdatum oder eine Garantiedauer.').concat(Array(2).fill('This receipt lacks a valid purchase date or warranty duration.')));
 // Reject unsupported and oversized files before replacing existing receipt images.
 const photoCode=section('function loadPhotosToCanvas(event) {','function clearReceiptPhotos() {');
 const photoResults=await page.evaluate(async code=>{
  const {translateToolDialog}=await import('/shared/toolya/i18n/interface.mjs');
  const messages=[];
  const run=Function('alert','let pendingInboxReceipt=null;let currentUploadedPhotos=["existing"];'+code+';return {loadPhotosToCanvas,photos:()=>currentUploadedPhotos};')(message=>messages.push(translateToolDialog('budget',window.__toolyaUILocale,message)));
  const previous=window.__toolyaUILocale,cleared=[];
  try{for(const locale of ['de','en']){window.__toolyaUILocale=locale;for(const file of [{type:'text/plain',size:1},{type:'image/png',size:4194305}]){const target={files:[file],value:'selected'};run.loadPhotosToCanvas({target});cleared.push(target.value);}}}
  finally{window.__toolyaUILocale=previous;}
  return {messages,cleared,photos:run.photos()};
 },photoCode);
 assert.deepEqual(photoResults,{messages:['Bitte nur JPG-, PNG-, GIF- oder WebP-Bilder auswählen. Bereits vorhandene Belegbilder bleiben erhalten.','Die ausgewählten Belegbilder sind zusammen zu groß (maximal 4 MB). Bitte kleinere Fotos auswählen. Bereits vorhandene Belegbilder bleiben erhalten.','Select JPG, PNG, GIF or WebP images only. Existing receipt images will be kept.','The selected receipt images are too large together (maximum 4 MB). Choose smaller photos. Existing receipt images will be kept.'],cleared:['','','',''],photos:['existing']});
 const composedBackupDialogs=await page.evaluate(async()=>{
  const {translateToolDialog}=await import('/shared/toolya/i18n/interface.mjs');
  const details=['Dies ist kein Haushaltsbuch-Backup.','Unbekanntes Backup-Format','Ungültiger Backup-Bereich: bankPreferences','Ungültige Einträge im Backup-Bereich: data','Private detail: 001'];
  return ['de','en'].map(locale=>details.map(detail=>translateToolDialog('budget',locale,'Cloud-Import fehlgeschlagen: '+detail)));
 });
 assert.deepEqual(composedBackupDialogs,[
  ['Dies ist kein Haushaltsbuch-Backup.','Unbekanntes Backup-Format','Ungültiger Backup-Bereich: bankPreferences','Ungültige Einträge im Backup-Bereich: data','Private detail: 001'].map(detail=>'Cloud-Import fehlgeschlagen: '+detail),
  ['This is not a household budget backup.','Unknown backup format','Invalid backup section: bankPreferences','Invalid entries in backup section: data','Private detail: 001'].map(detail=>'Cloud import failed: '+detail)
 ]);
 const safeImportCode=section('async function toolyaSafeCloudImport(snapshot) {','function toolyaCloudBlock(state) {');
 const sessionRace=await page.evaluate(async code=>{
  let writes=0,confirmations=0;
  const controller={ready:true,revision:1,sessionGeneration:1,replace:async()=>{writes++;}};
  const replacement={...controller};
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  const loadModule=async()=>{await gate;return {confirmCloudReplacement:async()=>{confirmations++;return {status:'confirmed'};},validateBudgetSnapshot:x=>x};};
  const run=Function('controller','replacement','loadModule', 'let toolyaCloudReady=true,toolyaCloudUserId="A",toolyaCloudController=controller;'+code.replaceAll('await import(', 'await loadModule(')+';return {start:()=>toolyaSafeCloudImport({entries:[],budgets:{},goals:[]}),switchAccount:()=>{toolyaCloudController=replacement;toolyaCloudUserId="B";}};')(controller,replacement,loadModule);
  const pending=run.start();run.switchAccount();release();
  let rejected=false;try{await pending;}catch{rejected=true;}
  return {rejected,writes,confirmations};
 },safeImportCode);
 assert.deepEqual(sessionRace,{rejected:true,writes:0,confirmations:0});
 const backupCode=section('function buildHaushaltsbuchBackup(snapshot) {','async function exportPDF()');
 const delayedBackup=await page.evaluate(async code=>{
  let callback,writes=0,confirmations=0,alerts=0;
  const reader=class {readAsText(){callback=()=>this.onload({target:{result:'{}'}});}};
  const fixture=Function('FileReader','toolyaSafeCloudImport','confirm','alert','let toolyaCloudReady=true,toolyaCloudUserId="A",toolyaCloudController={ready:true,revision:1,sessionGeneration:1};'+code+';return {start:()=>importBackup({target:{files:[{size:2}],value:"file"}}),switchAccount:()=>{toolyaCloudUserId="B";toolyaCloudController={ready:true,revision:1,sessionGeneration:1};}};')(reader,async()=>{writes++;return true;},()=>{confirmations++;return true;},()=>{alerts++;});
  fixture.start();fixture.switchAccount();await callback();return {writes,confirmations,alerts};
 },backupCode);
 assert.deepEqual(delayedBackup,{writes:0,confirmations:0,alerts:1});
 await page.evaluate(async code=>{
  const {validateCapture,bookingCapturePatch}=await import('/tools/budget/budget-capture.mjs');
  const {validatePlanning}=await import('/tools/budget/budget-planning.mjs');
  const {validateBudgetSnapshot}=await import('/shared/toolya/cloud-controller.mjs');
  window.toolyaBudgetValidateCapture=validateCapture;window.toolyaBudgetValidatePlanning=validatePlanning;
  const fixture=window.fixture.state(),row=fixture.state.inbox[0];
  const booking={id:999,accountId:'trip',title:'Receipt',date:'2026-02-02',price:12.5,category:'Food',photos:[row.photo]};
  const initial={accounts:[{id:'trip',name:'Trip',openingCents:13500}],entries:fixture.entries,budgets:{Food:50},goals:[{id:1,title:'Goal'}],capture:fixture.state,planning:validatePlanning({}),bankPreferences:{profiles:[],rules:[]},cleverSparen:{}};
  const patch=bookingCapturePatch([...initial.entries,booking],initial.capture,row.id,999);
  let snapshot=validateBudgetSnapshot({...initial,...patch}),writes=0,allow=true;
  const getData=()=>snapshot.entries,getBudgets=()=>snapshot.budgets,getSavingsGoals=()=>snapshot.goals,toolyaCloudSnapshot=()=>structuredClone(snapshot);
  const toolyaSafeCloudImport=async next=>{snapshot=structuredClone(validateBudgetSnapshot(next));writes++;return true;};
  const renderApp=()=>{};
  const confirm=()=>allow,alert=()=>{};
  const functions=Function('getData','getBudgets','getSavingsGoals','toolyaCloudSnapshot','toolyaSafeCloudImport','renderApp','confirm','alert','const toolyaCloudReady=true,toolyaCloudUserId="fixture",toolyaCloudController={ready:true,revision:1,sessionGeneration:1};'+code+';return {exportBackup,importBackup};')(getData,getBudgets,getSavingsGoals,toolyaCloudSnapshot,toolyaSafeCloudImport,renderApp,confirm,alert);
  const input=document.createElement('input');input.type='file';input.id='testBackupInput';input.addEventListener('change',functions.importBackup);document.body.append(input);
  window.backupFixture={export:()=>functions.exportBackup(),state:()=>structuredClone(snapshot),writes:()=>writes,replace:()=>{snapshot={entries:[],budgets:{},goals:[]}},allow:v=>{allow=v}};
  if(snapshot.capture.inbox.some(r=>r.id===row.id)||snapshot.entries.find(r=>r.id===999).inboxReceiptId!==row.id)throw Error('atomic patch');
  if(initial.capture.inbox.length!==2)throw Error('mutated input');
 },backupCode);
 const original=await page.evaluate(()=>window.backupFixture.state());
 const [download]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>window.backupFixture.export())]);
 const backupFile=await download.path();assert(backupFile);
 const backup=JSON.parse(fs.readFileSync(backupFile,'utf8'));assert.deepEqual(backup.accounts,original.accounts);assert.equal(backup.format,'helferlein-haushaltsbuch');assert.equal(backup.data.find(r=>r.id===999).inboxReceiptId,original.entries.find(r=>r.id===999).inboxReceiptId);
 await page.evaluate(()=>window.backupFixture.replace());
 await page.locator('#testBackupInput').setInputFiles(backupFile);
 await page.waitForFunction(()=>window.backupFixture.writes()===1);
 assert.deepEqual(await page.evaluate(()=>window.backupFixture.state()),original);
 // Legacy version-1 backups without accounts must preserve existing accounts.
 const legacy={...backup};delete legacy.accounts;
 await page.locator('#testBackupInput').setInputFiles({name:'legacy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(legacy))});
 await page.waitForFunction(()=>window.backupFixture.writes()===2);
 assert.deepEqual(await page.evaluate(()=>window.backupFixture.state()),original);
 // Older pre-import safety downloads used the raw cloud snapshot.
 await page.evaluate(()=>window.backupFixture.replace());
 await page.locator('#testBackupInput').setInputFiles({name:'legacy-cloud.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(original))});
 await page.waitForFunction(()=>window.backupFixture.writes()===3);
 assert.deepEqual(await page.evaluate(()=>window.backupFixture.state()),original);
 await page.evaluate(()=>window.backupFixture.allow(false));
 await page.locator('#testBackupInput').setInputFiles(backupFile);
 await page.waitForFunction(()=>document.querySelector('#testBackupInput').value==='');
 assert.equal(await page.evaluate(()=>window.backupFixture.writes()),3);
 await page.evaluate(()=>window.fixture.lock());assert.equal(await page.getByRole('heading',{name:'Test household'}).count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS: isolated budget module UI regression C/D');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;server.close();});
