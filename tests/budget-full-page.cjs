const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..');
const output=path.join(root,'test-results/budget-full-page');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const mock=`import {validateBudgetSnapshot} from './cloud-controller.mjs';
let data={entries:[],budgets:{},goals:[],accounts:[]},revision=1;
window.__toolyaTestRevision=()=>revision;
export async function prepareCloudTool(){return {controller:{ready:true,sessionGeneration:1,get revision(){return revision},snapshot:()=>structuredClone(data),replace:async next=>{validateBudgetSnapshot(next);data=structuredClone(next);revision++;return {status:'confirmed'}},invalidate(){this.ready=false}}}}
`;
const auth=`const user={id:'00000000-0000-4000-8000-000000000001',email:'preview@example.invalid',is_anonymous:false};const auth={getUser:async()=>({data:{user}}),getSession:async()=>({data:{session:{user}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})};const client={auth,from(){throw Error('Unmocked backend operation')},async rpc(name){if(name==='toolya_my_pass')return {data:{active:true,lifetime:true},error:null};throw Error('Unmocked RPC')}};window.supabase={createClient:()=>client};window.supabaseClient=client;window.toolyaAuth={get:()=>client,forClient:()=>auth};`;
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
 let acceptingBackup=false;const backupDialogs=[];
 page.on('dialog',async d=>{if(acceptingBackup){backupDialogs.push(d.message());await d.accept()}else await d.dismiss()});
 try{
 await page.goto(origin+'/tools/budget/',{waitUntil:'load'});
 // Choose the privacy-preserving option through the actual consent UI before testing menus.
 await page.locator('#toolya-consent-panel button.reject').click();
 await page.locator('#toolya-consent-panel').waitFor({state:'hidden'});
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
 // Full-page backup/restore through the real menu, file picker and confirmation protocol.
 if(width===360||width===390){
 const lang=width===360?'de':'en';
 await switchLanguage(lang);
 const original=await page.evaluate(()=>window.toolyaCleverBudget.snapshot());
 const menu=page.locator('.b3-more');
 await menu.locator('summary').click();
 const [download]=await Promise.all([
   page.waitForEvent('download'),
   menu.locator('.b3-more-item').nth(3).click()
 ]);
 assert.match(download.suggestedFilename(),lang==='en'?/^household-budget-backup-.*\.json$/:/^haushaltsbuch-backup-.*\.json$/);
 const file=await download.path();assert.ok(file);
 const saved=JSON.parse(await fs.readFile(file,'utf8'));
 assert.equal(saved.format,'helferlein-haushaltsbuch');
 assert.equal(saved.version,1);
 assert.deepEqual(saved.accounts,original.accounts);
 assert.deepEqual(saved.data,original.entries);
 const restore=async(source,expectedName,expectedTitle,previousAccounts,expectAccounts)=>{
   await menu.locator('summary').click();
   await menu.locator('.b3-more-item').nth(4).click();
   await page.locator('#settingsModal').waitFor({state:'visible'});
   const input=page.locator('#settingsModal input[type=file][accept=".json"]');
   const start=backupDialogs.length;
   acceptingBackup=true;
   try{
     const [safety]=await Promise.all([page.waitForEvent('download'),input.setInputFiles(source)]);
     const safe=JSON.parse(await fs.readFile(await safety.path(),'utf8'));
     assert.deepEqual(safe.accounts,previousAccounts);
     await page.waitForFunction(({expectedName,expectedTitle})=>{
       const snapshot=window.toolyaCleverBudget.snapshot();
       return snapshot.accounts[0]?.name===expectedName&&snapshot.entries.some(e=>e.title===expectedTitle)&&
         document.querySelector('#settingsModal input[type=file][accept=".json"]').value==='';
     },{expectedName,expectedTitle});
     const dialogs=backupDialogs.slice(start);
     assert.equal(dialogs.length,4,'preview, safety request, safety confirmation, replacement confirmation');
     assert.equal(dialogs[0].includes(lang==='en'?'Accounts:':'Konten:'),expectAccounts);
     assert.match(dialogs[1],/Zuerst eine Sicherung herunterladen|Download a backup first/i);
     assert.match(dialogs[2],/Cloud-Sicherung tatsächlich heruntergeladen|cloud backup (?:has been|was) downloaded/i);
     assert.match(dialogs[3],/Vorhandene Cloud-Daten jetzt wirklich ersetzen|Replace existing cloud data now/i);
     // The application replaces browser alerts with its own accessible notice dialog.
     const notice=page.locator('.hl-alert-panel');
     await notice.waitFor({state:'visible'});
     assert.match(await notice.locator('#hl-alert-message').textContent(),lang==='en'?/Backup saved (?:in|to) Toolya Cloud/:/Backup in Toolya Cloud gespeichert/);
     await notice.getByRole('button',{name:'OK',exact:true}).click();
     await notice.waitFor({state:'hidden'});
   }finally{acceptingBackup=false}
   await page.locator('#cancelSettingsBtn').click();
 };
 const modified=structuredClone(saved);
 modified.accounts[0].name='Vorschau Ersatz';
 modified.data.find(r=>r.title==='Vorschau Gehalt').title='Vorschau Ersatzbuchung';
 const payload=(name,value)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
 await restore(payload('modified.json',modified),'Vorschau Ersatz','Vorschau Ersatzbuchung',original.accounts,true);
 const legacy=structuredClone(saved);delete legacy.accounts;
 await restore(payload('legacy.json',legacy),'Vorschau Ersatz','Vorschau Gehalt',modified.accounts,false);
 await restore(file,'Vorschau Giro','Vorschau Gehalt',modified.accounts,true);
 const restored=await page.evaluate(()=>window.toolyaCleverBudget.snapshot());
 assert.deepEqual(restored.accounts,original.accounts);
 assert.deepEqual(restored.entries,original.entries);
 console.log('PASS: full-page budget backup menu, legacy and actual downloaded file restore ('+lang+', '+width+'px)');
 // A-02 #15: seed an intentionally unsorted historical snapshot, then use the real
 // relation controls and the actual downloadable CSV files (no fake Blob/document).
 await page.clock.setFixedTime(new Date('2026-12-23T12:00:00Z'));
 const fixture=[
   {id:103,date:'2026-12-01',title:'Fixture expense correction',price:-4.25,entryType:'ausgabe',category:'Auto',isTax:true},
   {id:107,date:'2026-12-08',title:'Fixture transfer in',price:20,entryType:'einnahme',category:'Einnahme',transferId:106,accountLabel:'Savings',accountId},
   {id:101,date:'2026-11-30',title:'Prüf; Beleg "A"',price:40,entryType:'ausgabe',category:'Lebensmittel',isTax:true,note:'=1+1',splits:[{category:'Lebensmittel',cents:2500},{category:'Haustiere',cents:1500}]},
   {id:104,date:'2026-12-04',title:'Fixture income correction',price:'-2.50',entryType:'einnahme',category:'Einnahme'},
   {id:102,date:'2026-12-02',title:'Fixture refund',price:10,entryType:'einnahme',category:'Einnahme'},
   {id:108,date:'2026-12-12',title:'Fixture current purchase',price:20,entryType:'ausgabe',category:'Auto'},
   {id:106,date:'2026-12-07',title:'Fixture transfer out',price:20,entryType:'ausgabe',category:'Sonstiges',transferId:107,accountLabel:'Checking',accountId:'default'},
   {id:105,date:'2026-12-06',title:'Fixture salary',price:50,entryType:'einnahme',category:'Einnahme'}
 ];
 assert.equal(await page.evaluate(async rows=>{const ok=await window.toolyaCleverBudget.save({entries:rows});if(ok)window.renderApp();return ok},fixture),true);
 const en=lang==='en',display=(n,sign='')=>sign+(en?n:n.replace('.',','))+' €';
 const amountFor=title=>page.locator('#receiptsList > div').filter({hasText:title}).locator('p').first().locator('strong');
 assert.equal(await amountFor('Fixture expense correction').textContent(),display('4.25','+'));
 assert.equal(await amountFor('Fixture income correction').textContent(),display('2.50','-'));
 assert.equal(await amountFor('Fixture current purchase').textContent(),display('20.00','-'));
 assert.equal(await page.locator('#statIncome').innerText(),display('57.50'));
 assert.equal(await page.locator('#statExpense').innerText(),display('15.75'));
 assert.equal(await page.locator('#statBalance').innerText(),display('41.75'));
 const relations=page.locator('#budgetRelations');
 await relations.locator('summary').click();
 const transaction=relations.getByLabel(en?'Transaction':'Buchung',{exact:true});
 await transaction.selectOption('103');
 await relations.getByText(en?'Negative corrections and invalid amounts cannot be split or linked.':'Negative Korrekturen und ungültige Beträge können nicht aufgeteilt oder verknüpft werden.',{exact:true}).waitFor();
 await transaction.selectOption('104');
 await relations.getByText(en?'Negative corrections and invalid amounts cannot be split or linked.':'Negative Korrekturen und ungültige Beträge können nicht aufgeteilt oder verknüpft werden.',{exact:true}).waitFor();
 await transaction.selectOption('102');
 const purchase=relations.getByLabel(en?'Original purchase':'Ursprünglicher Kauf',{exact:true});
 assert.equal(await purchase.locator('option[value="103"]').count(),0);
 await purchase.selectOption('101');
 await relations.getByRole('button',{name:en?'Link refund':'Rückerstattung verknüpfen',exact:true}).click();
 await page.waitForFunction(()=>window.toolyaCleverBudget.snapshot().entries.find(r=>r.id===102)?.refundOf===101);
 await relations.getByText(en?'Change saved.':'Änderung gespeichert.',{exact:true}).waitFor();
 await transaction.selectOption('101');
 await relations.getByText(en?/Purchase \/ refunds \/ net cost:/ : /Kaufbetrag \/ Erstattungen \/ Nettokosten:/).waitFor();
 await relations.locator('summary').click();
 const beforeExport=await page.evaluate(()=>({snapshot:window.toolyaCleverBudget.snapshot(),revision:window.__toolyaTestRevision()}));
 const expected=fixture.map(r=>r.id===102?{...r,refundOf:101}:r);
 assert.deepEqual(beforeExport.snapshot.entries,expected);
 const {parseCSV}=await import('../tools/budget/budget-domain.mjs');
 const csvDownload=async(index,prefix)=>{
   await menu.locator('summary').click();
   const [csvFile]=await Promise.all([page.waitForEvent('download'),menu.locator('.b3-more-item').nth(index).click()]);
   assert.ok(csvFile.suggestedFilename().startsWith(prefix));
   assert.ok(csvFile.suggestedFilename().endsWith('.csv'));
   const csv=await fs.readFile(await csvFile.path(),'utf8');
   assert.equal(csv.charCodeAt(0),0xfeff);
   return parseCSV(csv,';');
 };
 // German files carry a decimal comma so German spreadsheets read numbers instead of text.
 const amount=v=>{assert.match(v,en?/^-?\d+\.\d{2}$/:/^-?\d+,\d{2}$/);return v.replace(',','.');};
 const [header,...csvRows]=await csvDownload(0,en?'all-transactions-':'alle-buchungen-');
 assert.equal(header[20],en?'Cashflow_EUR':'Geldfluss_EUR');
 assert.equal(header[15],en?'Booking_ID':'Buchungs_ID');
 assert.ok(csvRows.every(r=>r.length===21));
 assert.deepEqual(csvRows.map(r=>Number(r[15])),[101,103,102,104,105,106,107,108]);
 assert.deepEqual(csvRows.map(r=>amount(r[20])),['-40.00','4.25','10.00','-2.50','50.00','0.00','0.00','-20.00']);
 assert.equal(csvRows.reduce((sum,r)=>sum+Math.round(Number(amount(r[20]))*100),0),175);
 assert.equal(csvRows[0][2],fixture[2].title);
 assert.equal(csvRows[0][14],"'=1+1");
 assert.deepEqual(JSON.parse(csvRows[0][18]),fixture[2].splits);
 assert.equal(csvRows[2][17],'101');
 assert.equal(amount(csvRows[1][5]),'-4.25');
 assert.equal(amount(csvRows[3][5]),'-2.50');
 assert.deepEqual(csvRows.slice(5,7).map(r=>[r[16],r[19]]),[['107','Checking'],['106','Savings']]);
 const [taxHeader,...taxRows]=await csvDownload(1,en?'tax-transactions-':'steuer-buchungen-');
 assert.equal(taxHeader[5],en?'Price_EUR':'Preis_EUR');
 assert.deepEqual(taxRows.map(r=>[r[2],amount(r[5])]),[[fixture[2].title,'40.00'],['Fixture expense correction','-4.25']]);
 assert.equal(taxRows[0][8],"'=1+1");
 assert.deepEqual(await page.evaluate(()=>({snapshot:window.toolyaCleverBudget.snapshot(),revision:window.__toolyaTestRevision()})),beforeExport);
 console.log('PASS: full-page historical corrections, refund, transfer and actual CSV exports ('+lang+', '+width+'px)');

 }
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
