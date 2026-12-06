const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
// Exercise the original form markup and original save/reset handlers, with only the cloud boundary mocked.
const fixture=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:12px}input,select,button{max-width:100%;box-sizing:border-box}label{display:block}</style><section id="accounts"></section><label>Booking account<select id="picker"></select></label><section id="bank"></section><script type="module">
import {mountAccounts} from '/tools/budget/budget-accounts-ui.mjs';
import {mountBankImport} from '/tools/budget/bank-import-ui.mjs';
let accounts=[],entries=[];const ctx={};const api={context:()=>ctx,sameContext:c=>c===ctx,accounts:()=>structuredClone(accounts),entries:()=>structuredClone(entries),preferences:()=>({profiles:[],rules:[]}),categoryLabel:k=>k,saveAccounts:async(c,f)=>{accounts=f(accounts)},apply:async(c,f)=>{const r=f(entries);entries=r.entries;return r}};
window.state=()=>({accounts,entries});window.__toolyaUILocale='de';
mountAccounts(document.querySelector('#accounts'),document.querySelector('#picker'),api).render();
mountBankImport(document.querySelector('#bank'),api);
</script>`;
(async()=>{
 const server=http.createServer(async(req,res)=>{try{if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end(fixture)}if(!/^\/tools\/budget\/[a-z-]+\.mjs$/.test(req.url)){res.statusCode=404;return res.end()}res.setHeader('Content-Type','text/javascript');res.end(await fs.readFile(path.join(root,req.url)));}catch{res.statusCode=500;res.end()}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
 browser=await chromium.launch({headless:true});
 for(const width of [360,390,768]){
 const page=await browser.newPage({viewport:{width,height:844},isMobile:width<768,hasTouch:true});
 page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.getByText('Konto hinzufügen',{exact:true}).click();
 await page.getByLabel('Kontoname',{exact:true}).fill('Giro');
 await page.getByLabel('Anfangssaldo',{exact:true}).fill('100,00');
 await page.getByRole('button',{name:'Konto speichern'}).click();
 await page.waitForFunction(()=>window.state().accounts.length===1);
 await page.locator('#picker').selectOption({label:'Giro'});
 await page.getByText('Geld umbuchen',{exact:true}).click();
 await page.getByLabel('Betrag',{exact:true}).fill('20,00');
 await page.getByRole('button',{name:'Umbuchung speichern'}).click();
 await page.waitForFunction(()=>window.state().entries.length===2);
 let state=await page.evaluate(()=>window.state());assert.equal(state.entries[0].transferId,state.entries[1].id);
 await page.getByText('Buchungen importieren',{exact:true}).click();
 await page.locator('input[type=file]').setInputFiles({name:'test.csv',mimeType:'text/csv',buffer:Buffer.from('Datum;Buchungstext;Betrag\n2026-12-01;Test;10,50')});
 await page.getByRole('button',{name:'1 Buchungen übernehmen'}).waitFor();
 const accountSelect=page.locator('#budget-import-account');
 await accountSelect.selectOption('default');
 await page.getByRole('button',{name:/Vorschau/}).click();
 await page.getByRole('button',{name:'1 Buchungen übernehmen'}).waitFor();
 const previewCheck=page.locator('#bank input[type=checkbox]').first();
 assert.equal(await previewCheck.isChecked(),true);
 assert.equal(await accountSelect.locator('option[value=default]').textContent(),'Standardkonto');
 assert.ok((await page.locator('#bank').textContent()).includes('10,50 €'));
 await page.evaluate(()=>{window.__toolyaUILocale='en';document.dispatchEvent(new Event('toolya:locale-change'));});
 assert.equal(await accountSelect.locator('option[value=default]').textContent(),'Default account');
 assert.equal(await accountSelect.inputValue(),'default');
 assert.equal(await previewCheck.isChecked(),true);
 await page.getByRole('button',{name:'Import 1 transactions'}).waitFor();
 assert.ok((await page.locator('#bank').textContent()).includes('10.50 €'));
 assert.equal(await accountSelect.locator('option').filter({hasText:'Giro'}).count(),1);
 await page.evaluate(()=>{window.__toolyaUILocale='de';document.dispatchEvent(new Event('toolya:locale-change'));});
 assert.equal(await accountSelect.locator('option[value=default]').textContent(),'Standardkonto');
 assert.equal(await previewCheck.isChecked(),true);
 assert.ok((await page.locator('#bank').textContent()).includes('10,50 €'));
 await page.locator('#budget-import-account').selectOption({label:'Giro'});
 // Changing the destination invalidates the old preview.
 await page.getByRole('button',{name:/Vorschau/}).click();
 await page.getByRole('button',{name:'1 Buchungen übernehmen'}).click();
 await page.waitForFunction(()=>window.state().entries.length===3);
 state=await page.evaluate(()=>window.state());assert.equal(state.entries.find(r=>r.title==='Test').accountId,state.accounts[0].id);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const source=await fs.readFile(path.join(root,'tools/budget/index.html'),'utf8');
 const section=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return source.slice(i,j)};
 const code=section('async function saveReceipt() {','function editReceipt(')+section('function updateFormUI() {','/* --- Chart.js Initialisierung --- */')+section('function resetForm() {','async function deleteReceipt(')+section('async function toolyaCloudSave(patch) {','// Read and update the same verified cloud document');
 await page.evaluate(({source,code})=>{
 const doc=new DOMParser().parseFromString(source,'text/html');
 const form=document.createElement('section');form.id='original-form';
 for(const id of ['receiptAccount','receiptTitle','receiptStore','receiptDate','receiptPrice','receiptCategory','receiptPaymentMethod','receiptWarranty','receiptReturnDays','receiptLifespan','receiptSN','receiptLocation','receiptIsFixkosten','receiptIsTax','receiptNote','receiptPhotoInput','uploadGalleryPreview','canvasEditor','ocrStatus','formTitle','saveBtn','cancelEditBtn']){
 const n=doc.getElementById(id);if(!n)throw Error('Missing original control '+id);form.append(n.closest('[data-budget-purchase-detail]')||n);
 }
 for(const n of doc.querySelectorAll('input[name=entryType]'))form.append(n);
 document.body.append(form);
 const picker=form.querySelector('#receiptAccount');picker.add(new Option('Giro','giro'));
 let snapshot={entries:[],accounts:[{id:'giro',name:'Giro',openingCents:0}]};
 const controller={snapshot:()=>structuredClone(snapshot),replace:async next=>{snapshot=structuredClone(next)}};
 const pre='let toolyaCloudReady=true,toolyaCloudController=controller,receiptSaveBusy=false,photoReadFailed=false,pendingPhotoReads=0,currentUploadedPhotos=[],editingReceiptId=null,pendingInboxReceipt=null,ocrGeneration=0,photoReadGeneration=0,rawImage=null,budgetEditDisplayTitle=null;';
 const bindings={controller,parseReceiptDate:s=>new Date(s),getData:()=>controller.snapshot().entries,safeReceiptPhoto:()=>true,nextReceiptId:rows=>rows.length+1,renderApp:()=>{},toolyaCloudBlock:()=>{throw Error('cloud blocked')}};
 const handlers=Function(...Object.keys(bindings),pre+code+';async function saveData(entries){return toolyaCloudSave({entries})} return {saveReceipt,updateFormUI};')(...Object.values(bindings));
 window.formSnapshot=()=>controller.snapshot();window.updateFormUI=handlers.updateFormUI;window.saveReceipt=handlers.saveReceipt;
 },{source,code});
 await page.locator('#receiptAccount').selectOption('giro');
 await page.locator('#receiptTitle').fill('Gehalt');
 await page.locator('#receiptDate').fill('2026-12-01');
 await page.locator('#receiptPrice').fill('100');
 await page.evaluate(()=>{document.querySelector('#receiptWarranty').value='-1';document.querySelector('input[name=entryType][value=einnahme]').checked=true;window.updateFormUI()});
 assert.ok(await page.locator('#original-form [data-budget-purchase-detail]').evaluateAll(nodes=>nodes.length===3&&nodes.every(n=>n.classList.contains('hidden'))));
 await page.evaluate(()=>window.saveReceipt());
 let saved=await page.evaluate(()=>window.formSnapshot());
 assert.equal(saved.entries.length,1);assert.equal(saved.entries[0].accountId,'giro');assert.equal(saved.entries[0].warrantyMonths,0);assert.equal(saved.entries[0].entryType,'einnahme');
 await page.locator('#receiptTitle').fill('Einkauf');
 await page.locator('#receiptPrice').fill('12');
 await page.evaluate(()=>{document.querySelector('#receiptWarranty').value='';document.querySelector('#receiptReturnDays').value='';document.querySelector('#receiptLifespan').value='';return window.saveReceipt()});
 saved=await page.evaluate(()=>window.formSnapshot());assert.equal(saved.entries.length,2);assert.equal(saved.entries.find(r=>r.title==='Einkauf').entryType,'ausgabe');
 await page.close();
 }
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1});
