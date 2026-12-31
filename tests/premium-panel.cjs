const assert = require('node:assert/strict');
const fs = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const {assertPdfText,assertPdfImages}=require('./pdf-text-check.cjs');
const {recordPdfVisual}=require('./pdf-visual-check.cjs');
async function openOffline(browser, delivery, verify, {markers,excluded,ordered=false,imageCount,exactPages,interactivePrint=false}){
 const dir=fs.mkdtempSync(join(tmpdir(),'toolya-offline-'));
 const offline=await browser.newPage({offline:true});
 try {
  const name=delivery.suggestedFilename();
  assert.match(name,/^[a-zA-Z0-9-]+[.]html$/);
  const target=join(dir,name);
  const network=[];
  offline.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url());});
  await delivery.saveAs(target);
  await offline.goto(pathToFileURL(target).href);
  assert.equal(await offline.evaluate(()=>document.contentType),'text/html');
  // Print the original downloaded state before interactive checklist changes.
  // Verify a real Chromium print document as well as the interactive HTML.
  // These are synthetic data only; no files are published or kept.
  for(const format of ['A4','Letter']){
   const pdf=await offline.pdf({format,margin:{top:'12mm',bottom:'12mm',left:'12mm',right:'12mm'},printBackground:true});
   assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
   assert(pdf.length>3000,format+' '+name);
   assert((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length>0,format+' missing page: '+name);
   const pages=assertPdfText(pdf,markers,excluded);
   if(exactPages!==undefined)assert.equal(pages.length,exactPages,format+' unexpected page count: '+name);
   if(imageCount!==undefined)assertPdfImages(pdf,imageCount);
   if(ordered){
    let last=-1;
    const text=pages.join(' ');
    for(const marker of markers){const at=text.indexOf(marker,last+1);assert(at>last,'PDF route order mismatch: '+marker);last=at;}
   }
   recordPdfVisual(pdf,name,format);
   console.log('PASS offline print '+format+' '+name);
   console.log('PREMIUM_REMAINING_PDF_TEXT_PASS '+format+' '+name);
  }
  await verify(offline);
  if(interactivePrint)for(const format of ['A4','Letter']){
   const pdf=await offline.pdf({format,margin:{top:'12mm',bottom:'12mm',left:'12mm',right:'12mm'},printBackground:true});
   assertPdfText(pdf,markers,excluded);
   recordPdfVisual(pdf,name+'-checked',format);
  }
  assert.deepEqual(network,[]);
 } finally {
  await offline.close();
  fs.rmSync(dir,{recursive:true,force:true});
 }
}
const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH, args:['--no-sandbox']});
 try{
 const page=await b.newPage({viewport:{width:320,height:680}});
 page.setDefaultTimeout(3000);
 const errors=[];
 page.on('pageerror',err=>errors.push(String(err)));
 await page.route('**/*',route=>{
   const name=new URL(route.request().url()).pathname;
   if(name==='/premium.css')return route.fulfill({contentType:'text/css',body:fs.readFileSync('shared/toolya/premium.css')});
   if(name==='/')return route.fulfill({contentType:'text/html',body:'<main></main>'});
   if(['/tools/estate/folder-practice.mjs','/tools/moving/moving-helper-sheet.mjs','/tools/moving/moving-state.mjs','/tools/pet-health/visit-summary.mjs','/tools/baking/trial-card.mjs','/shared/toolya/measurement-units.mjs','/tools/housemates/swap-preview.mjs','/tools/wishes/budget-preview.mjs','/tools/meters/tariff-preview.mjs','/tools/car/repair-preview.mjs','/tools/plants/sitter-sheet.mjs','/tools/loans/partial-return.mjs','/tools/parking/route-card.mjs'].includes(name))
    return route.fulfill({contentType:'text/javascript',body:fs.readFileSync(name.slice(1))});
   if(!['/premium.mjs','/cloud-auth-gate.mjs'].includes(name))return route.abort();
   return route.fulfill({contentType:'text/javascript',body:fs.readFileSync('shared/toolya'+name)});
 });
 await page.goto('https://isolated.invalid/');
 await page.evaluate(async zip64=>{
  const {mountPass}=await import('/premium.mjs');
  window.fixtureZip=()=>new Blob([Uint8Array.from(atob(zip64),c=>c.charCodeAt(0))],{type:'application/octet-stream'});
  const zipBytes=await window.fixtureZip().arrayBuffer();
  const pin={size:zipBytes.byteLength,sha256:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',zipBytes)),x=>x.toString(16).padStart(2,'0')).join('')};
  window.start=(lang,tool,enabled,state="none")=>{
   const main=document.querySelector('main');main.replaceChildren();
   let paid=false,actionCalls=0;
   window.premiumActionCalls=()=>actionCalls;
   const client={auth:{getUser:async()=>({data:{user:{id:'local',email_confirmed_at:'confirmed'}}}),
    onAuthStateChange:fn=>{window.logout=()=>fn('SIGNED_OUT',null);return {data:{subscription:{unsubscribe(){}}}}}},
    rpc:async()=>({data:{active:paid,lifetime:paid}}),
    functions:{invoke:async(name,options)=>{
     if(name==='premium-claim' && options.body.action==='status'){
      return state==='error'?{error:true}:{data:{state:state.startsWith('delayed-')?'none':state,products:[
       {url:'https://ko-fi.com/s/example',price:5,months:1},
       {url:'https://ko-fi.com/s/wrong',price:1,months:6},
       {url:'https://ko-fi.com/s/repeated',price:5,months:1},
       {url:'https://example.invalid/s/fake',price:1,months:1}
      ]}};
     }
     if(name==='premium-claim'){
      const {action,code}=options.body;
      actionCalls++;
      if(state==='delayed-'+action)return new Promise(resolve=>{
       window.finishPremiumAction=()=>{
        if(action==='confirm')paid=code==='123456abcdef'&&options.body.consent===true;
        resolve({data:{claimed:paid}});
       };
      });
      paid=action==='confirm' && code==='123456abcdef'&&options.body.consent===true;return {data:{claimed:paid}};
     }
     return {data:window.fixtureZip()};
    }}};
   window.toolyaAuth={get:()=>client};
   let locale=lang;
   const options={enabled,downloads:state==='bundle'?[tool,'meters','budget','meters','other']:[tool],products:[],zipIntegrity:state==='unpinned'?{}:{[tool]:pin,meters:pin,budget:pin}};
   window.switchPremiumLanguage=next=>{locale=next;mountPass(main,tool,()=>locale,options)};
   mountPass(main,tool,()=>locale,options);
  };
 },'UEsDBBQAAAAAAAAAIQDuQOUFBwAAAAcAAAAIAAAAdGVzdC50eHRmaXh0dXJlUEsBAhQDFAAAAAAAAAAhAO5A5QUHAAAABwAAAAgAAAAAAAAAAAAAAIABAAAAAHRlc3QudHh0UEsFBgAAAAABAAEANgAAAC0AAAAAAA==');
 // Reuse the exact mountPass call that the platform performs on locale changes.
 await page.evaluate(()=>start('de','parking',true));
 await page.click('[data-pass]>summary');
 await page.getByLabel('Einmalcode aus der E-Mail').waitFor();
 await page.evaluate(()=>switchPremiumLanguage('en'));
 const englishCode=page.getByLabel('One-time code from email');
 await englishCode.waitFor();
 await englishCode.fill('123456abcdef');
 await page.evaluate(()=>switchPremiumLanguage('de'));
 const languageReset=page.getByRole('button',{name:'Sprache wechseln und Premium-Eingaben zurücksetzen',exact:true});
 await languageReset.waitFor();
 assert.equal(await englishCode.inputValue(),'123456abcdef');
 await page.evaluate(()=>switchPremiumLanguage('en'));
 assert.equal(await languageReset.count(),0);
 assert.equal(await englishCode.inputValue(),'123456abcdef');
 await page.evaluate(()=>switchPremiumLanguage('de'));
 await languageReset.click();
 const germanCode=page.getByLabel('Einmalcode aus der E-Mail');
 await germanCode.waitFor();
 assert.equal(await germanCode.inputValue(),'');
 console.log('PREMIUM_LOCALE_SWITCH_PASS idle and explicit draft reset');
 // A language change cannot reset the panel while an external action is pending.
 for(const lang of ['de','en']){
  const en=lang==='en',next=en?'de':'en';
  await page.evaluate(lang=>start(lang,'parking',true,'delayed-request'),lang);
  await page.click('[data-pass]>summary');
  const request=page.getByRole('button',{name:en?'Email me a code':'Code per E-Mail anfordern',exact:true});
  await request.click();assert.equal(await request.isDisabled(),true);
  await page.evaluate(next=>switchPremiumLanguage(next),next);
  const reset=page.getByRole('button',{name:en?'Sprache wechseln und Premium-Eingaben zurücksetzen':'Switch language and reset Premium inputs',exact:true});
  await reset.click();
  await page.getByText(en?'Warte, bis die laufende Premium-Aktion beendet ist, bevor du die Sprache wechselst.':'Wait for the current Premium action to finish before switching languages.',{exact:true}).waitFor();
  assert.equal(await request.isDisabled(),true);
  assert.equal(await page.evaluate(()=>premiumActionCalls()),1);
  await page.evaluate(()=>finishPremiumAction());
  await page.waitForFunction(()=>!document.querySelector('[data-premium-action-pending]'));
  await reset.click();
  await page.getByLabel(en?'Einmalcode aus der E-Mail':'One-time code from email').waitFor();
  assert.equal(await page.evaluate(()=>premiumActionCalls()),1);
  console.log('PREMIUM_LOCALE_PENDING_REQUEST_PASS '+lang);
 }
 // Pending successful claim may finish and redraw in the new language;
 // the old code must not survive the completed claim.
 await page.evaluate(()=>start('de','parking',true,'delayed-confirm'));
 await page.click('[data-pass]>summary');
 await page.getByLabel('Einmalcode aus der E-Mail').fill('123456abcdef');
 const pendingClaim=page.getByRole('button',{name:'Kauf diesem Konto zuordnen',exact:true});
 // Without the explicit choice nothing is sent and the typed code stays.
 await pendingClaim.click();
 await page.getByText('Bitte stimme zuerst der sofortigen Freischaltung zu.',{exact:true}).waitFor();
 const consent=page.getByRole('checkbox',{name:/Ich stimme ausdrücklich zu/});
 assert.equal(await consent.evaluate(x=>x===document.activeElement),true);assert.equal(await consent.isChecked(),false);
 assert.equal(await page.evaluate(()=>premiumActionCalls()),0);assert.equal(await page.getByLabel('Einmalcode aus der E-Mail').inputValue(),'123456abcdef');
 await consent.check();
 await pendingClaim.click();assert.equal(await pendingClaim.isDisabled(),true);
 await page.evaluate(()=>switchPremiumLanguage('en'));
 await page.getByRole('button',{name:'Switch language and reset Premium inputs',exact:true}).click();
 await page.getByText('Wait for the current Premium action to finish before switching languages.',{exact:true}).waitFor();
 assert.equal(await pendingClaim.isDisabled(),true);
 assert.equal(await page.evaluate(()=>premiumActionCalls()),1);
 await page.evaluate(()=>finishPremiumAction());
 await page.getByText('Lifetime access',{exact:true}).waitFor();
 assert.equal(await page.getByLabel('One-time code from email').count(),0);
 assert.equal(await page.locator('.ty-pass-locale-notice').count(),0);
 assert.equal(await page.evaluate(()=>premiumActionCalls()),1);
 console.log('PREMIUM_LOCALE_PENDING_CLAIM_PASS');

 await page.evaluate(()=>start('de','estate',false));
 assert.equal(await page.locator('details').count(),0);
 for(const lang of ['de','en']){
  await page.evaluate(lang=>start(lang,'estate',true),lang);
  await page.click('[data-pass]>summary');
  const practice=page.locator('.ty-pass-practice');
  await practice.locator('summary').click();
  const next=()=>practice.locator('button').first().click();
  await next();
  for(const box of await practice.getByRole('checkbox').all())await box.check();
  await next();
  assert.equal(await practice.locator('input').count(),0);
  await next();
  for(const box of (await practice.getByRole('checkbox').all()).slice(0,3))await box.check();
  await next();
  await practice.getByText(/A: (Ja|Yes) · B: (Offen|Open)/).waitFor();
  await practice.getByText(/(?:Gemeinsam bestätigt|Confirmed together): 3 \/ 4/).waitFor();
  const saveResult=practice.getByRole('button',{name:lang==='en'?'Download result':'Ergebnis herunterladen',exact:true});
  async function checkPracticeReport(count){
   const [file]=await Promise.all([page.waitForEvent('download'),saveResult.click()]);
   assert.equal(file.suggestedFilename(),lang==='en'?'Toolya-Rehearsal-Result.html':'Toolya-Probeergebnis.html');
   const marker=(lang==='en'?'Confirmed together: ':'Gemeinsam bestätigt: ')+count+' / 4';
   const hint=lang==='en'?'Remove personal information and access codes.':'Entfernt persönliche Daten und Zugangscodes.';
   const note=lang==='en'?'Actual access permissions were not tested.':'Keine echten Zugriffsrechte geprüft.';
   await openOffline(b,file,async offline=>{
    assert.equal(await offline.locator('html').getAttribute('lang'),lang);
    assert.equal(await offline.locator('li').count(),4);
    assert.equal(await offline.getByText(marker,{exact:true}).count(),1);
    assert.equal(await offline.getByText(hint,{exact:true}).count(),count===3?1:0);
    assert.equal(await offline.locator('input,textarea,script').count(),0);
   },{markers:[marker,note,...(count===3?[hint]:[])],excluded:count===4?/Remove personal information and access codes|Entfernt persönliche Daten und Zugangscodes|synthetic@example\.invalid/:/synthetic@example\.invalid/,exactPages:1});
  }
  await checkPracticeReport(3);
  await next();
  assert.equal(await practice.locator('input').count(),1);
  await practice.locator('input').check();
  await next();await next();
  assert.equal(await practice.locator('input').isChecked(),false);
  await practice.locator('input').check();await next();
  await practice.getByText(/Beide bestätigen|Both confirm/).waitFor();
  await practice.getByText(/(?:Gemeinsam bestätigt|Confirmed together): 4 \/ 4/).waitFor();
  await checkPracticeReport(4);
  console.log('PREMIUM_ESTATE_REHEARSAL_REPORT_PASS '+lang);
  await practice.getByRole('button',{name:/Neu starten|Restart/}).click();
  await next();
  await practice.getByText(/(?:Gemeinsam bestätigt|Confirmed together): 0 \/ 4/).waitFor();
  await page.evaluate(()=>logout());
  assert.equal(await practice.count(),0);
 }
 for(const lang of ['de','en']){
  await page.evaluate(lang=>{
   start(lang,'moving',true,'bundle');
   window.toolyaAuth.get().rpc=async()=>({data:{active:false,lifetime:false,until:'2020-01-01T00:00:00Z'}});
  },lang);
  await page.click('[data-pass]>summary');
  await page.getByText(/Premium has expired|Premium ist abgelaufen/).waitFor();
  await page.click('.ty-pass-library>summary');
  assert.equal(await page.locator('.ty-pass-library details').count(),2);
  assert.equal(await page.getByRole('button',{name:/ZIP/}).count(),0);
  await page.locator('.ty-pass-library details summary').first().click();
  await page.getByText(/2.000 kWh|2,000 kWh/).waitFor();
  await page.evaluate(()=>{window.toolyaAuth.get().rpc=async()=>({data:{active:true,lifetime:false,until:new Date(Date.now()+259200000).toISOString()}})});
  await page.click('[data-pass]>summary');await page.click('[data-pass]>summary');
  await page.getByText(/Noch rund 3 Tage|About 3 days left/).waitFor();
  await page.click('.ty-pass-library>summary');
  assert.equal(await page.getByRole('button',{name:/ZIP/}).count(),3);
  assert.equal(await page.getByRole('link').count(),0);
  await page.evaluate(()=>logout());
 }
 // Each package has independent feedback. Reject malformed replies without
 // saving them under a ZIP name, then permit a successful retry.
 for(const lang of ['de','en']){
  await page.evaluate(lang=>{
   start(lang,'moving',true,'bundle');
   const client=window.toolyaAuth.get();
   client.rpc=async()=>({data:{active:true,lifetime:true}});
   const calls=[];
   window.zipCalls=calls;window.zipReplies={};
   client.functions.invoke=async(name,{body})=>{
    if(name!=='premium-download')return {data:{state:'none',products:[]}};
    calls.push(body.tool);
    return new Promise(resolve=>{window.zipReplies[body.tool]=resolve});
   };
  },lang);
  await page.click('[data-pass]>summary');
  const mainZip=page.getByRole('button',{name:lang==='en'?'Box handover · ZIP':'Kistenübergabe · ZIP',exact:true});
  await mainZip.waitFor();
  await page.click('.ty-pass-library>summary');
  const meterZip=page.getByRole('button',{name:lang==='en'?'Bill check · ZIP':'Rechnungscheck · ZIP',exact:true});
  const mainStatus=page.getByRole('status').filter({hasText:lang==='en'?'Box handover:':'Kistenübergabe:'});
  const meterStatus=page.getByRole('status').filter({hasText:lang==='en'?'Bill check:':'Rechnungscheck:'});
  let extra=0;const listener=()=>extra++;
  page.on('download',listener);
  await mainZip.click();await meterZip.click();
  assert.equal(await mainZip.isDisabled(),true);assert.equal(await meterZip.isDisabled(),true);
  await page.evaluate(()=>window.zipReplies.moving({data:new Blob(['<html>not a ZIP</html>'])}));
  await mainStatus.filter({hasText:/erneut versuchen|try again/}).waitFor();
  assert.equal(await mainZip.isDisabled(),false);assert.equal(await meterZip.isDisabled(),true);
  await meterStatus.filter({hasText:/Lade Datei|Fetching file/}).waitFor();
  const received=page.waitForEvent('download');
  await page.evaluate(()=>window.zipReplies.meters({data:window.fixtureZip()}));
  const file=await received;
  assert.equal(file.suggestedFilename(),'Toolya-meters.zip');
  assert.equal(fs.readFileSync(await file.path()).toString('base64'),'UEsDBBQAAAAAAAAAIQDuQOUFBwAAAAcAAAAIAAAAdGVzdC50eHRmaXh0dXJlUEsBAhQDFAAAAAAAAAAhAO5A5QUHAAAABwAAAAgAAAAAAAAAAAAAAIABAAAAAHRlc3QudHh0UEsFBgAAAAABAAEANgAAAC0AAAAAAA==');
  await meterStatus.filter({hasText:/Downloadordner|Downloads folder/}).waitFor();
  await mainStatus.filter({hasText:/erneut versuchen|try again/}).waitFor();
  for(const kind of ['empty','truncated','error','object','tampered']){
   await mainZip.click();
   await page.evaluate(kind=>{
    const reply=kind==='empty'?{data:new Blob([])}:kind==='truncated'?{data:window.fixtureZip().slice(0,-22)}:
     kind==='error'?{error:true}:kind==='tampered'?{data:new Blob([window.fixtureZip().slice(0,40),new Uint8Array([0x41]),window.fixtureZip().slice(41)])}:{data:{size:100}};
    window.zipReplies.moving(reply);
   },kind);
   await mainStatus.filter({hasText:/erneut versuchen|try again/}).waitFor();
   assert.equal(await mainZip.isDisabled(),false);
  }
  assert.equal(extra,1,'malformed response triggered a download');
  const retry=page.waitForEvent('download');
  await mainZip.click();await page.evaluate(()=>window.zipReplies.moving({data:window.fixtureZip()}));
  const good=await retry;
  assert.equal(good.suggestedFilename(),'Toolya-moving.zip');
  assert.equal(fs.readFileSync(await good.path()).toString('base64'),'UEsDBBQAAAAAAAAAIQDuQOUFBwAAAAcAAAAIAAAAdGVzdC50eHRmaXh0dXJlUEsBAhQDFAAAAAAAAAAhAO5A5QUHAAAABwAAAAgAAAAAAAAAAAAAAIABAAAAAHRlc3QudHh0UEsFBgAAAAABAAEANgAAAC0AAAAAAA==');
  await mainStatus.filter({hasText:/Downloadordner|Downloads folder/}).waitFor();
  assert.equal(extra,2);page.off('download',listener);
  assert.deepEqual(await page.evaluate(()=>window.zipCalls),['moving','meters','moving','moving','moving','moving','moving','moving']);
  // Logout during the new full-archive digest must not save the file.
  await mainZip.click();
  await page.evaluate(()=>{
   const blob=window.fixtureZip(),read=blob.arrayBuffer.bind(blob);
   blob.arrayBuffer=()=>new Promise(resolve=>{window.finishZipInspection=()=>read().then(resolve)});
   window.zipReplies.moving({data:blob});
  });
  await page.waitForFunction(()=>typeof window.finishZipInspection==='function');
  page.on('download',listener);
  await page.evaluate(()=>{logout();window.finishZipInspection();delete window.finishZipInspection});
  await page.waitForFunction(()=>!document.querySelector('[data-pass]').open);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(extra,2,'download escaped during format inspection');
  page.off('download',listener);
  // Missing release pin fails before asking the backend for a protected file.
  await page.evaluate(lang=>{
   start(lang,'moving',true,'unpinned');
   const client=window.toolyaAuth.get();
   client.rpc=async()=>({data:{active:true,lifetime:true}});
   window.unpinnedCalls=0;
   client.functions.invoke=async(name)=>{if(name==='premium-download')window.unpinnedCalls++;return {data:window.fixtureZip()}};
  },lang);
  await page.click('[data-pass]>summary');
  await mainZip.click();
  await mainStatus.filter({hasText:/erneut versuchen|try again/}).waitFor();
  assert.equal(await page.evaluate(()=>window.unpinnedCalls),0);
  assert.equal(await mainZip.isDisabled(),false);
  await page.evaluate(()=>logout());
  console.log('PREMIUM_ZIP_INTEGRITY_PASS '+lang);
  console.log('PREMIUM_ZIP_RETRY_PASS '+lang);
 }
 // Regression: an account switch during the initial getUser must not
 // bind old-owner data to the new account's active pass.
 for(const lang of ['de','en']){
  await page.evaluate(lang=>{
   start(lang,'moving',true);
   const main=document.querySelector('main'),basic=document.createElement('textarea');
   basic.dataset.basicFixture='';basic.value='basic draft survives';main.prepend(basic);
   const client=window.toolyaAuth.get();
   window.authRace={rpc:0,unsubscribe:0};
   client.auth.getUser=()=>new Promise(resolve=>{window.finishOldUser=()=>resolve({data:{user:{id:'local',email_confirmed_at:'confirmed'}}});});
   client.auth.onAuthStateChange=fn=>{
    window.switchBeforeVerification=()=>fn('SIGNED_IN',{user:{id:'other'}});
    return {data:{subscription:{unsubscribe(){window.authRace.unsubscribe++;}}}};
   };
   client.rpc=async()=>{window.authRace.rpc++;return {data:{active:true,lifetime:true}}};
  },lang);
  await page.click('[data-pass]>summary');
  await page.waitForFunction(()=>typeof window.finishOldUser==='function');
  assert.equal(await page.evaluate(()=>typeof window.switchBeforeVerification==='function'),true);
  await page.evaluate(()=>{window.switchBeforeVerification();window.finishOldUser();});
  await page.waitForFunction(()=>!document.querySelector('[data-pass]').open);
  assert.deepEqual(await page.evaluate(()=>window.authRace),{rpc:0,unsubscribe:1});
  assert.equal(await page.locator('[data-pass] button').count(),0);
  assert.equal(await page.locator('[data-basic-fixture]').inputValue(),'basic draft survives');
  await page.evaluate(()=>{delete window.finishOldUser;delete window.switchBeforeVerification;});
 }
 // A late response after sign-out may not trigger a protected download,
 // or alter even unsaved Basic form data outside the Premium panel.
 for(const lang of ['de','en']){
  await page.evaluate(lang=>{
   start(lang,'budget',true);
   const main=document.querySelector('main'),basic=document.createElement('textarea');
   basic.dataset.basicFixture='';basic.value='basic draft survives';main.prepend(basic);
   const client=window.toolyaAuth.get();
   client.rpc=async()=>({data:{active:true,lifetime:true}});
   client.functions.invoke=()=>new Promise(resolve=>{window.finishDownload=()=>resolve({data:window.fixtureZip()});});
  },lang);
  await page.click('[data-pass]>summary');
  await page.getByRole('button',{name:/ZIP/}).click();
  await page.waitForFunction(()=>typeof window.finishDownload==='function');
  let leaked=0;const listener=()=>leaked++;
  page.on('download',listener);
  await page.evaluate(()=>{logout();window.finishDownload();});
  await page.waitForFunction(()=>!document.querySelector('[data-pass]').open);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(leaked,0);page.off('download',listener);
  assert.equal(await page.locator('[data-pass] button').count(),0);
  assert.equal(await page.locator('[data-basic-fixture]').inputValue(),'basic draft survives');
  await page.evaluate(()=>{delete window.finishDownload;});
 }
 // Keyboard focus must survive account-driven removal of the shared panel,
 // without moving focus out of an independent Basic input.
 for(const lang of ['de','en'])for(const focused of ['premium','basic']){
  await page.evaluate(lang=>{
   start(lang,'budget',true);
   const basic=document.createElement('textarea');basic.dataset.basicFixture='';
   basic.value='basic survives';document.querySelector('main').prepend(basic);
  },lang);
  const summary=page.locator('[data-pass]>summary');
  await summary.focus();await page.keyboard.press('Enter');
  const code=page.locator('[data-pass] input[type=text]');
  await code.waitFor();await (focused==='premium'?code:page.locator('[data-basic-fixture]')).focus();
  await page.evaluate(()=>logout());
  await page.waitForFunction(()=>!document.querySelector('[data-pass]').open);
  assert.equal(await page.evaluate(()=>document.activeElement?.matches('[data-pass]>summary')),focused==='premium');
  assert.equal(await page.evaluate(()=>document.activeElement?.matches('[data-basic-fixture]')),focused==='basic');
  assert.equal(await page.locator('[data-basic-fixture]').inputValue(),'basic survives');
 }
 for(const state of ['pending','sent','delivery_failed','review','error','none']){
  await page.evaluate(state=>start('en','budget',true,state),state);
  await page.click('summary');await page.locator('input[type=text]').waitFor();
  assert.equal(await page.locator('a').count(),state==='none'?2:0);
  if(state==='delivery_failed')await page.getByText(/Code delivery failed/).waitFor();
  if(state==='none')assert.equal(await page.locator('.ty-pass-offers a').textContent(),'1 month · 5 €');
  if(state==='none'){
   // Site-wide link colour, as shipped by the theme. Offers must stay readable on their light buttons.
   const theme=await page.addStyleTag({content:'@layer cyber{a:not(.button,.cta,.brand){color:#8cf4ff!important}}'});
   assert.equal(await page.locator('.ty-pass-offers a').evaluate(a=>getComputedStyle(a).color),'rgb(8, 24, 46)');
   await theme.evaluate(node=>node.remove());
  }
  await page.evaluate(()=>logout());
 }
 for(const tool of ['estate','budget','moving','pet-health','baking','housemates','wishes','meters','car','plants','loans','parking']){
  for(const lang of ['en','de']){
   await page.evaluate(([l,t])=>{
    start(l,t,true);
    const main=document.querySelector('main'),basic=document.createElement('textarea');
    basic.dataset.basicFixture='';basic.value='unchanged '+t;main.prepend(basic);
    const client=window.toolyaAuth.get(),original=client.rpc;
    client.rpc=async()=>{const result=await original();return result.data.active?result:{data:{active:false,lifetime:false,until:'2020-01-01T00:00:00Z'}};};
   },[lang,tool]);
   const summary=page.locator('[data-pass]>summary');
   await summary.focus();await page.keyboard.press('Enter');
   await page.getByText(/Premium has expired|Premium ist abgelaufen/).waitFor();
   await page.locator('.ty-pass-example').waitFor();
   assert.equal(await summary.evaluate(el=>document.activeElement===el),true,tool+' keyboard focus');
   assert.equal(await page.getByRole('button',{name:/ZIP/}).count(),0,tool+' expired ZIP');
   assert.equal(await page.locator('[data-basic-fixture]').inputValue(),'unchanged '+tool);
   if(tool==='estate')assert.equal(await page.locator('.ty-pass-practice').count(),1,'free rehearsal after expiry');
   const listed=await page.locator('.ty-pass-features').count();
   assert.deepEqual(await page.locator('.ty-pass-example small').allInnerTexts(),
    [...(listed?[lang==='en'?'What you get':'Das ist enthalten']:[]),lang==='en'?'Example':'Beispiel']);
   if(tool==='meters')assert.equal(await page.locator('.ty-pass-features li').count(),5,'meters lists its four parts and the exports');
   for(const width of [320,360,390,430,768,1024,1440]){
    await page.setViewportSize({width,height:720});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),tool+' '+lang+' '+width);
   }
   await page.setViewportSize({width:320,height:680});
   await page.locator('button').first().click();
   await page.getByText(lang==='en'?'If the purchase matches':'Bei passendem Kauf',{exact:false}).waitFor();
   await page.fill('input','123456abcdef');await page.locator('.ty-pass-consent input').check();await page.locator('button').last().click();
   await page.getByText(lang==='en'?'Lifetime access':'Dauerzugang').waitFor();
   const d=page.waitForEvent('download');await page.click('button');assert.equal((await d).suggestedFilename(),'Toolya-'+tool+'.zip');
   await page.evaluate(()=>logout());await page.waitForFunction(()=>!document.querySelector('button'));
   assert.equal(await page.locator('[data-basic-fixture]').inputValue(),'unchanged '+tool);
  }
 }
 // Exercise actual private plans when supplied locally. CI only needs the synthetic fixture.
 const root=process.env.TOOLYA_TEST_PLANS;
 for(const id of root?['budget','car','meters','plants','moving','pet-health','baking','wishes','housemates','loans','parking']:['budget']){
  const html=root?fs.readFileSync(require('node:path').join(root,'Toolya-'+id+'.html'),'utf8'):'<html lang="de"><body><button id="lang" onclick="document.documentElement.lang=\'en\'">English</button></body></html>';
  const hash=require('node:crypto').createHash('sha256').update(html).digest('hex');
  for(const valid of [false,true]){
   await page.evaluate(async({html,id,hash,valid})=>{
    const {mountPass}=await import('/premium.mjs');
    const main=document.querySelector('main');main.replaceChildren();
    const client=window.toolyaAuth.get();
    client.rpc=async()=>({data:{active:true,lifetime:true}});
    client.functions.invoke=async()=>({data:new Blob([valid?html:html+'!'])});
    window.toolyaAuth.get=()=>client;
    mountPass(main,id,()=>'en',{enabled:true,downloads:[],products:[],plans:{[id]:hash}});
   },{html,id,hash,valid});
   await page.click('summary');await page.click('main button');
   if(!valid){await page.getByText('Unable to open the plan.',{exact:false}).waitFor();assert.equal(await page.locator('iframe').count(),0);continue}
   await page.frameLocator('iframe').locator('html[lang="en"]').waitFor();
   const frame=page.frames()[1];
   assert(await frame.evaluate(()=>{try{void parent.document;return false}catch{return true}}));
   if(root)assert(await frame.evaluate('!!output && document.documentElement.scrollWidth<=innerWidth'));
   await page.getByText('Back',{exact:true}).click();
   await page.getByText('Keep editing',{exact:true}).click();
   await page.evaluate(()=>logout());await page.waitForFunction(()=>!document.querySelector('iframe'));
  }
 }
 // A shared launch gate prevents two budget plan buttons from opening
 // competing viewers. An independently released HTML plan has no ZIP fallback.
 for(const lang of ['de','en']){
  const html='<html lang="en"><body>isolated plan</body></html>';
  const hash=require('node:crypto').createHash('sha256').update(html).digest('hex');
  await page.evaluate(async({lang,hash,html})=>{
   const {mountPass}=await import('/premium.mjs');
   start(lang,'budget',true);
   const main=document.querySelector('main'),client=window.toolyaAuth.get();
   main.replaceChildren();
   client.rpc=async()=>({data:{active:true,lifetime:true}});
   window.planCalls=0;
   client.functions.invoke=async(name,{body})=>{
    if(name!=='premium-download')return {data:{state:'none',products:[]}};
    window.planCalls++;
    return new Promise(resolve=>{window.finishPlan=valid=>resolve({data:new Blob([valid?html:'wrong'])})});
   };
   window.toolyaBudgetPlanning={showPayday:async local=>{local.textContent='ISOLATED PERSONAL PLAN'}};
   mountPass(main,'budget',()=>lang,{enabled:true,downloads:[],products:[],plans:{budget:hash}});
  },{lang,hash,html});
  await page.click('[data-pass]>summary');
  const personal=page.getByRole('button',{name:lang==='en'?'Use my financial plan':'Mit meiner Finanzplanung rechnen',exact:true});
  const standalone=page.getByRole('button',{name:lang==='en'?'Open standalone plan with example':'Separaten Plan mit Beispiel öffnen',exact:true});
  await standalone.click();
  assert.equal(await standalone.isDisabled(),true);assert.equal(await personal.isDisabled(),true);
  await personal.evaluate(el=>el.click());assert.equal(await page.evaluate(()=>window.planCalls),1);
  await page.evaluate(()=>window.finishPlan(false));
  const error=page.getByText(lang==='en'?'Unable to open the plan. Please try again.':'Plan kann nicht geöffnet werden. Bitte erneut versuchen.',{exact:true});
  await error.waitFor();
  assert.equal(await standalone.isDisabled(),false);assert.equal(await personal.isDisabled(),false);
  assert.equal(await page.getByRole('button',{name:/ZIP/}).count(),0);
  await personal.click();
  assert.equal(await standalone.isDisabled(),true);assert.equal(await personal.isDisabled(),true);
  await standalone.evaluate(el=>el.click());assert.equal(await page.evaluate(()=>window.planCalls),2);
  await page.evaluate(()=>window.finishPlan(true));
  await page.getByText('ISOLATED PERSONAL PLAN',{exact:true}).waitFor();
  assert.equal(await page.locator('dialog[open]').count(),1);
  assert.equal(await error.count(),0);
  await page.getByRole('button',{name:lang==='en'?'Back':'Zurück',exact:true}).click();
  await page.getByRole('button',{name:lang==='en'?'Close plan':'Plan schließen',exact:true}).click();
  assert.equal(await page.locator('dialog').count(),0);
  assert.equal(await personal.evaluate(el=>el===document.activeElement),true);
  await standalone.click();await page.evaluate(()=>window.finishPlan(true));
  await page.frameLocator('iframe').getByText('isolated plan',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.planCalls),3);
  // Repeated Escape lets a browser close the dialog without asking. The
  // unsaved plan must stay open, modal and loaded until it is confirmed.
  const frame=await page.locator('iframe').elementHandle();
  await page.evaluate(()=>document.querySelector('dialog').close());
  await page.waitForFunction(()=>document.querySelector('dialog')?.matches(':modal'));
  assert.equal(await frame.evaluate(el=>el===document.querySelector('dialog iframe')),true);
  await page.frameLocator('iframe').getByText('isolated plan',{exact:true}).waitFor();
  await page.evaluate(()=>{logout();delete window.toolyaBudgetPlanning;});
  await page.waitForFunction(()=>!document.querySelector('dialog'));
  console.log('PREMIUM_PLAN_LAUNCH_GATE_PASS '+lang);
 }
 for(const locale of ['de','en']){
  await page.evaluate(async locale=>{
   const {mountPass}=await import('/premium.mjs');
   const main=document.querySelector('main');main.replaceChildren();
   const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
   const client=window.toolyaAuth.get();
   client.rpc=async()=>({data:{active:true,lifetime:true}});
   window.toolyaMovingPremiumSnapshot=user=>user==='local'?window.sheetData:null;
   window.sheetData={locations:[],boxes:[{id:12,name:'PRIVATE-BOX',contents:['PRIVATE'],keepWithMe:false}],
    moving:{schemaVersion:1,projects:[{id:id(1),name:'PRIVATE-PROJECT',status:'active'}],
     rooms:[{id:id(2),projectId:id(1),name:'PRIVATE-ROOM'}],
     assignments:[{id:id(3),projectId:id(1),targetRoomId:id(2),boxId:12,trip:'PRIVATE-TRIP',status:'planned',priority:'normal'}]}};
   window.sheetData.boxes.push({id:8,name:'PRIVATE-OTHER',contents:[]});
   window.sheetData.moving.assignments.push({...window.sheetData.moving.assignments[0],id:id(4),boxId:8,trip:'SECOND'});
   mountPass(main,'moving',()=>locale,{enabled:true,downloads:['moving'],plans:{}});
  },locale);
  const title=locale==='en'?'Helper list from my move':'Helferliste aus meinem Umzug';
  const save=locale==='en'?'Download helper list':'Helferliste herunterladen';
  await page.click('summary');
  await page.getByRole('button',{name:title,exact:true}).click();
  const overview=page.locator('[data-arrival-overview]');
  assert.match(await overview.innerText(),/0 \/ 2/);
  const number=page.getByLabel(locale==='en'?'Box number':'Kistennummer',{exact:true});
  await number.fill('08');await number.press('Enter');
  await page.locator('fieldset [role=status]').filter({hasText:/SECOND · PRIVATE-ROOM/}).waitFor();
  await page.locator('select').selectOption('1');
  await page.locator('[data-arrival-warnings] li').filter({hasText:/8 → SECOND/}).waitFor();
  const receipt=page.getByRole('button',{name:/Empfang ausdrücklich bestätigen|Explicitly confirm receipt/});
  assert.equal(await receipt.isDisabled(),true);
  await number.fill('08');await number.press('Enter');
  await page.getByText(locale==='en'?'All boxes on this list checked.':'Alle Kisten dieser Liste geprüft.').waitFor();
  assert.equal(await page.locator('[data-arrival-warnings] li').count(),0);
  await page.locator('[data-arrival-history] summary').click();
  await page.locator('[data-arrival-history] li').filter({hasText:/korrigiert|corrected/}).waitFor();
  await receipt.click();
  await page.getByRole('button',{name:/Empfang bestätigt|Receipt confirmed/}).waitFor();
  assert.match(await overview.innerText(),locale==='en'?/Receipt confirmed: 1 \/ 2/:/Empfang bestätigt: 1 \/ 2/);
  const reportButton=page.getByRole('button',{name:/Persönliches Ankunftsprotokoll herunterladen|Download personal arrival report/});
  const [arrivalReport]=await Promise.all([page.waitForEvent('download'),reportButton.click()]);
  const arrivalHtml=fs.readFileSync(await arrivalReport.path(),'utf8');
  assert.match(arrivalHtml,locale==='en'?/Receipt explicitly confirmed in this session/:/Empfang in dieser Sitzung ausdrücklich bestätigt/);
  assert.match(arrivalHtml,locale==='en'?/Box 8 · Checked/:/Kiste 8 · Geprüft/);
  assert.doesNotMatch(arrivalHtml,/PRIVATE|SECOND|Box 12|Kiste 12/);
  await openOffline(b,arrivalReport,async offline=>{
   await offline.getByRole('heading',{name:locale==='en'?'Personal arrival report':'Persönliches Ankunftsprotokoll',exact:true}).waitFor();
   assert.match(await offline.locator('body').innerText(),locale==='en'?/Receipt explicitly confirmed/:/Empfang in dieser Sitzung ausdrücklich bestätigt/);
  },{markers:locale==='en'?['Personal arrival report','Receipt explicitly confirmed in this session','Box 8 · Checked']:['Persönliches Ankunftsprotokoll','Empfang in dieser Sitzung ausdrücklich bestätigt','Kiste 8 · Geprüft'],excluded:/PRIVATE|SECOND|Box 12|Kiste 12/});
  await number.press('Enter');
  await page.getByText(locale==='en'?'Already checked. Counted once.':'Schon geprüft. Nur einmal gezählt.').waitFor();
  await page.getByRole('button',{name:/Undo last check|Letzte Prüfung/}).click();
  await page.getByText(locale==='en'?'Still missing · 8':'Noch offen · 8').waitFor();
  assert.match(await overview.innerText(),locale==='en'?/Checked: 0 \/ 2/:/Geprüft: 0 \/ 2/);
  assert.match(await overview.innerText(),locale==='en'?/Receipt confirmed: 0 \/ 2/:/Empfang bestätigt: 0 \/ 2/);
  console.log('PREMIUM_MOVING_OVERVIEW_PASS '+locale);
  const nextList=page.getByRole('button',{name:locale==='en'?'Go to next pending list':'Zur nächsten offenen Liste',exact:true});
  for(const index of ['0','1']){
   await nextList.click();
   assert.equal(await page.locator('select').inputValue(),index);
   assert(await number.evaluate(el=>document.activeElement===el));
   assert.equal(await number.inputValue(),'');
  }
  assert.match(await overview.innerText(),/0 \/ 2/);
  console.log('PREMIUM_MOVING_PENDING_PASS '+locale);
  assert.equal(await receipt.isDisabled(),true);
  await page.locator('[data-arrival-warnings] li').filter({hasText:/8 → SECOND/}).waitFor();
  const [reopened]=await Promise.all([page.waitForEvent('download'),reportButton.click()]);
  const reopenedHtml=fs.readFileSync(await reopened.path(),'utf8');
  assert.match(reopenedHtml,locale==='en'?/Receipt not yet explicitly confirmed/:/Empfang noch nicht ausdrücklich bestätigt/);
  assert.match(reopenedHtml,locale==='en'?/Box 8 · Still missing/:/Kiste 8 · Noch offen/);
  assert.doesNotMatch(reopenedHtml,/PRIVATE|SECOND|Box 12|Kiste 12/);
  await openOffline(b,reopened,async offline=>{
   assert.match(await offline.locator('body').innerText(),locale==='en'?/Receipt not yet explicitly confirmed/:/Empfang noch nicht ausdrücklich bestätigt/);
  },{markers:locale==='en'?['Personal arrival report','Receipt not yet explicitly confirmed','Box 8 · Still missing']:['Persönliches Ankunftsprotokoll','Empfang noch nicht ausdrücklich bestätigt','Kiste 8 · Noch offen'],excluded:/PRIVATE|SECOND|Box 12|Kiste 12/});
  await page.locator('select').selectOption('0');
  await page.getByText(/Fehlendes Leihzubehör|Missing loan accessories/).click();
  const partFile={name:'parts.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'toolya-missing-parts-v1',names:['PRIVATE CABLE','PRIVATE CABLE','PRIVATE ADAPTER']}))};
  for(let i=0;i<2;i++){
   await page.locator('input[type=file]').setInputFiles(partFile);
   const parts=page.locator('.ty-pass-part-checks');
   await parts.getByRole('checkbox').first().waitFor();
   assert.equal(await parts.getByRole('checkbox').count(),3);
   assert.equal(await parts.getByRole('checkbox').first().isChecked(),false);
   await parts.getByRole('checkbox').nth(0).check();
   await parts.getByRole('checkbox').nth(1).check();
   await parts.getByRole('checkbox').nth(0).uncheck();
   assert.equal(await parts.getByRole('checkbox').nth(1).isChecked(),true);
   await page.getByText(locale==='en'?'Found: 1 · Still missing: 2':'Gefunden: 1 · Noch offen: 2',{exact:true}).waitFor();
  }
  assert.equal(await page.getByText('PRIVATE CABLE',{exact:true}).count(),2);
  const ref='00000000-0000-4000-8000-000000000001';
  await page.locator('input[type=file]').setInputFiles({name:'linked.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'toolya-missing-parts-v2',reference:ref,names:['PRIVATE CABLE','PRIVATE CABLE','PRIVATE ADAPTER']}))});
  const linkedParts=page.locator('.ty-pass-part-checks');
  await linkedParts.getByRole('checkbox').nth(1).check();
  await linkedParts.getByRole('checkbox').nth(0).check();
  await linkedParts.getByRole('checkbox').nth(0).uncheck();
  const [report]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:/Download found-parts report for the loan|Fundmeldung für die Leihe herunterladen/}).click()]);
  assert.deepEqual(JSON.parse(fs.readFileSync(await report.path(),'utf8')),{format:'toolya-found-parts-v1',reference:ref,found:[1]});

  const [delivery]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:save,exact:true}).click()]);
  await page.getByRole('button',{name:/Liste entfernen|Remove list/}).click();
  assert.equal(await page.getByText('PRIVATE CABLE',{exact:true}).count(),0);
  const html=fs.readFileSync(await delivery.path(),'utf8');
  assert.match(html,locale==='en'?/Box 12/:/Kiste 12/);
  assert.doesNotMatch(html,/PRIVATE/);
  await page.evaluate(()=>{window.sheetData.moving.assignments[0].trip='CHANGED'});
  await page.getByRole('button',{name:save,exact:true}).click();
  await page.getByText(locale==='en'?'The move plan has changed. Reopen the helper list.':'Der Umzugsplan hat sich geändert. Öffne die Helferliste erneut.',{exact:true}).waitFor();
  await page.evaluate(()=>logout());
  assert.equal(await page.getByRole('button',{name:save,exact:true}).count(),0);
 }
 for(const locale of ['de','en']){
  await page.evaluate(async locale=>{
   const {mountPass}=await import('/premium.mjs');
   const main=document.querySelector('main');main.replaceChildren();
   const client=window.toolyaAuth.get();
   client.rpc=async()=>({data:{active:true,lifetime:true}});
   const today=new Intl.DateTimeFormat('sv-SE').format(new Date());
   window.testPetSnapshot={pets:[{id:1,name:'Poppy',chip:'PRIVATE-CHIP'},{id:2,name:'PRIVATE-SECOND-PET'}],
     events:[{id:1,petId:1,type:'Kontrolle',date:today,title:'Test encounter',cost:2312,notes:'PRIVATE-NOTE'},
      {id:2,petId:1,type:'Tagebuch',date:today,title:'PRIVATE-UNSELECTED'},
      {id:3,petId:2,type:'Tagebuch',date:today,title:'PRIVATE-OTHER-EVENT'}]};
   window.toolyaPetPremiumSnapshot=user=>user==='local'?window.testPetSnapshot:null;
   mountPass(main,'pet-health',()=>locale,{enabled:true,downloads:['pet-health'],plans:{}});
  },locale);
  const title=locale==='en'?'Visit summary from my diary':'Besuchsübersicht aus meinem Tagebuch';
  const save=locale==='en'?'Download visit summary':'Besuchsübersicht herunterladen';
  await page.click('summary');
  await page.getByRole('button',{name:title,exact:true}).click();
  assert.equal(await page.getByRole('button',{name:save,exact:true}).isDisabled(),true);
  await page.getByRole('checkbox',{name:/Test encounter/}).check();
  const [delivery]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:save,exact:true}).click()]);
  const html=fs.readFileSync(await delivery.path(),'utf8');
  assert.match(html,/Poppy/);assert.match(html,/Test encounter/);
  assert.match(html,locale==='en'?/Check-up/:/Kontrolle/);
  assert.doesNotMatch(html,/PRIVATE|2312/);
  await page.evaluate(()=>logout());
  assert.equal(await page.getByRole('button',{name:save,exact:true}).count(),0);
 }
 for(const lang of ['de','en']){
  await page.evaluate(async lang=>{
   const {mountPass}=await import('/premium.mjs');
   const main=document.querySelector('main');main.replaceChildren();
   const client=window.toolyaAuth.get();client.rpc=async()=>({data:{active:true,lifetime:true}});
   window.bakingFixture=[{name:'Lemon cake',text:'PRIVATE-RECIPE',note:'PRIVATE-NOTE'},{name:'Other cake'}];
   window.toolyaBakingPremiumSnapshot=user=>user==='local'?window.bakingFixture:null;
   mountPass(main,'baking',()=>lang,{enabled:true,downloads:['baking'],plans:{}});
  },lang);
  const title=lang==='en'?'Plan the next baking trial':'Nächsten Backversuch planen';
  const save=lang==='en'?'Download trial card':'Versuchskarte herunterladen';
  await page.click('summary');
  await page.getByRole('button',{name:title,exact:true}).click();
  const fields=page.locator('fieldset input');
  for(const [i,value] of ['20 cm','35','175','22 cm','42','180'].entries())await fields.nth(i).fill(value);
  assert.equal(await page.getByRole('button',{name:save,exact:true}).isDisabled(),true);
  await page.locator('select').last().selectOption('minutes');
  const [delivery]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:save,exact:true}).click()]);
  const html=fs.readFileSync(await delivery.path(),'utf8');
  assert.match(html,/Lemon cake/);assert.match(html,/<dd>20 cm<\/dd>/);assert.match(html,/<dd>42<\/dd>/);assert.match(html,/<dd>175<\/dd>/);
  assert.doesNotMatch(html,/PRIVATE|22 cm|<dd>180<\/dd>/);
  await page.getByRole('combobox',{name:lang==='en'?'Temperature unit for both trials':'Temperatureinheit für beide Versuche',exact:true}).selectOption('°F');
  await page.getByRole('combobox',{name:lang==='en'?'What will you compare? (optional)':'Worauf willst du achten? (optional)',exact:true}).selectOption('color');
  assert.equal(await fields.nth(2).inputValue(),'347');
  await page.getByText(lang==='en'?'Compare pan and fill height':'Form und Teighöhe vergleichen',{exact:true}).click();
  const geometryToggle=page.getByRole('checkbox',{name:lang==='en'?'Include comparison in trial card':'Vergleich in Versuchskarte aufnehmen',exact:true});
  await geometryToggle.check();
  const geometryUnit=page.getByRole('combobox',{name:lang==='en'?'Unit for both pans':'Maßeinheit beider Formen',exact:true});
  await geometryUnit.selectOption('cm');
  const firstPan=page.locator('[data-pan-geometry="1"] input'),secondPan=page.locator('[data-pan-geometry="2"] input');
  await firstPan.nth(0).fill('20');await firstPan.nth(2).fill('4');
  await secondPan.nth(0).fill('24');await secondPan.nth(2).fill('4');
  const factor=lang==='en'?'Geometric quantity factor: × 1.44':'Geometrischer Mengenfaktor: × 1,44';
  await page.getByText(factor,{exact:false}).waitFor();
  await geometryUnit.selectOption('in');
  assert.equal(await firstPan.nth(0).inputValue(),'7.874');
  await geometryUnit.selectOption('cm');
  assert.ok(Math.abs(Number(await firstPan.nth(0).inputValue())-20)<.001);
  await secondPan.nth(2).fill('');
  assert.equal(await page.getByRole('button',{name:save,exact:true}).isDisabled(),true);
  await secondPan.nth(2).fill('4');
  const [converted]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:save,exact:true}).click()]);
  const rendered=fs.readFileSync(await converted.path(),'utf8');
  const recipe=page.getByRole('combobox',{name:lang==='en'?'Saved recipe':'Gespeichertes Rezept',exact:true});
  await recipe.selectOption('1');
  assert.equal(await fields.nth(0).inputValue(),'');
  assert.equal(await page.locator('[data-pan-geometry="1"] input').nth(0).inputValue(),'');
  assert.equal(await page.getByRole('button',{name:save,exact:true}).isDisabled(),true);
  await fields.nth(0).fill('Square pan');
  await recipe.selectOption('0');
  assert.equal(await fields.nth(0).inputValue(),'20 cm');
  assert.equal(await fields.nth(2).inputValue(),'347');
  assert.equal(await page.getByRole('button',{name:save,exact:true}).isDisabled(),false);
  assert.equal(await geometryToggle.isChecked(),true);
  assert.ok(Math.abs(Number(await firstPan.nth(0).inputValue())-20)<.001);
  assert.ok(rendered.includes(factor));
  assert.doesNotMatch(rendered,/PRIVATE/);
  assert.match(rendered,/°F\)<\/dt><dd>347<\/dd>/);
  assert.match(rendered,lang==='en'?/What to observe: Browning/:/Darauf achte ich: Bräunung/);
  await page.evaluate(()=>logout());
  assert.equal(await page.getByRole('button',{name:save,exact:true}).count(),0);
 }
 for(const lang of ['de','en']){
  await page.evaluate(async lang=>{
   const {mountPass}=await import('/premium.mjs');
   const main=document.querySelector('main');main.replaceChildren();
   const client=window.toolyaAuth.get();client.rpc=async()=>({data:{active:true,lifetime:true}});
   window.wgCase={groupId:'secure-test',tasks:[{id:1,task:'Bins',assignee:'Kim'},{id:2,task:'Kitchen',assignee:'Kai'}]};
   window.toolyaHousematesPremiumSnapshot=user=>user==='local'?window.wgCase:null;
   mountPass(main,'housemates',()=>lang,{enabled:true,downloads:['housemates'],plans:{}});
  },lang);
  const title=lang==='en'?'Preview a task swap':'Aufgabentausch ausprobieren';
  const trigger=lang==='en'?'Preview swap':'Tausch ansehen';
  await page.click('summary');
  await page.getByRole('button',{name:title,exact:true}).click();
  await page.locator('select').nth(0).selectOption('1');await page.locator('select').nth(1).selectOption('2');
  await page.getByRole('button',{name:trigger,exact:true}).click();
  await page.getByText('Bins: Kim → Kai',{exact:true}).waitFor();
  await page.getByText('Kitchen: Kai → Kim',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.wgCase.tasks[0].assignee),'Kim');
  await page.getByText(/Zeitaufwand vergleichen|Compare time commitments/).click();
  await page.getByLabel(/Minuten für Aufgabe 1|Minutes for task 1/).fill('60');
  await page.getByLabel(/Minuten für Aufgabe 2|Minutes for task 2/).fill('15');
  await page.getByRole('button',{name:trigger,exact:true}).click();
  await page.getByText('Kim · -45 min',{exact:true}).waitFor();
  await page.getByText('Kai · +45 min',{exact:true}).waitFor();
  const count1=page.getByLabel(/Anzahl im nächsten Monat · Aufgabe 1|Occurrences next month · task 1/);
  const count2=page.getByLabel(/Anzahl im nächsten Monat · Aufgabe 2|Occurrences next month · task 2/);
  await count1.fill('4');
  await page.getByRole('button',{name:trigger,exact:true}).click();
  assert.equal(await page.locator('[data-month-preview]').count(),0);
  await count2.fill('4');
  await page.getByRole('button',{name:trigger,exact:true}).click();
  const monthly=page.locator('[data-month-preview]');
  await monthly.getByText('Kim · -180 min',{exact:true}).waitFor();
  await monthly.getByText('Kai · +180 min',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.wgCase.tasks[0].assignee),'Kim');

  await page.evaluate(()=>{window.wgCase.groupId='another-secure-group'});
  await page.getByRole('button',{name:trigger,exact:true}).click();
  await page.getByText(lang==='en'?'The household or its tasks changed. Reopen the swap preview.':'Die WG oder ihre Aufgaben haben sich geändert. Öffne den Tausch erneut.',{exact:true}).waitFor();
  assert.equal(await page.getByText('Bins: Kim → Kai',{exact:true}).count(),0);
  await page.evaluate(()=>logout());
  assert.equal(await page.getByRole('button',{name:trigger,exact:true}).count(),0);
 }
 for(const lang of ['de','en']){
  await page.evaluate(async lang=>{
   const {mountPass}=await import('/premium.mjs');
   const main=document.querySelector('main');main.replaceChildren();
   const client=window.toolyaAuth.get();client.rpc=async()=>({data:{active:true,lifetime:true}});
   window.wishCase={lists:[{id:'one',name:'Birthday'}]};
   window.toolyaWishesPremiumSnapshot=user=>user==='local'?window.wishCase:null;
   mountPass(main,'wishes',()=>lang,{enabled:true,downloads:['wishes'],plans:{}});
  },lang);
  const title=lang==='en'?'Check a gift budget':'Geschenkbudget prüfen';
  const trigger=lang==='en'?'Check budget':'Budget prüfen';
  await page.click('summary');
  await page.getByRole('button',{name:title,exact:true}).click();
  await page.getByRole('textbox',{name:'Budget (€)',exact:true}).fill('30');
  await page.getByRole('textbox',{name:lang==='en'?'Gift price 1':'Geschenkpreis 1',exact:true}).fill('24,40');
  await page.getByRole('button',{name:trigger,exact:true}).click();
  await page.getByText(lang==='en'?'left in the budget.':'im Budget übrig.',{exact:false}).waitFor();
  const qty=page.getByRole('spinbutton',{name:lang==='en'?'Quantity for gift 1':'Anzahl für Geschenk 1',exact:true});
  const giftDownload=page.getByRole('button',{name:lang==='en'?'Download anonymous gift plan':'Anonymen Geschenkplan herunterladen',exact:true});
  await qty.fill('2');assert.equal(await giftDownload.isDisabled(),true);
  await page.getByRole('button',{name:trigger,exact:true}).click();
  await page.getByText(lang==='en'?'over budget.':'über dem Budget.',{exact:false}).waitFor();
  const [giftFile]=await Promise.all([page.waitForEvent('download'),giftDownload.click()]);
  const giftHtml=fs.readFileSync(await giftFile.path(),'utf8');
  assert.match(giftHtml,/<td>2<\/td>/);assert.doesNotMatch(giftHtml,/Birthday|account_id|https?:|<script/);
  assert.match(giftHtml,lang==='en'?/€48.80/:/48,80/);
  await openOffline(b,giftFile,async offline=>{
   assert.equal(await offline.getByRole('heading',{name:lang==='en'?'Gift plan':'Geschenkplan',exact:true}).count(),1);
   assert.equal(await offline.getByText('Birthday',{exact:true}).count(),0);
  },{markers:lang==='en'?['Gift plan','Qty','48.80','Over budget','No confirmation of purchases or reservations']:['Geschenkplan','Anzahl','48,80','Über dem Budget','Keine Bestätigung von Käufen oder Reservierungen'],excluded:/Birthday|account_id|https?:/});
  await qty.fill('1');assert.equal(await giftDownload.isDisabled(),true);

  await page.getByRole('textbox',{name:lang==='en'?'Gift price 1':'Geschenkpreis 1',exact:true}).fill('31');
  await page.getByRole('button',{name:trigger,exact:true}).click();
  await page.getByText(lang==='en'?'over budget.':'über dem Budget.',{exact:false}).waitFor();
  await page.evaluate(()=>{window.wishCase.lists=[];});
  await page.getByRole('button',{name:trigger,exact:true}).click();
  await page.getByText(lang==='en'?'Your wishlists changed.':'Die Wunschlisten haben sich geändert.',{exact:false}).waitFor();
  assert.equal(await page.getByRole('textbox').count(),0);
  await page.evaluate(()=>logout());
  assert.equal(await page.getByRole('button',{name:title,exact:true}).count(),0);
 }
 for(const lang of ['de','en']){
  await page.evaluate(async lang=>{
   const {mountPass}=await import('/premium.mjs');
   const main=document.querySelector('main');main.replaceChildren();
   const client=window.toolyaAuth.get();client.rpc=async()=>({data:{active:true,lifetime:true}});
   window.meterCase=[{type:'Strom',annualUnits:3650,price:.30,sampleDays:130}];
   window.toolyaMetersPremiumSnapshot=user=>user==='local'?window.meterCase:null;
   mountPass(main,'meters',()=>lang,{enabled:true,downloads:['meters'],plans:{}});
  },lang);
  const title=lang==='en'?'Compare a price change':'Preisänderung durchrechnen';
  const trigger=lang==='en'?'Calculate difference':'Unterschied berechnen';
  await page.click('summary');
  await page.getByRole('button',{name:title,exact:true}).click();
  await page.getByRole('textbox',{name:lang==='en'?'New unit rate':'Neuer Arbeitspreis',exact:true}).fill('0,35');
  await page.getByRole('spinbutton').fill('90');
  await page.getByRole('button',{name:trigger,exact:true}).click();
  await page.getByText(lang==='en'?'Estimated €45.00 more.':/^Geschätzt 45,00\s+€ mehr\.$/).waitFor();
  await page.getByText(lang==='en'?'Add standing charges for the same period':'Grundpreise für denselben Zeitraum ergänzen',{exact:true}).click();
  const old=page.getByRole('textbox',{name:lang==='en'?'Current total standing charge (€)':'Bisheriger Grundpreis für alle Tage (€)',exact:true});
  const next=page.getByRole('textbox',{name:lang==='en'?'New total standing charge (€)':'Neuer Grundpreis für alle Tage (€)',exact:true});
  await old.fill('70');await next.fill('10');
  await page.getByRole('button',{name:trigger,exact:true}).click();
  await page.getByText(lang==='en'?/Estimated €15.00 less./:/Geschätzt 15,00\s+€ weniger./).waitFor();
  await page.getByRole('spinbutton').fill('91');await page.getByRole('spinbutton').press('Tab');
  assert.equal(await old.inputValue(),'');assert.equal(await next.inputValue(),'');
  await page.getByText(/Estimate annual bill|Jahresrechnung abschätzen/).click();
  await page.getByLabel(/Annual standing charge|Grundpreis im Jahr/).fill('10');
  await page.getByLabel(/Already paid|Schon gezahlt/).fill('1100');
  await page.getByRole('button',{name:/Estimate balance|Restbetrag schätzen/}).click();
  await page.getByText(/Still due €5.00|Noch offen 5,00/).waitFor();
  await page.getByText(/Check an invoice against payments|Rechnung mit Belegen abgleichen/,{exact:true}).click();
  await page.getByLabel(/Billing period from|Rechnung von/).fill('2026-01-01');
  await page.getByLabel(/Billing period to|Rechnung bis/).fill('2026-01-31');
  const actual=page.getByLabel(/Billed consumption|Abgerechnete Verbrauchsmenge/);
  await actual.fill('100');
  await page.getByLabel(/Billed unit rate|Abgerechneter Arbeitspreis/).fill('0,30');
  await page.getByLabel(/Standing charge for billing period|Grundpreis im Rechnungszeitraum/).fill('10');
  await page.getByLabel(/Receipt label 1|Belegkürzel 1/).fill('A1');
  await page.getByLabel(/Paid amount .* 1|Gezahlter Betrag .* 1/).fill('20');
  await page.getByRole('button',{name:/Add another receipt|Weiteren Beleg hinzufügen/}).click();
  const proof2=page.getByLabel(/Receipt label 2|Belegkürzel 2/);
  await proof2.fill('a1');
  await page.getByLabel(/Paid amount .* 2|Gezahlter Betrag .* 2/).fill('15');
  const invoice=page.getByRole('button',{name:lang==='en'?'Check invoice':'Rechnung abgleichen',exact:true});
  await invoice.click();
  await page.getByText(/A receipt label occurs more than once|Dieses Belegkürzel kommt mehrfach vor/).waitFor();
  await proof2.fill('A2');await invoice.click();
  await page.getByText(lang==='en'?/Billing period: 31 days.*Still due €5.00/:/Rechnungszeitraum: 31 Tage.*Noch offen 5,00/).waitFor();
  await page.getByLabel(/Billing period to|Rechnung bis/).fill('2026-02-28');
  assert.equal(await actual.inputValue(),'');assert.equal(await proof2.inputValue(),'');

  await page.evaluate(()=>{window.meterCase[0].price=.40});
  await page.getByRole('button',{name:trigger,exact:true}).click();
  await page.getByText(lang==='en'?'The forecast changed.':'Die Prognose hat sich geändert.',{exact:false}).waitFor();
  await page.evaluate(()=>logout());
  assert.equal(await page.getByRole('button',{name:title,exact:true}).count(),0);
 }
 for(const lang of ['de','en']){
  await page.evaluate(async lang=>{
   const {mountPass}=await import('/premium.mjs');
   const main=document.querySelector('main');main.replaceChildren();
   const client=window.toolyaAuth.get();client.rpc=async()=>({data:{active:true,lifetime:true}});
   const today=new Date();
   const local=[today.getFullYear(),today.getMonth()+1,today.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
   window.carCase={cars:[{id:1,name:'Test car'}],events:[{carId:1,date:local,cost:1800},{carId:2,date:local,cost:9999}]};
   window.toolyaCarPremiumSnapshot=user=>user==='local'?window.carCase:null;
   mountPass(main,'car',()=>lang,{enabled:true,downloads:['car'],plans:{}});
  },lang);
  const title=lang==='en'?'Repair or replace?':'Reparieren oder ersetzen?';
  const trigger=lang==='en'?'Compare costs':'Kosten vergleichen';
  await page.click('summary');
  await page.getByRole('button',{name:title,exact:true}).click();
  await page.getByRole('button',{name:lang==='en'?'Use recorded costs as an editable starting point':'Historische Summe zum Bearbeiten übernehmen'}).click();
  const inputs=page.getByRole('textbox');
  assert.equal(await inputs.nth(1).inputValue(),'1800.00');
  for(const [i,v] of [[0,'1200'],[2,'7000'],[3,'4600'],[4,'1200']])await inputs.nth(i).fill(v);
  await page.getByRole('button',{name:trigger,exact:true}).click();
  await page.getByText(lang==='en'?'Difference: €600.00':/Unterschied: 600,00\s+€/,{exact:false}).waitFor();
  await page.getByText(lang==='en'?'Add estimated values after 12 months':'Geschätzte Werte nach 12 Monaten ergänzen',{exact:true}).click();
  await page.getByRole('textbox',{name:lang==='en'?'Value of the kept car after 12 months (€)':'Wert des behaltenen Autos nach 12 Monaten (€)',exact:true}).fill('4000');
  await page.getByRole('textbox',{name:lang==='en'?'Value of the replacement after 12 months (€)':'Wert des Ersatzautos nach 12 Monaten (€)',exact:true}).fill('5600');
  await page.getByRole('button',{name:trigger,exact:true}).click();
  const values=page.getByText(lang==='en'?/Using your estimated resale values/:/Mit deinen geschätzten Restwerten/);
  assert.match(await values.textContent(),lang==='en'?/€3,600.00.*€2,600.00.*€1,000.00/:/3.600,00.*2.600,00.*1.000,00/);
  await page.getByText(/Break down other costs|Weitere Kosten einzeln aufteilen/,{exact:true}).click();
  const useItems=page.getByRole('checkbox',{name:/Use individual items instead of both totals|Einzelposten statt der beiden Gesamtsummen verwenden/});
  await useItems.check();
  const manual=page.getByRole('textbox',{name:/Other costs for your current car|Weitere Kosten für das aktuelle Auto/});
  assert.equal(await manual.isDisabled(),true);
  assert.equal(await page.getByRole('button',{name:/Use recorded costs as an editable starting point|Historische Summe zum Bearbeiten übernehmen/}).isDisabled(),true);
  const own=page.getByRole('group',{name:/Current car · next 12 months|Aktuelles Auto · nächste 12 Monate/}).getByRole('textbox');
  const replacement=page.getByRole('group',{name:/Replacement car · next 12 months|Ersatzauto · nächste 12 Monate/}).getByRole('textbox');
  for(const [i,v] of ['300','225','100','150','225'].entries())await own.nth(i).fill(v);
  for(const [i,v] of ['400','100','0','0','0'].entries())await replacement.nth(i).fill(v);
  await page.getByRole('button',{name:trigger,exact:true}).click();
  await page.getByText(lang==='en'?/Cash out.*€2,200.00.*€2,900.00/:/Geldabfluss.*2.200,00.*2.900,00/).waitFor();
  await useItems.uncheck();assert.equal(await manual.isDisabled(),false);assert.equal(await manual.inputValue(),'1800.00');
  await page.getByText(/When does switching|Ab welcher Strecke/).click();
  const costs=page.locator('details:has(>summary:text-matches("When does switching|Ab welcher Strecke")) input');
  for(const [i,v] of ['200','0,20','300','0.10'].entries())await costs.nth(i).fill(v);
  await page.getByRole('button',{name:/Calculate distance|Strecke berechnen/}).click();
  await page.getByText(/1,000 km per month|1.000 km im Monat/).waitFor();
  await page.getByLabel(/Your planned monthly distance|Deine geplante Strecke im Monat/).fill('1000');
  await page.getByRole('button',{name:/Calculate distance|Strecke berechnen/}).click();
  await page.getByText(lang==='en'?/At your distance: keep .*400.00.*replace .*400.00.*Same cost/:/Bei deiner Strecke: Behalten .*400,00.*Ersetzen .*400,00.*Gleich teuer/).waitFor();

  await page.evaluate(()=>{window.carCase.events[0].cost=1;});
  await page.getByRole('button',{name:trigger,exact:true}).click();
  await page.getByText(lang==='en'?'The vehicle data changed.':'Die Fahrzeugdaten haben sich geändert.',{exact:false}).waitFor();
  await page.evaluate(()=>logout());
  assert.equal(await page.getByRole('button',{name:title,exact:true}).count(),0);
 }
 for(const lang of ['de','en']){
  await page.evaluate(async lang=>{
   const {mountPass}=await import('/premium.mjs');
   const main=document.querySelector('main');main.replaceChildren();
   const client=window.toolyaAuth.get();client.rpc=async()=>({data:{active:true,lifetime:true}});
   window.plantCase=[{id:1,name:'PRIVATE PALM NAME',due:'2026-12-17',location:'PRIVATE ROOM'},{id:2,name:'Fern',due:'2026-12-22'}];
   window.toolyaPlantsPremiumSnapshot=user=>user==='local'?window.plantCase:null;
   mountPass(main,'plants',()=>lang,{enabled:true,downloads:['plants'],plans:{}});
  },lang);
  const title=lang==='en'?'Watering checklist for a sitter':'Gießliste für die Vertretung';
  const trigger=lang==='en'?'Download watering checklist':'Gießliste herunterladen';
  await page.click('summary');
  await page.getByRole('button',{name:title,exact:true}).click();
  await page.locator('input[type=date]').nth(0).fill('2026-12-18');
  await page.locator('input[type=date]').nth(1).fill('2026-12-25');
  const plant=page.getByRole('checkbox',{name:'PRIVATE PALM NAME'});
  const alias=page.getByRole('textbox',{name:lang==='en'?'Name on checklist (optional)':'Name auf der Liste (optional)',exact:true});
  assert.equal(await alias.count(),0);
  await plant.check();
  await alias.fill('Old draft');
  await plant.uncheck();await plant.check();
  assert.equal(await alias.inputValue(),'');
  await alias.fill('Blue pot');
  const [delivery]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:trigger,exact:true}).click()]);
  const html=fs.readFileSync(await delivery.path(),'utf8');
  assert.match(html,/Blue pot/);assert.doesNotMatch(html,/Fern|PRIVATE/);
  await openOffline(b,delivery,async offline=>{
   await offline.getByRole('heading',{name:title,exact:true}).waitFor();
   const group=offline.getByRole('group',{name:/Blue pot/});
   const moist=group.getByRole('radio',{name:/Checked, still moist – not watered|Geprüft, noch feucht – nicht gegossen/});
   const watered=group.getByRole('radio',{name:lang==='en'?'Watered':'Gegossen',exact:true});
   await moist.check();assert.equal(await watered.isChecked(),false);
   await watered.check();assert.equal(await moist.isChecked(),false);
   assert.equal(await group.count(),1);
  },{markers:[title,'Blue pot',lang==='en'?'Not checked yet':'Noch nicht geprüft',lang==='en'?'Checked, still moist – not watered':'Geprüft, noch feucht – nicht gegossen',lang==='en'?'due before cover starts':'vor Vertretungsbeginn fällig'],excluded:/Fern|PRIVATE|Tall pot/,interactivePrint:true});
  assert.match(html,lang==='en'?/due before cover starts/:/vor Vertretungsbeginn fällig/);
  await page.getByRole('combobox',{name:/(Status at handover|Stand bei Übergabe) · PRIVATE PALM NAME/}).selectOption('moist');
  const [checked]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:trigger,exact:true}).click()]);
  await openOffline(b,checked,async offline=>{
   await offline.getByText(/Geprüft, noch feucht|Checked, still moist/).waitFor();
   assert.equal(await offline.getByRole('radio').count(),0);
   assert.doesNotMatch(await offline.locator('body').innerText(),/PRIVATE|Already watered|Bereits gegossen/);
  },{markers:[title,'Blue pot',lang==='en'?'Checked before handover':'Bei Übergabe schon geprüft',lang==='en'?'Checked, still moist. Check again before watering.':'Geprüft, noch feucht. Vor dem nächsten Gießen erneut prüfen.'],excluded:/PRIVATE|Already watered|Bereits gegossen|Fern|Tall pot/});
  await page.getByRole('checkbox',{name:'Fern',exact:true}).check();
  await alias.nth(1).fill('Tall pot');
  await page.getByRole('combobox',{name:/(Assigned to|Zuständig für) · PRIVATE PALM NAME/}).selectOption('A');
  await page.getByRole('combobox',{name:/(Assigned to|Zuständig für) · Fern/}).selectOption('B');
  const recipient=page.getByRole('combobox',{name:/Download checklist for|Liste herunterladen für/});
  await recipient.selectOption('A');
  const [fileA]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:trigger,exact:true}).click()]);
  assert.match(fileA.suggestedFilename(),/-A[.]html$/);
  const htmlA=fs.readFileSync(await fileA.path(),'utf8');
  assert.match(htmlA,/Blue pot/);assert.doesNotMatch(htmlA,/Tall pot|PRIVATE|Fern|type="radio"/);
  await recipient.selectOption('B');
  const [fileB]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:trigger,exact:true}).click()]);
  assert.match(fileB.suggestedFilename(),/-B[.]html$/);
  const htmlB=fs.readFileSync(await fileB.path(),'utf8');
  assert.match(htmlB,/Tall pot/);assert.doesNotMatch(htmlB,/Blue pot|PRIVATE|Fern/);
  await openOffline(b,fileB,async offline=>{
   const grp=offline.getByRole('group',{name:/Tall pot/});
   await grp.getByRole('radio',{name:/Checked, still moist|Geprüft, noch feucht/}).check();
   assert.equal(await grp.getByRole('radio',{name:lang==='en'?'Watered':'Gegossen',exact:true}).isChecked(),false);
  },{markers:[title,'Tall pot',lang==='en'?'For helper B':'Nur für Hilfe B',lang==='en'?'Not checked yet':'Noch nicht geprüft'],excluded:/Blue pot|PRIVATE|Fern/});
  await page.evaluate(()=>{window.plantCase[0].due='2026-12-23';});
  await page.getByRole('button',{name:trigger,exact:true}).click();
  await page.getByText(lang==='en'?'The watering plan changed.':'Der Gießplan hat sich geändert.',{exact:false}).waitFor();
  await page.evaluate(()=>logout());
  assert.equal(await page.getByRole('button',{name:title,exact:true}).count(),0);
 }
 for(const lang of ['de','en']){
  await page.evaluate(async lang=>{
   const {mountPass}=await import('/premium.mjs');
   const main=document.querySelector('main');main.replaceChildren();
   const client=window.toolyaAuth.get();client.rpc=async()=>({data:{active:true,lifetime:true}});
   window.loanCase=[{id:1,title:'Projector',person:'PRIVATE CONTACT'},{id:2,title:'Drill'}];
   window.toolyaLoansPremiumSnapshot=user=>user==='local'?window.loanCase:null;
   mountPass(main,'loans',()=>lang,{enabled:true,downloads:['loans'],plans:{}});
  },lang);
  const title=lang==='en'?'Check a partial return':'Teilrückgabe prüfen';
  const trigger=lang==='en'?'Download return checklist':'Rückgabeliste herunterladen';
  await page.click('summary');
  await page.getByRole('button',{name:title,exact:true}).click();
  await page.getByRole('textbox').first().fill('Power supply');
  await page.getByRole('combobox').nth(1).selectOption('missing');
  await page.getByRole('button',{name:lang==='en'?'Add a part':'Teil hinzufügen',exact:true}).click();
  await page.getByRole('textbox').nth(1).fill('Remote');
  await page.getByText(/Fehlteile beim Umzug prüfen|Check missing parts during a move/).click();
  const [transfer]=await Promise.all([page.waitForEvent('download'),
    page.getByRole('button',{name:/Fehlteile für den Umzug speichern|Save missing parts for the move/}).click()]);
  const shared=JSON.parse(fs.readFileSync(await transfer.path(),'utf8'));
  assert.equal(shared.format,'toolya-missing-parts-v2');assert.deepEqual(shared.names,['Power supply']);
  assert.match(shared.reference,/^[0-9a-f-]{36}$/);
  assert.doesNotMatch(JSON.stringify(shared),/Projector|Remote|PRIVATE CONTACT/);
  const [delivery]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:trigger,exact:true}).click()]);
  const html=fs.readFileSync(await delivery.path(),'utf8');
  assert.match(html,lang==='en'?/Power supply · Still missing/:/Power supply · Fehlt noch/);
  assert.match(html,lang==='en'?/Remote · Not checked/:/Remote · Nicht geprüft/);
  assert.doesNotMatch(html,/PRIVATE CONTACT/);
  await openOffline(b,delivery,async offline=>{
   await offline.getByRole('heading',{name:lang==='en'?'Return checklist':'Rückgabe-Checkliste',exact:true}).waitFor();
   assert.equal(await offline.getByRole('listitem').count(),2);
   await offline.getByText('Power supply',{exact:false}).waitFor();
  },{markers:lang==='en'?['Return checklist','Power supply · Still missing','Remote · Not checked']:['Rückgabe-Checkliste','Power supply · Fehlt noch','Remote · Nicht geprüft'],excluded:/PRIVATE CONTACT/});
  const draftButton=page.getByRole('button',{name:lang==='en'?'Save private draft':'Privaten Entwurf speichern',exact:true});
  const [draft]=await Promise.all([page.waitForEvent('download'),draftButton.click()]);
  const contents=fs.readFileSync(await draft.path());
  assert.doesNotMatch(contents.toString(),/PRIVATE CONTACT/);
  const input=page.getByLabel(/Open draft for this loan|Entwurf für diese Leihe öffnen/);
  const draftFile={name:'return.json',mimeType:'application/json',buffer:contents};
  await input.setInputFiles(draftFile);
  await page.getByText(lang==='en'?'Clear your current entries first or reopen the check.':'Entferne zuerst deine aktuellen Einträge oder öffne die Prüfung erneut.',{exact:true}).waitFor();
  await page.getByRole('combobox').first().selectOption('1');
  await input.setInputFiles(draftFile);
  await page.getByText(lang==='en'?'This is not a valid draft for this loan.':'Das ist kein gültiger Entwurf für diese Leihe.',{exact:true}).waitFor();
  await page.getByRole('combobox').first().selectOption('0');
  await input.setInputFiles(draftFile);
  await page.getByText(lang==='en'?'Still missing: 1':'Fehlt noch: 1',{exact:false}).waitFor();
  assert.equal(await page.getByRole('textbox').nth(1).inputValue(),'Remote');
  const reportInput=page.getByLabel(/Open found-parts report from moving|Fundmeldung aus der Umzugshilfe öffnen/);
  const reportFile={name:'found.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'toolya-found-parts-v1',reference:shared.reference,found:[0]}))};
  await reportInput.setInputFiles(reportFile);
  await page.getByText(/Reported found: 1|Gefunden gemeldet: 1/).waitFor();
  assert.equal(await page.getByRole('combobox').nth(1).inputValue(),'missing');
  const confirm=page.getByRole('button',{name:/Confirm selected parts actually returned|Ausgewählte Teile als tatsächlich zurückgegeben bestätigen/});
  assert.equal(await confirm.isDisabled(),true);
  await page.getByRole('checkbox',{name:/Power supply/}).check();
  await confirm.click();
  assert.equal(await page.getByRole('combobox').nth(1).inputValue(),'returned');
  await page.getByRole('button',{name:/Undo last return confirmation|Letzte Rückgabebestätigung zurücknehmen/}).click();
  assert.equal(await page.getByRole('combobox').nth(1).inputValue(),'missing');
  await reportInput.setInputFiles(reportFile);
  await page.getByText(/Found-parts report does not match the current reference|Fundmeldung passt nicht zum aktuellen Verweis/).waitFor();

  await page.evaluate(()=>{window.loanCase=[];});
  await page.getByRole('button',{name:trigger,exact:true}).click();
  await page.getByText(lang==='en'?'The loan list changed.':'Die Leihliste hat sich geändert.',{exact:false}).waitFor();
  await page.evaluate(()=>logout());
  assert.equal(await page.getByRole('button',{name:title,exact:true}).count(),0);
 }
 for(const lang of ['de','en']){
  await page.evaluate(async lang=>{
   const {mountPass}=await import('/premium.mjs');
   const main=document.querySelector('main');main.replaceChildren();
   const client=window.toolyaAuth.get();client.rpc=async()=>({data:{active:true,lifetime:true}});
   window.parkCase=[{id:1,desc:'PRIVATE GARAGE',sector:'-2 / C17',photo:'SECRET',gps:{lat:1}}];
   window.toolyaParkingPremiumSnapshot=user=>user==='local'?window.parkCase:null;
   mountPass(main,'parking',()=>lang,{enabled:true,downloads:['parking'],plans:{}});
  },lang);
  const title=lang==='en'?'Save a return route without GPS':'Rückweg ohne GPS festhalten';
  const trigger=lang==='en'?'Download return card':'Rückwegkarte herunterladen';
  await page.click('summary');
  await page.getByRole('button',{name:title,exact:true}).click();
  await page.getByRole('textbox').nth(0).fill('Entrance A');
  await page.getByRole('textbox').nth(1).fill('Lift 3\nBlue door\nPillar 2');
  await page.getByRole('checkbox').check();
  await page.getByText('Entrance A → Pillar 2 → Blue door → Lift 3 → -2 / C17').waitFor();
  await page.getByText(/Your own landmark photos|Eigene Wegmarkenfotos/).click();
  const step=page.getByRole('combobox',{name:/Photo belongs to|Foto gehört zu/});
  await step.selectOption('1');
  const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=640;c.height=480;const x=c.getContext('2d');
   // Synthetic landmark image with visible contrasting geometry, not a real user's photo.
   x.fillStyle='#e3e7ec';x.fillRect(0,0,640,480);x.fillStyle='#6b7280';x.fillRect(0,350,640,130);
   x.fillStyle='#267b93';x.fillRect(220,35,200,395);x.fillStyle='#fff';x.fillRect(245,105,150,95);
   x.fillStyle='#17233a';x.font='bold 34px sans-serif';x.fillText('PILLAR 2',251,162);
   return c.toDataURL('image/png').split(',')[1];});
  const photo=page.getByLabel(/Choose your own photo|Eigenes Foto auswählen/);
  const photoFile={name:'private-name.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')};
  await photo.setInputFiles(photoFile);
  const include=page.getByRole('button',{name:/Include this reviewed photo|Dieses geprüfte Foto übernehmen/});
  await page.getByText(/This photo is included only after your confirmation|Nur nach deiner Bestätigung/).waitFor();
  const [before]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:trigger,exact:true}).click()]);
  assert.doesNotMatch(fs.readFileSync(await before.path(),'utf8'),/<img /);
  await include.click();
  await page.getByText(/Photo selected for this step|Foto für diesen Schritt ausgewählt/).waitFor();

  const [delivery]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:trigger,exact:true}).click()]);
  const html=fs.readFileSync(await delivery.path(),'utf8');
  assert.match(html,/Entrance A[\s\S]*Lift 3[\s\S]*-2 \/ C17/);
  assert.doesNotMatch(html,/PRIVATE GARAGE|SECRET/);
  assert.match(html,/Pillar 2<img /);assert.doesNotMatch(html,/private-name/);
  await openOffline(b,delivery,async offline=>{
   await offline.getByRole('heading',{name:lang==='en'?'Route back to your parking spot':'Rückweg zum Parkplatz',exact:true}).waitFor();
   const steps=offline.getByRole('listitem');
   assert.equal(await steps.count(),5);
   assert.match(await steps.nth(0).textContent(),/Entrance A/);
   assert.match(await steps.nth(1).textContent(),/Pillar 2/);
   assert.match(await steps.nth(2).textContent(),/Blue door/);
   assert.match(await steps.nth(3).textContent(),/Lift 3/);
   assert.match(await steps.nth(4).textContent(),/-2 \/ C17/);
   const image=steps.nth(1).locator('img');
   await image.waitFor();
   assert.equal(await image.evaluate(el=>el.complete&&el.naturalWidth===640&&el.naturalHeight===480),true);

  },{markers:[lang==='en'?'Route back to your parking spot':'Rückweg zum Parkplatz','Entrance A','Pillar 2','Blue door','Lift 3','-2 / C17'],excluded:/PRIVATE GARAGE|SECRET|private-name/,ordered:true,imageCount:1,exactPages:1});
  await page.getByRole('checkbox').uncheck();
  await page.getByText(/Route changed. Select photos again|Weg geändert. Wähle die Fotos/).waitFor();
  const [changed]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:trigger,exact:true}).click()]);
  assert.doesNotMatch(fs.readFileSync(await changed.path(),'utf8'),/<img /);
  await page.evaluate(()=>{window.parkCase=[];});
  await page.getByRole('button',{name:trigger,exact:true}).click();
  await page.getByText(lang==='en'?'The parking list changed.':'Die Parkplatzliste hat sich geändert.',{exact:false}).waitFor();
  await page.evaluate(()=>logout());
  assert.equal(await page.getByRole('button',{name:title,exact:true}).count(),0);
 }
 for(const lang of ['de','en'])for(const state of ['none','pending','empty']){
  await page.evaluate(async ([lang,state])=>{
   const {mountPass}=await import('/premium.mjs');
   const main=document.querySelector('main');main.replaceChildren();
   const client=window.toolyaAuth.get();
   window.renewalChecks=0;
   client.rpc=async()=>({data:{active:true,lifetime:false,until:'2027-01-15T00:00:00Z'}});
   client.functions.invoke=async(name,{body})=>{
    if(name!=='premium-claim'||body.action!=='status')throw Error('unexpected fixture operation');
    window.renewalChecks++;
    return {data:{state:state==='empty'?'none':state,
     products:state==='empty'?[]:[{url:'https://ko-fi.com/s/example',price:5,months:1}]}};
   };
   mountPass(main,'car',()=>lang,{enabled:true,downloads:[],plans:{}});
  },[lang,state]);
  const renewal=page.getByRole('button',{name:lang==='en'?'Extend access':'Laufzeit verlängern',exact:true});
  await page.click('summary');await renewal.waitFor();
  assert.equal(await page.evaluate(()=>window.renewalChecks),0);
  assert.equal(await page.getByRole('link').count(),0);
  await renewal.click();
  if(state==='none')await page.getByRole('link',{name:lang==='en'?'1 month · 5 €':'1 Monat · 5 €',exact:true}).waitFor();
  if(state==='pending')await page.getByText(lang==='en'?'Purchase found. Request your code.':'Kauf gefunden. Fordere deinen Code an.',{exact:true}).waitFor();
  if(state==='empty')await page.getByText(lang==='en'?'Renewal is not available right now.':'Aktuell ist keine Verlängerung verfügbar.',{exact:true}).waitFor();
  assert.equal(await page.getByRole('link').count(),state==='none'?2:0);
  if(state==='none')assert.equal(await page.getByRole('link',{name:lang==='en'?'Terms and right of withdrawal':'Kaufbedingungen und Widerruf',exact:true}).getAttribute('href'),lang==='en'?'/en/premium-terms.html':'/premium-terms.html');
  assert.equal(await page.evaluate(()=>window.renewalChecks),1);
  await page.evaluate(()=>logout());
 }
 assert.deepEqual(errors,[]);console.log('PASS premium panel, disabled state, 12 tools × 2 languages, expiry, claim, download, sign-out, initial identity race, late download and keyboard focus');
 } finally {await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
