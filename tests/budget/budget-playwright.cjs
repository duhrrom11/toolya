// Isolated real Chromium UI regression. No external network or production data.
const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve('.');
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(url.pathname==='/fixture')return res.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><html><body><input id="receiptTitle"><input id="receiptStore"><input id="receiptPrice"><select id="receiptCategory"><option>Food</option></select><select id="receiptOcrLanguage"><option>deu</option></select><div id="capture"></div><div id="integrations"></div><div id="household"></div></body></html>');
 const file=path.resolve(root,'.'+url.pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
 res.writeHead(200,{'content-type':'text/javascript'}).end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage();await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/fixture');
 await page.evaluate(async()=>{
  window.__toolyaUILocale='en';
  const {mountCapture}=await import('/tools/budget/budget-capture-ui.mjs');
  const {mountIntegrations}=await import('/tools/budget/budget-integrations-ui.mjs');
  const {mountHousehold}=await import('/tools/budget/budget-household-ui.mjs');
  const {validateCapture}=await import('/tools/budget/budget-capture.mjs');
  const uid='00000000-0000-0000-0000-000000000001',hid='10000000-0000-0000-0000-000000000001';
  const ctx={user:uid};let active=true;
  let state=validateCapture({}),entries=[{id:1,title:'Private expense',date:'2026-01-01',price:12.5,category:'Food',note:'SECRET',photos:[]}],shares=[];
  const api={context:()=>ctx,sameContext:c=>active&&c===ctx,capture:()=>structuredClone(state),entries:()=>structuredClone(entries),saveCapture:async(c,fn)=>{if(!api.sameContext(c))throw Error('session');state=validateCapture(fn(structuredClone(state)));},openInbox:async()=>{},readSource:async(c,tool)=>tool==='zaehlerstaende-erfassen'?{readings:[{id:1,type:'Strom',name:'Meter A',date:'2026-01-01',value:100},{id:2,type:'Strom',name:'Meter A',date:'2026-02-01',value:150}],tarifs:{Strom:{priceHT:.35,priceNT:.25}}}:{events:[{id:88,carId:1,title:'Fuel',date:'2026-02-01',cost:42.5}]},apply:async(c,fn)=>{entries=fn(structuredClone(entries)).entries;}};
  const client={auth:{getUser:async()=>({data:{user:{id:uid,email:'test@example.invalid',email_confirmed_at:'2026-01-01',is_anonymous:false}},error:null})},from(table){let mode='read',payload,filters={};const q={select(){return q},insert(v){mode='insert';payload=v;return q},delete(){mode='delete';return q},eq(k,v){filters[k]=v;return q},single(){return q},then(resolve,reject){try{let data=[];if(table==='budget_households')data=[{id:hid,owner_id:uid,title:'Test household'}];if(table==='budget_household_shares'){if(mode==='insert'){shares.push(payload);data=payload;}else if(mode==='delete'){shares=shares.filter(s=>String(s.booking_id)!==String(filters.booking_id));data={booking_id:filters.booking_id};}else data=structuredClone(shares);}return Promise.resolve({data,error:null}).then(resolve,reject);}catch(e){return Promise.reject(e).then(resolve,reject);}}};return q;}};
  mountCapture(document.querySelector('#capture'),api);mountIntegrations(document.querySelector('#integrations'),api);const household=mountHousehold(document.querySelector('#household'),api,client);
  window.fixture={state:()=>structuredClone({state,entries,shares}),lock:()=>{active=false;household.clear();}};
 });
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
 await page.route('**/shared/toolya/receipt-ocr.mjs',route=>route.fulfill({contentType:'text/javascript',body:"export async function loadOcrLibrary(){return {async createWorker(language){window.testOcrLanguage=language;return {async recognize(){return {data:{text:'Total 12.50'}}},async terminate(){window.testOcrTerminated=true}}}}}"}));
 await page.getByRole('button',{name:'Review batch with OCR'}).click();
 await page.waitForFunction(()=>window.testOcrTerminated===true);
 assert.equal(await page.evaluate(()=>window.testOcrLanguage),'deu');
 assert.equal(await page.getByText('Total 12.50',{exact:true}).count(),2);
 assert.equal((await page.evaluate(()=>window.fixture.state())).entries.length,1);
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
 await page.getByRole('combobox',{name:'Choose expense'}).selectOption('1');
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Share expense'}).click();
 await page.getByRole('button',{name:'Revoke share'}).waitFor();
 const shared=(await page.evaluate(()=>window.fixture.state())).shares[0];assert.equal(shared.cents,1250);assert(!Object.hasOwn(shared,'note'));assert(!Object.hasOwn(shared,'photos'));
 await page.getByRole('button',{name:'Revoke share'}).click();
 await page.waitForFunction(()=>window.fixture.state().shares.length===0);
 // Execute original application entrypoints in the isolated browser, not reimplemented copies.
 const source=fs.readFileSync(path.join(root,'tools/budget/index.html'),'utf8');
 const section=(start,end)=>{const a=source.indexOf(start),b=source.indexOf(end,a+start.length);assert(a>=0&&b>a);return source.slice(a,b);};
 const backupCode=section('function exportBackup() {','async function exportPDF()');
 await page.evaluate(async code=>{
  const {validateCapture,bookingCapturePatch}=await import('/tools/budget/budget-capture.mjs');
  const {validatePlanning}=await import('/tools/budget/budget-planning.mjs');
  const {validateBudgetSnapshot}=await import('/shared/toolya/cloud-controller.mjs');
  window.toolyaBudgetValidateCapture=validateCapture;window.toolyaBudgetValidatePlanning=validatePlanning;
  const fixture=window.fixture.state(),row=fixture.state.inbox[0];
  const booking={id:999,title:'Receipt',date:'2026-02-02',price:12.5,category:'Food',photos:[row.photo]};
  const initial={entries:fixture.entries,budgets:{Food:50},goals:[{id:1,title:'Goal'}],capture:fixture.state,planning:validatePlanning({}),bankPreferences:{profiles:[],rules:[]},cleverSparen:{}};
  const patch=bookingCapturePatch([...initial.entries,booking],initial.capture,row.id,999);
  let snapshot=validateBudgetSnapshot({...initial,...patch}),writes=0,allow=true;
  const getData=()=>snapshot.entries,getBudgets=()=>snapshot.budgets,getSavingsGoals=()=>snapshot.goals,toolyaCloudSnapshot=()=>structuredClone(snapshot);
  const toolyaSafeCloudImport=async next=>{snapshot=structuredClone(validateBudgetSnapshot(next));writes++;return true;};
  const renderApp=()=>{};
  const confirm=()=>allow,alert=()=>{};
  const functions=Function('getData','getBudgets','getSavingsGoals','toolyaCloudSnapshot','toolyaSafeCloudImport','renderApp','confirm','alert',code+';return {exportBackup,importBackup};')(getData,getBudgets,getSavingsGoals,toolyaCloudSnapshot,toolyaSafeCloudImport,renderApp,confirm,alert);
  const input=document.createElement('input');input.type='file';input.id='testBackupInput';input.addEventListener('change',functions.importBackup);document.body.append(input);
  window.backupFixture={export:()=>functions.exportBackup(),state:()=>structuredClone(snapshot),writes:()=>writes,replace:()=>{snapshot={entries:[],budgets:{},goals:[]}},allow:v=>{allow=v}};
  if(snapshot.capture.inbox.some(r=>r.id===row.id)||snapshot.entries.find(r=>r.id===999).inboxReceiptId!==row.id)throw Error('atomic patch');
  if(initial.capture.inbox.length!==2)throw Error('mutated input');
 },backupCode);
 const original=await page.evaluate(()=>window.backupFixture.state());
 const downloadPromise=page.waitForEvent('download');await page.evaluate(()=>window.backupFixture.export());const download=await downloadPromise;
 const backupFile=await download.path();assert(backupFile);
 const backup=JSON.parse(fs.readFileSync(backupFile,'utf8'));assert.equal(backup.format,'helferlein-haushaltsbuch');assert.equal(backup.data.find(r=>r.id===999).inboxReceiptId,original.entries.find(r=>r.id===999).inboxReceiptId);
 await page.evaluate(()=>window.backupFixture.replace());
 await page.locator('#testBackupInput').setInputFiles(backupFile);
 await page.waitForFunction(()=>window.backupFixture.writes()===1);
 assert.deepEqual(await page.evaluate(()=>window.backupFixture.state()),original);
 await page.evaluate(()=>window.backupFixture.allow(false));
 await page.locator('#testBackupInput').setInputFiles(backupFile);
 await page.waitForFunction(()=>document.querySelector('#testBackupInput').value==='');
 assert.equal(await page.evaluate(()=>window.backupFixture.writes()),1);
 await page.evaluate(()=>window.fixture.lock());assert.equal(await page.getByRole('heading',{name:'Test household'}).count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS: isolated budget module UI regression C/D');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;server.close();});
