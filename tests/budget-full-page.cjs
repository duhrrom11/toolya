const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..');
const output=path.join(root,'test-results/budget-full-page');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const mock=`import {validateBudgetSnapshot} from './cloud-controller.mjs';
let data={entries:[],budgets:{},goals:[],accounts:[]},revision=1;
export async function prepareCloudTool(){return {controller:{ready:true,sessionGeneration:1,get revision(){return revision},snapshot:()=>structuredClone(data),replace:async next=>{validateBudgetSnapshot(next);data=structuredClone(next);revision++;return {status:'confirmed'}},invalidate(){this.ready=false}}}}
`;
const auth=`const user={id:'00000000-0000-4000-8000-000000000001',email:'preview@example.invalid',is_anonymous:false};const auth={getUser:async()=>({data:{user}}),getSession:async()=>({data:{session:{user}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})};const client={auth,from(){throw Error('Unmocked backend operation')},rpc(){throw Error('Unmocked RPC')}};window.supabase={createClient:()=>client};window.supabaseClient=client;window.toolyaAuth={get:()=>client,forClient:()=>auth};`;
(async()=>{
 await fs.mkdir(output,{recursive:true});
 const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost');let p=path.resolve(root,'.'+u.pathname);
 if(!p.startsWith(root+path.sep))return res.writeHead(403).end();
 if(u.pathname.endsWith('/'))p=path.join(p,'index.html');
 res.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');
 if(u.pathname==='/shared/toolya/cloud-tool-adapters.mjs')return res.end(mock);
 if(u.pathname==='/shared/toolya/supabase-client.js')return res.end(auth);
 res.end(await fs.readFile(p));
 }catch{return res.writeHead(404).end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;const failures=[];
 try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:!process.argv.includes('--interactive')});
 if(process.argv.includes('--interactive')){
 const page=await browser.newPage({serviceWorkers:'block',locale:'de-DE'});
 await page.route('**/*',route=>{const req=route.request(),u=new URL(req.url());return u.origin===origin||(req.method()==='GET'&&['script','stylesheet','font'].includes(req.resourceType())&&['cdn.tailwindcss.com','cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))?route.continue():route.abort()});
 await page.addInitScript(()=>{document.addEventListener('DOMContentLoaded',()=>{const banner=document.createElement('div');banner.textContent='ISOLIERTE TESTVERSION – nur Beispieldaten, keine Cloud-Speicherung';banner.style.cssText='position:sticky;top:0;z-index:99999;background:#fff3cd;color:#392900;padding:8px;text-align:center;font-weight:bold';document.body.prepend(banner)})});
 await page.goto(origin+'/tools/budget/');
 console.log('Isolated preview: use the opened Chromium window only. Close it to stop.');
 await new Promise(resolve=>page.once('close',resolve));
 return;
 }
 for(const width of [360,390,768,1440]){
 const page=await browser.newPage({viewport:{width,height:900},isMobile:width<768,hasTouch:width<768,serviceWorkers:'block',locale:'de-DE'});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 // Only static CDN assets may leave the loopback origin. No API calls or external writes.
 await page.route('**/*',route=>{const req=route.request(),u=new URL(req.url());return u.origin===origin|| (req.method()==='GET'&&['script','stylesheet','font'].includes(req.resourceType())&&['cdn.tailwindcss.com','cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))?route.continue():route.abort()});
 page.on('dialog',d=>d.dismiss());
 try{
 await page.goto(origin+'/tools/budget/',{waitUntil:'load'});
 await page.waitForFunction(()=>{try{return Array.isArray(window.toolyaCleverBudget.snapshot().entries)}catch{return false}});
 await page.locator('#receiptTitle').waitFor();
 await page.locator('#budgetAccounts').getByText('Konto hinzufügen',{exact:true}).click();
 await page.getByLabel('Kontoname',{exact:true}).fill('Vorschau Giro');
 await page.getByLabel('Anfangssaldo',{exact:true}).fill('1.234,56');
 const panel=page.locator('#budgetAccounts');
 const switchLanguage=async lang=>{
   await page.locator('.ty-tool-language [data-tool-locale="'+lang+'"]').first().click();
   await page.waitForFunction(lang=>window.__toolyaUILocale===lang,lang);
 };
 // Real UI switch: preserve the entire draft, including the original numeric syntax.
 await switchLanguage('en');
 assert.equal(await panel.getByLabel('Account name',{exact:true}).inputValue(),'Vorschau Giro');
 assert.equal(await panel.getByLabel('Opening balance',{exact:true}).inputValue(),'1.234,56');
 assert.equal(await panel.locator('#budget-opening-format').textContent(),'Amount format: 1.234,56');
 assert.ok(await panel.locator('details').first().evaluate(n=>n.open));
 await panel.getByRole('button',{name:'Save account',exact:true}).click();
 await page.waitForFunction(()=>window.toolyaCleverBudget.snapshot().accounts.length===1);
 assert.equal(await page.evaluate(()=>window.toolyaCleverBudget.snapshot().accounts[0].openingCents),123456);
 await panel.getByText('Transfer money',{exact:true}).click();
 await panel.getByLabel('From account',{exact:true}).selectOption('default');
 await panel.getByLabel('To account',{exact:true}).selectOption({label:'Vorschau Giro'});
 await panel.getByLabel('Amount',{exact:true}).fill('1,234.50');
 await panel.getByLabel('Date',{exact:true}).fill('2026-12-01');
 await page.locator('#receiptAccount').selectOption({label:'Vorschau Giro'});
 await switchLanguage('de');
 assert.equal(await panel.getByLabel('Betrag',{exact:true}).inputValue(),'1,234.50');
 assert.equal(await panel.locator('#budget-transfer-format').textContent(),'Betragsformat: 1,234.56');
 assert.equal(await panel.getByLabel('Datum',{exact:true}).inputValue(),'2026-12-01');
 assert.equal(await panel.getByLabel('Von Konto',{exact:true}).inputValue(),'default');
 const accountId=await page.evaluate(()=>window.toolyaCleverBudget.snapshot().accounts[0].id);
 assert.equal(await panel.getByLabel('Auf Konto',{exact:true}).inputValue(),accountId);
 assert.equal(await page.locator('#receiptAccount').inputValue(),accountId);
 assert.ok(await panel.locator('details').nth(1).evaluate(n=>n.open));
 // Clearing the numeric draft opts into the currently visible format; incomplete values remain intact.
 await panel.getByLabel('Betrag',{exact:true}).fill('');
 assert.equal(await panel.locator('#budget-transfer-format').textContent(),'Betragsformat: 1.234,56');
 await panel.getByLabel('Betrag',{exact:true}).fill('12,');
 await switchLanguage('en');
 assert.equal(await panel.getByLabel('Amount',{exact:true}).inputValue(),'12,');
 await panel.getByRole('button',{name:'Save transfer',exact:true}).click();
 await panel.getByText('Change not saved. Check inputs.',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.toolyaCleverBudget.snapshot().entries.length),0);
 await switchLanguage('de');
 await panel.getByText('Änderung nicht gespeichert. Eingaben prüfen.',{exact:true}).waitFor();
 await panel.getByLabel('Betrag',{exact:true}).fill('20,00');
 await switchLanguage('en');
 await panel.getByRole('button',{name:'Save transfer',exact:true}).click();
 await page.waitForFunction(()=>window.toolyaCleverBudget.snapshot().entries.length===2);
 assert.ok(await page.evaluate(()=>window.toolyaCleverBudget.snapshot().entries.every(r=>r.price===20)));
 await switchLanguage('de');
 await page.waitForFunction(()=>window.toolyaCleverBudget.snapshot().accounts.length===1);
 await page.locator('#receiptAccount').selectOption({label:'Vorschau Giro'});
 await page.locator('#receiptTitle').fill('Vorschau Gehalt');
 await page.locator('#receiptPrice').fill('50');
 await page.locator('label').filter({has:page.locator('input[name=entryType][value=einnahme]')}).click();
 assert.equal(await page.locator('[data-budget-purchase-detail]:visible').count(),0);
 await page.locator('#saveBtn').click();
 await page.waitForFunction(()=>window.toolyaCleverBudget.snapshot().entries.length===3);
 assert.equal(await page.evaluate(()=>window.toolyaCleverBudget.snapshot().entries.find(r=>r.title==='Vorschau Gehalt').entryType),'einnahme');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow '+width);
 if(width<768){
 const nav=page.locator('.b3-nav-links');
 await nav.waitFor({state:'visible'});
 assert.ok(await nav.evaluate(n=>n.scrollWidth<=n.clientWidth+1),'mobile navigation clipped');
 assert.ok(await nav.locator('a').evaluateAll(nodes=>nodes.every(n=>{const r=n.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&r.height>=44})),'mobile navigation links outside viewport');
 }
 // Follow the real Smart saving navigation and inspect the actual calendar export.
 const clever=page.locator('#cs-root');
 await switchLanguage('en');
 await clever.getByRole('heading',{name:'Smart saving',exact:true}).waitFor();
 assert.equal(await clever.getByRole('navigation',{name:'Smart saving sections'}).count(),1);
 for(const label of ['Shopping','Review','Overview','Planning']){
   const tab=clever.getByRole('button',{name:label});
   await tab.click();
   assert.equal(await tab.getAttribute('aria-pressed'),'true');
 }
 const annual=clever.locator('section').filter({has:page.getByRole('heading',{name:'Plan for the year'})});
 const reminder='Eigener Termin, Öl';
 await annual.getByLabel('What for?').fill(reminder);
 await annual.getByLabel('Amount (€)',{exact:true}).fill('24');
 await annual.getByLabel('Which month?').selectOption({label:'May'});
 await annual.getByLabel('Which day of the month?').fill('12');
 await annual.getByRole('button',{name:'Add',exact:true}).click();
 await annual.getByText(reminder,{exact:true}).waitFor();
 const download=page.waitForEvent('download');
 await annual.getByRole('button',{name:'Calendar',exact:true}).click();
 const file=await download;
 assert.equal(file.suggestedFilename(),'toolya-annual-expenses.ics');
 const calendar=await fs.readFile(await file.path(),'utf8');
 assert.match(calendar,/^PRODID:-\/\/Toolya\/\/Household Budget\/\/EN$/m);
 assert.match(calendar,/^DESCRIPTION:Planned expense: €24\.00$/m);
 assert.ok(calendar.includes('SUMMARY:Eigener Termin\\, Öl'));
 await switchLanguage('de');
 await clever.getByRole('heading',{name:'Clever sparen',exact:true}).waitFor();
 await clever.getByText(reminder,{exact:true}).waitFor();
 // Open the real settings menu and download the Basic backup. All records are synthetic.
 const original=await page.evaluate(()=>window.toolyaCleverBudget.snapshot());
 const settings=page.locator('#settingsModal');
 const readDownload=async download=>JSON.parse(await fs.readFile(await download.path(),'utf8'));
 for(const lang of ['de','en']){
   await switchLanguage(lang);
   await page.locator('#settingsBtn').click();
   const section=settings.locator('details[data-settings-section="backup"]');
   if(!(await section.evaluate(el=>el.open)))await section.locator('summary').click();
   assert.ok(await section.evaluate(el=>el.open),'backup settings must be expanded');
   const [file]=await Promise.all([page.waitForEvent('download'),section.locator('button[onclick="exportBackup()"]').click()]);
   const backup=await readDownload(file);
   assert.equal(backup.format,'helferlein-haushaltsbuch');
   assert.equal(backup.version,1);
   assert.deepEqual(backup.accounts,original.accounts,'backup lost account names, IDs or opening balances');
   assert.deepEqual(backup.data,original.entries,'backup lost linked transactions');
   assert.match(file.suggestedFilename(),lang==='en'?/^household-budget-backup-/ : /^haushaltsbuch-backup-/);
   await page.locator('#cancelSettingsBtn').click();
 }
 assert.deepEqual(errors,[]);
 await page.screenshot({path:path.join(output,width+'-passed.png'),fullPage:true});
 }catch(e){await page.screenshot({path:path.join(output,width+'-failed.png'),fullPage:true});failures.push({width,error:String(e)});console.error(width,e)}
 finally{await page.close()}
 }
 assert.deepEqual(failures,[]);
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
