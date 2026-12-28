'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const origin='http://127.0.0.1:8080';
const {off,withPilot}=require('./premium-release.cjs');
// The rollback state: switched off, no page may show the panel.
const switchedOff=withPilot(fs.readFileSync(path.join(root,'shared/toolya/premium.mjs'),'utf8'),off);
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const tools=['estate','budget','moving','pet-health','baking','housemates','wishes','meters','car','plants','loans','parking'];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox']});
 try{
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:320,height:680}});
 const page=await context.newPage();
 await context.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 const loads=[];
 const external=[];
 await context.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.origin!==origin||route.request().method()!=='GET'){external.push(u.origin);return route.abort();}
  if(u.pathname==='/shared/toolya/premium.mjs'){loads.push(page.url());return route.fulfill({contentType:'text/javascript',body:switchedOff});}
  const file=path.resolve(root,'.'+u.pathname);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404});
  return route.fulfill({contentType:types[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});
 });
 for(const tool of tools){
  const route=origin+(tool==='wishes'?'/dashboard/index.html':'/tools/'+tool+'/index.html');
  console.log('Checking '+tool);
  const imported=page.waitForResponse(r=>new URL(r.url()).pathname==='/shared/toolya/premium.mjs',{timeout:7500});
  await Promise.all([page.goto(route,{waitUntil:'domcontentloaded'}),imported]);
  assert.equal(await page.locator(tool==='wishes'?'#toolya-wishes-premium[hidden]':'html[data-toolya-pass]').count(),1,tool);
  assert.equal(await page.locator('[data-pass]').count(),0,tool+' stays hidden when switched off');
 }
 const before=loads.length;
 for(const route of ['/tools/wishes/index.html','/tools/wishes/public.html','/tools/wishes/collection.html','/tools/estate/heirs.html','/tools/estate/handover.html','/tools/estate/print-key.html']){
  const r=await page.goto(origin+route,{waitUntil:'networkidle'});
  assert.equal(r.status(),200,route);
  assert.equal(await page.locator('html[data-toolya-pass]').count(),0,route);
  assert.equal(await page.locator('[data-pass]').count(),0,route);
 }
 assert.equal(loads.length,before,'public routes must not import Premium');
 console.log('PASS 12 actual account pages enroll disabled module, public/estate emergency routes are excluded; external requests intercepted:',new Set(external).size);
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
