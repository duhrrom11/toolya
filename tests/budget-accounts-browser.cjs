const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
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
 await page.getByLabel('Zielkonto',{exact:true}).selectOption({label:'Giro'});
 // Changing the destination invalidates the old preview.
 await page.getByRole('button',{name:/Vorschau/}).click();
 await page.getByRole('button',{name:'1 Buchungen übernehmen'}).click();
 await page.waitForFunction(()=>window.state().entries.length===3);
 state=await page.evaluate(()=>window.state());assert.equal(state.entries.find(r=>r.title==='Test').accountId,state.accounts[0].id);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.close();
 }
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1});
