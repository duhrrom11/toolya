// Ganzer Weg im echten Browser: eintragen ohne Konto, Hinweis, Export-Sperre, Registrierung, Übernahme.
// Der Anmeldedienst ist nachgebildet. Es gibt keine Verbindung nach außen.
const test=require('node:test'),assert=require('node:assert/strict');
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const T={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json','.webp':'image/webp'};
const R=path.resolve(__dirname,'../..');
// Nachgebildeter Anmeldedienst. Zustand liegt in localStorage, damit er das Neuladen übersteht.
const MOCK=`(()=>{const L=k=>JSON.parse(localStorage.getItem('mock-'+k)||'null'),S=(k,v)=>localStorage.setItem('mock-'+k,JSON.stringify(v));const ls=[];
const user=()=>L('user');const sess=()=>user()?{access_token:'t',user:user()}:null;
window.__calls=[];window.supabase={createClient(){return{auth:{async getUser(){return user()?{data:{user:user()},error:null}:{data:{user:null},error:{name:'AuthSessionMissingError'}}},async getSession(){return{data:{session:sess()},error:null}},
onAuthStateChange(f){ls.push(f);queueMicrotask(()=>f('INITIAL_SESSION',sess()));return{data:{subscription:{unsubscribe(){}}}}},
async signUp(c){const u={id:'11111111-1111-4111-8111-111111111111',email:c.email.toLowerCase(),email_confirmed_at:'x'};S('user',u);return{data:{user:u,session:sess()},error:null}},
async signInWithPassword(c){return this.signUp(c)},async signOut(){localStorage.removeItem('mock-user');return{error:null}}},
from(t){const q={f:{},select(){return q},order(){return q},eq(k,v){q.f[k]=v;return q},insert(v){q.i=v;return q},update(v){q.u=v;return q},async maybeSingle(){const r=(L(t)||[]).find(x=>Object.entries(q.f).every(([k,v])=>x[k]===v));return{data:r||null,error:null}},
async single(){if(q.i){const r={id:'22222222-2222-4222-8222-222222222222',updated_at:new Date().toISOString(),...q.i};S(t,[...(L(t)||[]),r]);return{data:r,error:null}}return q.maybeSingle()}};return q},
rpc(n,a){if(n==='toolya_my_pass')return Promise.resolve({data:{active:!!L('paid')},error:null});
if(n==='toolya_save_snapshot'){const rows=L('user_data')||[];let r=rows.find(x=>x.tool===a.p_tool);if(!r){r={id:'x',user_id:user().id,tool:a.p_tool,revision:0};rows.push(r)}r.revision++;r.data=a.p_data;S('user_data',rows);return{setHeader(){return Promise.resolve({data:[{data:r.data,revision:r.revision}],error:null})}}}
return Promise.resolve({data:null,error:{message:'x'}})},functions:{async invoke(){return{data:null,error:{message:'x'}}}}}}}})();`;
const ok=(name,value,detail='')=>assert.ok(value,name+' '+detail);
test('trying a tool without an account keeps, warns about and hands over entries',{timeout:240000},()=>new Promise((done,fail)=>{const server=http.createServer((q,r)=>{const u=q.url.split('?')[0];if(/vendor\/supabase-/.test(u)){r.writeHead(200,{'content-type':'text/javascript'});return r.end(MOCK)}let f=path.join(R,decodeURIComponent(u));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(0,'127.0.0.1',async()=>{let b;try{
const O='http://127.0.0.1:'+server.address().port;b=await chromium.launch({executablePath:process.env.CHROME_PATH||process.env.CHROME_BIN||undefined,args:['--no-sandbox']});
const mk=async()=>{const c=await b.newContext({viewport:{width:820,height:1180},acceptDownloads:true});await c.route(u=>u.origin!==O,r=>r.abort());const p=await c.newPage();p.dl=[];p.errors=[];p.on('download',d=>p.dl.push(d.suggestedFilename()));p.dlg=[];p.on('dialog',d=>{p.dlg.push(d.type()+': '+d.message().slice(0,90));d.accept()});p.on('pageerror',e=>p.errors.push(e.message));return p};
const bar=p=>p.locator('.toolya-trial-bar').getAttribute('data-dirty');
const reg=async p=>{await p.locator('.toolya-trial-bar button').click();await p.fill('#toolya-soft-email','Test@Beispiel.de');await p.fill('#toolya-soft-password','geheim-geheim');await Promise.all([p.waitForNavigation(),p.click('.toolya-soft-auth-dialog [data-register]')]);await p.waitForTimeout(3500)};
const cloud=(p,t)=>p.evaluate(t=>(JSON.parse(localStorage.getItem('mock-user_data')||'[]')).find(x=>x.tool===t)?.data,t);
{ const p=await mk();await p.goto(O+'/tools/baking/index.html');await p.waitForTimeout(3000);
 ok('Backen: Leiste zunächst ruhig',await bar(p)==='false');
 await p.evaluate(()=>saveRecipeToStorage('Omas Kuchen','200 g Mehl',1));await p.waitForTimeout(500);
 ok('Backen: Leiste warnt nach Eintrag',await bar(p)==='true');
 ok('Backen: Eintrag sichtbar',await p.evaluate(()=>getRecipes().length)===1);
 await p.evaluate(()=>{window.print()});await p.waitForTimeout(500);
 ok('Export als Gast gesperrt',await p.locator('.toolya-premium-export').isVisible());await p.click('.toolya-premium-export [data-browse]');
 await p.reload();await p.waitForTimeout(3000);
 ok('Neu laden behält Eintrag',await p.evaluate(()=>getRecipes().length)===1);
 ok('Browserwarnung beim Verlassen',p.dlg.some(x=>x.startsWith('beforeunload')),JSON.stringify(p.dlg));
 await p.evaluate(()=>[...document.querySelectorAll('a[href]')].find(a=>a.origin===location.origin&&a.pathname!==location.pathname&&!a.target).click());await p.waitForTimeout(400);
 ok('Popup beim Seitenwechsel',await p.locator('.toolya-trial-leave').isVisible());await p.click('.toolya-trial-leave [data-stay]');
 await reg(p);
 ok('Nach Registrierung: im Konto',(await cloud(p,'backform-umrechner'))?.recipes?.[0]?.name==='Omas Kuchen');
 ok('Leiste weg',await p.locator('.toolya-trial-bar').count()===0);
 ok('Vorrat gelöscht',await p.evaluate(()=>!localStorage.getItem('toolya-trial-pending-v1')&&!Object.keys(sessionStorage).some(k=>k.startsWith('toolya-trial'))));
 await p.close();}
{ // vorhandene Kontodaten bleiben
 const p=await mk();await p.goto(O+'/tools/meters/index.html');await p.evaluate(()=>{localStorage.setItem('mock-user_data',JSON.stringify([{id:'x',user_id:'11111111-1111-4111-8111-111111111111',tool:'zaehlerstaende-erfassen',revision:4,data:{readings:[{id:1,type:'strom',val:5,date:'2026-01-01'}],tarifs:{strom:1}}}]))});await p.reload();await p.waitForTimeout(3000);
 await p.evaluate(()=>saveData({readings:[{id:77,type:'strom',val:9,date:'2026-02-01'}],tarifs:{}}));await reg(p);
 const d=await cloud(p,'zaehlerstaende-erfassen');ok('Vorhandenes Konto ergänzt, nichts verloren',d.readings.map(x=>x.id).join()==='1,77'&&d.tarifs.strom===1,JSON.stringify(d)+JSON.stringify(p.dlg));
 p.dl.length=0;await p.evaluate(()=>{exportBackup()});await p.waitForTimeout(800);ok('Sicherung ohne Premium gesperrt',p.dl.length===0&&await p.locator('.toolya-premium-export').isVisible());
 await p.evaluate(()=>localStorage.setItem('mock-paid','true'));await p.reload();await p.waitForTimeout(3000);await p.evaluate(()=>{exportBackup()});await p.waitForTimeout(800);ok('Sicherung mit Premium geht',p.dl.length===1,JSON.stringify(p.dl));
 ok('Premium-Hinweise verschwinden',await p.evaluate(()=>document.documentElement.classList.contains('toolya-premium-active')));await p.close();}
{ const p=await mk();await p.goto(O+'/tools/housemates/index.html');await p.waitForTimeout(3500);
 ok('WG: ohne Konto offen',await p.evaluate(()=>!document.getElementById('b3-wg-onboarding')&&!document.getElementById('household-load-failure')));
 await p.evaluate(()=>{saveFlatmates([{vorname:'Anna',nachname:'',email:'',phone:'',insta:'',fb:''}])});await p.waitForTimeout(500);ok('WG: Leiste warnt',await bar(p)==='true');
 await p.reload();await p.waitForTimeout(3500);ok('WG: Neu laden behält',await p.evaluate(()=>getFlatmates()[0]?.vorname)==='Anna');
 await reg(p);await p.waitForTimeout(3000);const w=await p.evaluate(()=>JSON.parse(localStorage.getItem('mock-wg_spaces')||'[]'));ok('WG: private WG im Konto',w[0]?.payload?.flatmates?.[0]?.vorname==='Anna',JSON.stringify(w).slice(0,200)+p.url());ok('WG: geladen',await p.evaluate(()=>getFlatmates()[0]?.vorname)==='Anna');await p.close();}
{ const p=await mk();await p.goto(O+'/tools/estate/index.html');await p.waitForTimeout(3000);await p.click('#estate-trial');await p.click('#new-entry');await p.fill('#entry-title','Hausversicherung');await p.fill('#entry-content','Ordner blau');await p.click('#entry-form button:not([type])');await p.waitForTimeout(500);
 ok('Nachlass: Eintrag sichtbar',await p.locator('#entries').innerText().then(x=>x.includes('Hausversicherung')));ok('Nachlass: Leiste warnt',await bar(p)==='true');
 ok('Nachlass: nirgends abgelegt',await p.evaluate(()=>!JSON.stringify([{...localStorage},{...sessionStorage}]).includes('Hausversicherung')));
 await p.click('[data-tab="people"]');ok('Nachlass: Vertrauenspersonen brauchen Konto',await p.locator('#people').isHidden());
 await p.locator('.toolya-trial-bar button').click();ok('Nachlass: zurück zur Anmeldung',await p.locator('#login-panel').isVisible());
 await p.fill('#email','test@beispiel.de');await p.fill('#password','geheim-geheim');await p.click('#register');await p.waitForTimeout(4000);ok('Nachlass: Eintrag in den Tresor übernommen',await p.locator('#entries').innerText().then(x=>x.includes('Hausversicherung')));await p.close();}
{ const p=await mk();await p.goto(O+'/backform-rechner/');await p.fill('[name=sourceSize]','26');await p.fill('[name=targetSize]','28');await p.fill('[name=amount]','200');await p.click('#pan-calculator button[type=submit]');ok('Rechner im Ratgeber frei',(await p.locator('#pan-calculator output').first().innerText()).includes('231,95'),await p.locator('#pan-calculator output').first().innerText());
 await p.goto(O+'/en/cake-pan-calculator/');ok('Englischer Rechner frei',await p.locator('#ty-en-pan-calculator').isVisible());
 await p.goto(O+'/tools/wishes/public.html');await p.waitForTimeout(2500);ok('Wunschlisten-Suche ohne Konto',await p.locator('#search').isVisible()&&await p.locator('#search').isEnabled());await p.fill('#search','Tier');await p.click('#submitSearch');await p.waitForTimeout(600);ok('Suche öffnet keine Anmeldung',await p.locator('.toolya-soft-auth-dialog').count()===0);await p.close();}
done();}catch(error){fail(error);}finally{await b?.close();server.close();}});}));
