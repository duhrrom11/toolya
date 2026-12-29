const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const {Client}=require('pg');
const {transform}=require('esbuild');
const C=require('../../assets/estate-crypto.js');
const url=process.env.ESTATE_TEST_DATABASE_URL;
if(!url||!['127.0.0.1','localhost'].includes(new URL(url).hostname))throw Error('Loopback isolated database required');
const root=path.resolve(__dirname,'../..');
(async()=>{
 // Regression: PostgreSQL JSONB key reordering is allowed, but altered
 // ciphertext, extra keys and array ordering must fail closed.
 require('../../assets/estate-cloud-guard.js');
 const verify=globalThis.EstateCloudGuard.verifyEncryptedBackup;
 const base={ciphertext:'synthetic-cipher',iv:'synthetic-iv',meta:{version:2,tags:['a','b']}};
 const reversed={meta:{tags:['a','b'],version:2},iv:'synthetic-iv',ciphertext:'synthetic-cipher'};
 const mockClient=remote=>({auth:{getUser:async()=>({data:{user:{id:'synthetic-owner',is_anonymous:false}}})},from:()=>({select(){return this},eq(){return this},async single(){return {data:remote,error:null}}})});
 const verifyCase=remote=>verify({client:mockClient({vault_id:'synthetic-vault',updated_at:'synthetic-stamp',encrypted_data:remote,encrypted_config:reversed,recovery_key:reversed}),ownerId:'synthetic-owner',vaultId:'synthetic-vault',expectedStamp:'synthetic-stamp',key:'synthetic-key',cryptoApi:{decrypt:async()=>({entries:[]})},validatePayload:v=>v,expectedEncryptedData:base,expectedEncryptedConfig:base,expectedRecoveryKey:base});
 await verifyCase(reversed);
 for(const changed of [{...reversed,ciphertext:'changed'}, {...reversed,extra:true},{...reversed,meta:{version:2,tags:['b','a']}}])
  await assert.rejects(verifyCase(changed),e=>e.message==='backup_unverified');
 console.log('PASS: encrypted backup JSONB ordering accepted; ciphertext, extra fields and array changes rejected');
 const pg=new Client({connectionString:url});await pg.connect();
 await pg.query('alter table vault_cloud_snapshots add column if not exists encrypted_config jsonb, add column if not exists recovery_key jsonb, add column if not exists updated_at timestamptz default now()');
 const owner=crypto.randomUUID(),session=crypto.randomUUID(),password='Abcd1!',email='synthetic@example.invalid';
 await pg.query('insert into auth.users values($1)',[owner]);await pg.query('insert into auth.sessions values($1,$2)',[session,owner]);
 const user={id:owner,email,email_confirmed_at:new Date().toISOString(),aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{}};
 const jwt=()=>['eyJhbGciOiJIUzI1NiJ9',Buffer.from(JSON.stringify({sub:owner,session_id:session,exp:Math.floor(Date.now()/1000)+3600,amr:[{method:'password',timestamp:Math.floor(Date.now()/1000)}]})).toString('base64url'),'synthetic-signature'].join('.');
 global.__estateAdmin={rpc:async(name,params)=>{try{return {data:(await pg.query('select public.estate_release_v2($1,$2,$3) as r',[params.p_action,params.p_owner,params.p_data])).rows[0].r,error:null};}catch(error){return {data:null,error};}},auth:{getUser:async(token)=>({data:{user:token===jwt()||token?.endsWith('.synthetic-signature')?user:null},error:null}),admin:{getUserById:async(id)=>({data:{user:id===owner?user:null},error:null})}}};
 const mails=[];const originalFetch=global.fetch;global.fetch=async(url,options)=>{if(String(url)==='https://api.brevo.com/v3/smtp/email'){mails.push(JSON.parse(options.body));return new Response('{"messageId":"<synthetic-mail>"}',{status:201});}throw Error('Unexpected network '+url);};
 let mailConfigured=true;
 global.Deno={env:{get:name=>({SUPABASE_URL:'https://synthetic.invalid',SUPABASE_SERVICE_ROLE_KEY:'isolated',BREVO_API_KEY:mailConfigured?'synthetic':undefined,ESTATE_MAIL_FROM:'synthetic@example.invalid'})[name]},serve:()=>{}};
 const edge=fs.readFileSync('supabase/functions/estate-emergency/index.ts','utf8').replace("import { createClient } from 'npm:@supabase/supabase-js@2.57.0';","const createClient=()=>globalThis.__estateAdmin;");
 const compiled=await transform(edge,{loader:'ts',format:'esm',target:'es2022'});const tempfile='/tmp/estate-handler-'+crypto.randomUUID()+'.mjs';fs.writeFileSync(tempfile,compiled.code);const {handler}=await import(pathToFileURL(tempfile));
 const server=http.createServer((req,res)=>{const pathname=new URL(req.url,'http://local').pathname;const file=path.resolve(root,'.'+pathname);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}fs.readFile(file,(error,data)=>{if(error){res.writeHead(404).end();return;}res.setHeader('Content-Type',file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'application/javascript');res.end(data);});});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.ESTATE_CHROMIUM||undefined,args:['--no-sandbox']});
 const context=await browser.newContext();const errors=[];
 context.on('page',p=>{p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('status of 4'))errors.push(m.text());});});
 // No analytics or consent overlay in this synthetic security/layout fixture.
 await context.addInitScript(()=>{try{localStorage.setItem('toolya.analytics.consent.v1','no')}catch{/* Opaque initial print-popup document has no storage. */}window.print=()=>{document.body.dataset.printReady='true';};document.addEventListener('securitypolicyviolation',e=>console.warn('CSP-SOURCE',e.sourceFile,e.lineNumber,e.columnNumber,e.violatedDirective,e.sample));});
 // Test-only instrumentation: expose a fixed error category, never exception text,
 // encrypted snapshots, credentials, JWTs, request bodies or personal data.
 await context.route(url=>url.origin===origin&&url.pathname==='/assets/estate-owner.js',async route=>{
  const source=fs.readFileSync(path.join(root,'assets/estate-owner.js'),'utf8');
  const target='catch(e){message(errorText(e),true);';
  assert(source.includes(target),'Owner error-handler instrumentation anchor changed');
  const instrumented=source.replace(target,`catch(e){window.__estateTestError={
   category:['conflict','login_required','backup_required','vault_mismatch','invalid_vault','unavailable','reauthenticate'].includes(e?.message)?e.message:'unclassified',
   type:['TypeError','ReferenceError','SyntaxError','Error'].includes(e?.name)?e.name:'other',
   location:(String(e?.stack||'').match(/(?:estate-owner\\.js|estate-cloud-guard\\.js|supabase-2\\.57\\.0\\.js):\\d+:\\d+/)||[])[0]||'unknown'
  };message(errorText(e),true);`);
  await route.fulfill({status:200,contentType:'text/javascript',body:instrumented});
 });
 // Enable the otherwise disabled pilot only for this isolated browser.
 let passActive=true,passChecks=0;
 const premiumSource=fs.readFileSync(path.join(root,'shared/toolya/premium.mjs'),'utf8');
 await context.route(url=>url.origin===origin&&url.pathname==='/shared/toolya/premium.mjs',route=>route.fulfill({
  contentType:'text/javascript',body:require('../premium-release.cjs').withPilot(premiumSource,{enabled:true,downloads:['estate'],plans:{}})
 }));
 await context.route('https://yheogmeaosuigyaxkwth.supabase.co/**',async route=>{
  const req=route.request(),u=new URL(req.url()),method=req.method(),body=req.postDataJSON();
  const fulfill=async(status,obj)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(obj)});
  if(u.pathname==='/rest/v1/rpc/toolya_my_pass'){
   assert.equal(method,'POST');passChecks++;
   return fulfill(200,{active:passActive,lifetime:passActive,until:passActive?null:'2020-01-01T00:00:00Z'});
  }
  if(u.pathname==='/functions/v1/premium-claim'){
   assert.equal(body.action,'status');return fulfill(200,{state:'none',products:[]});
  }
  if(u.pathname.startsWith('/auth/v1/')){
   if(u.pathname.endsWith('/token')){if(body.password!==password)return fulfill(400,{error:'wrong'});return fulfill(200,{access_token:jwt(),refresh_token:'synthetic-refresh',expires_in:3600,token_type:'bearer',user});}
   if(u.pathname.endsWith('/user'))return fulfill(200,user);
   if(u.pathname.endsWith('/logout'))return fulfill(204,null);
   throw Error('Unexpected auth '+u.pathname);
  }
  if(u.pathname.includes('/functions/v1/estate-emergency')){
   // Browser origin checks remain production-exact in the actual handler.
   const headers={...req.headers(),origin:'https://toolya.app'};
   const response=await handler(new Request(req.url(),{method,headers,body:JSON.stringify(body)}));return route.fulfill({status:response.status,headers:{...Object.fromEntries(response.headers),'access-control-allow-origin':origin},body:await response.text()});
  }
  if(u.pathname==='/rest/v1/vault_cloud_snapshots'){
   if(method==='GET'){
    const rows=(await pg.query('select * from vault_cloud_snapshots where owner_user_id=$1',[owner])).rows;
    // PostgREST .single()/.maybeSingle() request an object representation,
    // not an array. Preserve the exact response contract in the isolated mock.
    const singular=String(req.headers().accept||'').includes('application/vnd.pgrst.object+json');
    if(singular)return rows.length===1?fulfill(200,rows[0]):fulfill(406,{code:'PGRST116',details:'The result contains 0 rows',hint:null,message:'Cannot coerce the result to a single JSON object'});
    return fulfill(200,rows);
   }
   if(method==='POST'){const data=Array.isArray(body)?body[0]:body;return fulfill(201,(await pg.query('insert into vault_cloud_snapshots(owner_user_id,vault_id,encrypted_data,encrypted_config,recovery_key,updated_at) values($1,$2,$3,$4,$5,$6) returning updated_at',[owner,data.vault_id,data.encrypted_data,data.encrypted_config,data.recovery_key,data.updated_at])).rows);}
   if(method==='PATCH')return fulfill(200,(await pg.query('update vault_cloud_snapshots set encrypted_data=$1,encrypted_config=$2,recovery_key=$3,updated_at=$4 where owner_user_id=$5 and updated_at=$6 returning updated_at',[body.encrypted_data,body.encrypted_config,body.recovery_key,body.updated_at,owner,u.searchParams.get('updated_at')?.replace(/^eq\./,'')])).rows);
  }
  throw Error('Unexpected request '+u.pathname);
 });
 try{
  const legacyKey=C.random(),preparationKey=C.random();const legacy={vaultId:'v_browser_'+C.random().slice(0,16),ownerEmail:email,ownerName:'Synthetic owner',masterKeyHex:legacyKey,alarmPersons:[{id:'p_'+C.random().slice(0,32),name:'Existing person',contact:'existing@example.invalid'}],trustees:[],checkInIntervalDays:30,lastCheckIn:new Date().toISOString()};
  legacy.encryptedData=await C.encrypt({entries:[{id:1,title:'Existing document',content:'Original content',category:'Digital'}],trusteeKeys:{[legacy.alarmPersons[0].id]:preparationKey}},legacyKey);
  const page=await context.newPage();await page.goto(origin+'/tools/estate/index.html');await page.evaluate(record=>localStorage.setItem('digital_estate_vault',JSON.stringify(record)),legacy);await page.reload();
  await page.locator('#email').fill(email);await page.locator('#password').fill(password);await page.locator('#login-form button[type=submit]').click();await page.locator('#confirm-dialog[open]').waitFor();await page.locator('#confirm-dialog button[value=ok]').click();
  await page.waitForFunction(()=>document.getElementById('message').textContent.includes('geöffnet und online gesichert'));assert.equal(await page.locator('#entries h3').textContent(),'Existing document');
  const stored=JSON.parse(await page.evaluate(()=>localStorage.getItem('digital_estate_vault')));assert(!JSON.stringify(stored).includes(legacyKey));assert(!JSON.stringify(stored).includes(preparationKey));assert.equal(stored.version,2);
  await page.locator('[data-tab=people]').click();await page.locator('#person-name').fill('Second person');await page.locator('#person-email').fill('second@example.invalid');await page.locator('#save-person').click();await page.waitForFunction(()=>document.getElementById('message').textContent.includes('Vertrauensperson gespeichert'));
  const current=JSON.parse(await page.evaluate(()=>localStorage.getItem('digital_estate_vault'))),ownerPayload=await C.decrypt(current.encryptedData,legacyKey),cfg=await C.decrypt(current.encryptedConfig,legacyKey);assert.equal(ownerPayload.trusteeKeys[legacy.alarmPersons[0].id],preparationKey);const second=ownerPayload.trusteeKeys[cfg.alarmPersons[1].id];
  // Capture actual generated handoff URLs without navigating to mail or WhatsApp.
  await page.evaluate(()=>{window.__links=[];HTMLAnchorElement.prototype.click=function(){window.__links.push(this.href);};});
  await page.locator('.person').first().getByRole('button',{name:'✉ Schlüssel per E-Mail'}).click();await page.waitForFunction(()=>window.__links.length===1);let link=await page.evaluate(()=>window.__links[0]);assert(link.startsWith('mailto:existing%40example.invalid'));assert(decodeURIComponent(link).includes(preparationKey));assert(!link.includes(second));
  // Saving the first handoff rebuilds the list. Clicking before that hits a button about to be replaced.
  await page.waitForFunction(()=>document.getElementById('message').textContent.startsWith('Nachricht vorbereitet'));
  await page.locator('.person').nth(1).getByRole('button',{name:'Schlüssel per WhatsApp'}).click();await page.waitForFunction(()=>window.__links.length===2);link=await page.evaluate(()=>window.__links[1]);assert(decodeURIComponent(link).includes(second));assert(!link.includes(preparationKey));
  // Both localized print documents must retain identical private keys and QR payloads.
  const printEvidence={};
  for(const lang of ['de','en','de']){
   await page.locator('[data-estate-locale="'+lang+'"]').click();
   await page.waitForFunction(lang=>window.__toolyaEstateLocale===lang,lang);
   const before=await page.evaluate(()=>localStorage.getItem('digital_estate_vault'));
   const popupPromise=context.waitForEvent('page');await page.locator('#print-selected').click();const popup=await popupPromise;
   await popup.waitForFunction(()=>document.body.dataset.printReady==='true');
   await popup.waitForFunction(lang=>window.__toolyaEstateLocale===lang,lang);
   assert.equal(await popup.locator('html').getAttribute('lang'),lang);
   assert.equal(await popup.locator('#print-again').textContent(),lang==='en'?'Print / Save as PDF':'Drucken / Als PDF speichern');
   assert.equal(await popup.locator('.page').count(),2);
   assert.equal(await popup.locator('.page').nth(0).locator('code').count(),1);
   assert.equal((await popup.locator('code').nth(0).textContent()).replace(/\s/g,''),preparationKey);
   assert.equal((await popup.locator('code').nth(1).textContent()).replace(/\s/g,''),second);
   assert.equal(await popup.locator('.page h1').first().textContent(),lang==='en'?'Your personal Toolya key':'Dein persönlicher Toolya-Schlüssel');
   assert.equal(await popup.locator('.page h2').first().textContent(),(lang==='en'?'For ':'Nur für ')+'Existing person');
   assert.equal(await popup.locator('.page h2').last().textContent(),(lang==='en'?'For ':'Nur für ')+'Second person');
   assert.equal(await popup.locator('img').first().getAttribute('alt'),lang==='en'?'QR code for the vault page':'QR-Code zur Tresorseite');
   const qr=await popup.locator('img').evaluateAll(nodes=>nodes.map(node=>node.src));
   assert(qr.every(src=>src.startsWith('data:image/png')));
   const urls=await popup.locator('.url').allTextContents();
   if(printEvidence.qr){assert.deepEqual(qr,printEvidence.qr);assert.deepEqual(urls,printEvidence.urls)}else Object.assign(printEvidence,{qr,urls});
   assert.equal(await popup.evaluate(()=>window.opener),null);
   const pdf=await popup.pdf({preferCSSPageSize:true});
   assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
   await popup.close();
   assert.equal(await page.evaluate(()=>localStorage.getItem('digital_estate_vault')),before);
  }
  // Keep the entire encrypted vault and existing owner controls across a pass status change.
  const beforePremium=(await pg.query('select * from vault_cloud_snapshots where owner_user_id=$1',[owner])).rows;
  const beforeLocal=await page.evaluate(()=>localStorage.getItem('digital_estate_vault'));
  const beforeMail=mails.length;
  // The pointer reads the access state once at sign-in, never the vault.
  assert.equal(passChecks,1);
  for(const lang of ['de','en']){
   await page.locator('[data-estate-locale="'+lang+'"]').click();
   await page.waitForFunction(lang=>window.__toolyaEstateLocale===lang,lang);
   passActive=true;
   await page.locator('[aria-controls="toolya-display-settings"]').click();
   const panel=page.locator('#toolya-display-settings [data-pass]'),summary=panel.locator(':scope > summary');
   if(await panel.evaluate(el=>el.open)){await summary.click();await page.waitForFunction(()=>!document.querySelector('#toolya-display-settings [data-pass]').open);}
   await summary.click();
   const activeText=lang==='en'?'Lifetime access':'Dauerzugang';
   await panel.getByText(activeText,{exact:true}).waitFor();
   const zip=panel.getByRole('button',{name:lang==='en'?'Family folder · ZIP':'Familienmappe · ZIP',exact:true});
   await zip.waitFor();
   await summary.click();await page.waitForFunction(()=>!document.querySelector('#toolya-display-settings [data-pass]').open);
   passActive=false;
   await summary.click();await panel.getByText('Basic',{exact:true}).waitFor();
   assert.equal(await zip.count(),0);
   await summary.click();await page.waitForFunction(()=>!document.querySelector('#toolya-display-settings [data-pass]').open);
   await page.keyboard.press('Escape');
   assert.equal(await page.locator('#toolya-display-settings').evaluate(el=>el.open),false);
   await page.locator('[data-tab=documents]').click();await page.locator('#entries h3').waitFor();
   assert.equal(await page.locator('#entries h3').textContent(),'Existing document');
   const hint=page.locator('#documents [data-premium-hint]');await hint.waitFor();
   assert.match(await hint.textContent(),lang==='en'?/🔒 Family folder/:/🔒 Familienmappe/);
   await page.locator('[data-tab=people]').click();
   assert.equal(await page.locator('.person').count(),2);
   assert.equal(await page.evaluate(()=>localStorage.getItem('digital_estate_vault')),beforeLocal);
   assert.deepEqual((await pg.query('select * from vault_cloud_snapshots where owner_user_id=$1',[owner])).rows,beforePremium);
   assert.equal(mails.length,beforeMail);
   console.log('PASS: ESTATE_BASIC_PREMIUM_LOSS '+lang);
  }
  assert.equal(passChecks,1+4);
  await page.locator('[data-estate-locale="de"]').click();
  await page.waitForFunction(()=>window.__toolyaEstateLocale==='de');
  // Real browser -> actual Edge handler -> PostgreSQL gate -> browser AES-GCM.
  const trustee=await context.newPage();
  await trustee.goto(origin+'/tools/estate/heirs.html');
  await trustee.locator('.ty-tool-hero[data-tool="estate"]').waitFor();
  assert.equal(await trustee.locator('.ty-tool-hero h1').innerText(),'Zugang für Vertrauenspersonen');
  await trustee.locator('.ty-tool-hero .ty-estate-locale').waitFor({state:'visible'});
  assert.equal(await trustee.locator('.estate-trustee-home').isHidden(),true);
  assert.equal(await trustee.locator('.ty-tool-hero a[aria-label="Toolya Startseite"]').isVisible(),true);
  const ownerLink=trustee.getByRole('link',{name:'Mein eigener Tresor'});
  assert.equal(await ownerLink.getAttribute('href'),'index.html');
  assert.ok((await ownerLink.boundingBox()).height>=44);
  await trustee.screenshot({path:'test-results/estate-design-trustee-header.png'});
  await trustee.locator('#first-key').fill(preparationKey);await trustee.locator('#open-form button').click();await trustee.waitForFunction(()=>document.getElementById('message').textContent.includes('zweiten Vertrauensperson'));
  await trustee.locator('#second-key').fill(preparationKey);await trustee.locator('#open-form button').click();await trustee.waitForFunction(()=>document.getElementById('message').textContent.includes('passen nicht'));
  await trustee.locator('#second-key').fill(second);await trustee.locator('#open-form button').click();await trustee.locator('#read-panel').waitFor({state:'visible'});assert((await trustee.locator('#read-entries').textContent()).includes('Original content'));assert.equal(await trustee.locator('#read-entries button').count(),0);await trustee.locator('#close-vault').click();
  await trustee.locator('#first-key').fill(preparationKey);await trustee.locator('#alarm-button').click();await trustee.locator('#alarm-confirm[open]').waitFor();await trustee.locator('#alarm-confirm button[value=ok]').click();await trustee.waitForFunction(()=>document.getElementById('message').textContent.includes('Frist läuft'));assert.equal(mails.length,1);assert.equal(mails[0].to[0].email,email);assert(!JSON.stringify(mails).includes(preparationKey));
  const worker=()=>handler(new Request('https://synthetic.invalid',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"action":"worker"}'}));
  await worker();assert.equal(mails.length,2);assert.equal(mails[1].to[0].email,'existing@example.invalid');assert(mails[1].subject.includes('gestartet'));
  await trustee.locator('#countdown').waitFor({state:'visible'});assert((await trustee.locator('#countdown').textContent()).includes('Verbleibende Zeit'));
  await trustee.locator('#open-form button').click();await trustee.waitForFunction(()=>document.getElementById('message').textContent.includes('zweiten Vertrauensperson'));
  await pg.query("update estate_private.read_vaults set alarm_deadline=now()-interval '1 second' where owner_id=$1",[owner]);await trustee.locator('#open-form button').click();await trustee.locator('#read-panel').waitFor({state:'visible'});await trustee.locator('#close-vault').click();
  await page.locator('[data-tab=alarm]').click();await page.locator('#check-in').click();await page.locator('#confirm-password').fill(password);await page.locator('#confirm-dialog button[value=ok]').click();await page.waitForFunction(()=>document.getElementById('message').textContent.includes('Lebenszeichen ist angekommen'));
  await worker();assert.equal(mails.length,3);assert.equal(mails[2].to[0].email,'existing@example.invalid');assert(mails[2].subject.includes('Entwarnung'));
  await trustee.locator('#first-key').fill(preparationKey);await trustee.locator('#status-button').click();await trustee.waitForFunction(()=>document.getElementById('message').textContent.includes('Kein aktiver Notfallalarm'));assert.equal(await trustee.locator('#countdown').isHidden(),true);await trustee.locator('#open-form button').click();await trustee.waitForFunction(()=>document.getElementById('message').textContent.includes('zweiten Vertrauensperson'));
  await page.locator('[data-tab=documents]').click();await page.locator('#entries').getByRole('button',{name:'Bearbeiten'}).click();await page.locator('#entry-content').fill('Updated synthetic content');await page.locator('#entry-form').getByRole('button',{name:'Eintrag speichern',exact:true}).click();await page.waitForFunction(()=>document.getElementById('message').textContent==='Eintrag gespeichert.');
  await page.locator('#lock').click();assert.equal(await page.locator('#owner-app').isHidden(),true);assert.equal(await page.locator('#entries').textContent(),'');await page.locator('#password').fill(password);await page.locator('#login-form button[type=submit]').click();await page.waitForFunction(()=>document.getElementById('message').textContent.includes('geöffnet und online gesichert'));assert((await page.locator('#entries').textContent()).includes('Updated synthetic content'));
  for(const width of [320,375,768,1280,1440]){await page.setViewportSize({width,height:900});for(const name of ['documents','people','alarm','settings']){await page.locator('[data-tab='+name+']').click();const contrasts=await page.locator('#owner-app nav button').evaluateAll(buttons=>{
 const lum=text=>text.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
 return buttons.map(button=>{const c=getComputedStyle(button),fg=lum(c.color),bg=lum(c.backgroundColor);return {label:button.dataset.tab,ratio:(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)}});
 });assert(contrasts.every(c=>c.ratio>=4.5),'navigation contrast after '+name+': '+JSON.stringify(contrasts));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+name+' '+width+' '+JSON.stringify(await page.evaluate(()=>Array.from(document.querySelectorAll('body *')).filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,8).map(e=>({tag:e.tagName,id:e.id,class:e.className,right:e.getBoundingClientRect().right})))));}await page.locator('[data-tab=documents]').click();if(await page.locator('.tb-close').isVisible())await page.locator('.tb-close').click();await page.locator('#documents h2').first().click();fs.mkdirSync('test-results',{recursive:true});await page.screenshot({path:'test-results/estate-design-owner-synthetic-'+width+'.png',fullPage:false});await trustee.setViewportSize({width,height:900});assert(await trustee.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
  // Additional design acceptance uses only the existing isolated PostgreSQL/Edge fixture.
  // Capture forms and cancelled dialogs without performing additional writes or deliveries.
  const designRecordBefore=await pg.query('select * from vault_cloud_snapshots where owner_user_id=$1',[owner]);
  const designMailCount=mails.length;
  for(const width of [320,768,1440]){
   await page.setViewportSize({width,height:1000});await trustee.setViewportSize({width,height:1000});
   for(const name of ['people','alarm','settings']){
    await page.locator('[data-tab='+name+']').click();
    const section=page.locator('#'+name);await section.locator(name==='people'?'#person-form':name==='alarm'?'h2':'h2').first().scrollIntoViewIfNeeded();
    await page.mouse.move(0,0);
    await page.waitForFunction(name=>Array.from(document.querySelectorAll('#'+name+' button.secondary')).filter(e=>e.getClientRects().length).every(e=>getComputedStyle(e).backgroundColor==='rgb(15, 47, 78)'),name);
    for(const b of await section.locator('button.secondary:visible').all()){
     assert.equal(await b.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(15, 47, 78)');
     assert((await b.boundingBox()).height>=44);
    }
    await page.screenshot({path:'test-results/estate-design-'+name+'-'+width+'.png'});
    assert(await section.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'section overflow '+name+' '+width+' '+JSON.stringify(await section.evaluate(e=>({width:e.clientWidth,scroll:e.scrollWidth,children:Array.from(e.querySelectorAll('*')).filter(x=>x.getBoundingClientRect().right>e.getBoundingClientRect().right+1).slice(0,12).map(x=>({tag:x.tagName,id:x.id,class:x.className,right:x.getBoundingClientRect().right}))}))));
   }
   const summary=page.locator('#settings summary');await summary.focus();await page.keyboard.press('Enter');
   assert.equal(await page.evaluate(()=>document.activeElement.tagName),'SUMMARY');
   assert.equal(await summary.evaluate(e=>getComputedStyle(e).outlineColor),'rgb(232, 195, 122)');
   await page.locator('#new-vault-password').scrollIntoViewIfNeeded();
   await page.screenshot({path:'test-results/estate-design-password-'+width+'.png'});await summary.click();
   await page.locator('[data-tab=documents]').click();await page.locator('#new-entry').click();await page.locator('#entry-form').scrollIntoViewIfNeeded();
   assert(await page.locator('#entry-form').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   await page.screenshot({path:'test-results/estate-design-entry-'+width+'.png'});await page.locator('#cancel-entry').click();
   await page.locator('[data-tab=alarm]').click();await page.locator('#check-in').click();await page.locator('#confirm-dialog[open]').waitFor();
   assert(await page.locator('#confirm-dialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   await page.screenshot({path:'test-results/estate-design-confirm-'+width+'.png'});await page.locator('#confirm-dialog button[value=cancel]').click();
   await trustee.locator('#access-panel').scrollIntoViewIfNeeded();await trustee.screenshot({path:'test-results/estate-design-trustee-'+width+'.png'});
   await trustee.locator('#alarm-button').click();await trustee.locator('#alarm-confirm[open]').waitFor();
   await trustee.screenshot({path:'test-results/estate-design-trustee-confirm-'+width+'.png'});await trustee.locator('#alarm-confirm button[value=cancel]').click();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert(await trustee.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  assert.deepEqual((await pg.query('select * from vault_cloud_snapshots where owner_user_id=$1',[owner])).rows,designRecordBefore.rows,'design captures preserve encrypted cloud record');
  assert.equal(mails.length,designMailCount,'cancelled design dialogs trigger no deliveries');
  await page.setViewportSize({width:1280,height:950});await page.locator('[data-tab=people]').click();await page.screenshot({path:'/tmp/estate-owner-isolated.png',fullPage:true});await trustee.screenshot({path:'/tmp/estate-trustee-isolated.png',fullPage:true});
  assert.deepEqual(errors,[]);
  console.log('PASS: Chromium actual owner/trustee UI, legacy data/key preservation, password-protected local storage, local QR, per-person mail/WhatsApp, A4 print, two-key open, one-key refusal, alarm mail, 24h gate, authenticated cancellation, edit persistence, lock, 320/375/768/1280/1440px');
 }catch(error){for(const p of context.pages()){try{console.error('BROWSER DIAGNOSTIC',new URL(p.url()).pathname,await p.evaluate(()=>({error:window.__estateTestError||null,loginHidden:document.getElementById('login-panel')?.hidden,ownerVisible:!document.getElementById('owner-app')?.hidden,notice:document.getElementById('message')?.classList.contains('error')?'error':'none'})));await p.screenshot({path:'/tmp/estate-failure-'+context.pages().indexOf(p)+'.png',fullPage:true});}catch{}}console.error('BROWSER ERRORS',errors);throw error;}finally{global.fetch=originalFetch;await browser.close();server.close();await pg.end();fs.unlinkSync(tempfile);}
})().catch(e=>{console.error(e);process.exitCode=1;});
