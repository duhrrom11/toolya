'use strict';
// Real owner route with synthetic account and download responses. No external traffic.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const origin = 'http://127.0.0.1:8080';
const root = path.resolve(__dirname, '../..');
const read = name => fs.readFileSync(path.join(root, name));
const pilot = read('shared/toolya/premium.mjs').toString('utf8');
const off = 'export const pilot = Object.freeze({enabled:false, downloads:[], plans:{}});';
assert.equal(pilot.includes(off), true, 'Production candidate remains disabled');
const type = {'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
const receipt = 'UEsDBBQAAAAAAAAAIQDuQOUFBwAAAAcAAAAIAAAAdGVzdC50eHRmaXh0dXJlUEsBAhQDFAAAAAAAAAAhAO5A5QUHAAAABwAAAAgAAAAAAAAAAAAAAIABAAAAAHRlc3QudHh0UEsFBgAAAAABAAEANgAAAC0AAAAAAA=='; // ZIP containing only test.txt, no vault records.
const receiptBytes=Buffer.from(receipt,'base64');
const pin={size:receiptBytes.length,sha256:require('node:crypto').createHash('sha256').update(receiptBytes).digest('hex')};
const fixture=pilot.replace(off,'export const pilot = Object.freeze('+JSON.stringify({enabled:true,downloads:['estate'],plans:{estate:'9'.repeat(64)},zipIntegrity:{estate:pin}})+');');
const mock = `const user={id:'isolated-estate-owner',email:'synthetic@example.invalid',email_confirmed_at:'confirmed'};
const auth={getUser:async()=>({data:{user}}),getSession:async()=>({data:{session:null}}),onAuthStateChange:fn=>{window.testSignout=()=>fn('SIGNED_OUT',null);return {data:{subscription:{unsubscribe(){}}}}}};
window.testCalls=[];window.testPass='active';
const client={auth,rpc:async(name)=>{window.testCalls.push(name);return {data:{active:window.testPass==='active',lifetime:window.testPass==='active'}}},functions:{invoke:async(name,{body})=>{window.testCalls.push({name,body});return name==='premium-download'?{data:new Blob([Uint8Array.from(atob(${JSON.stringify(receipt)}),c=>c.charCodeAt(0))])}:{data:{state:'none',products:[]}}}}};
window.toolyaAuth={get:()=>client,forClient:()=>auth};`;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox']});
 try{
 for(const enabled of [false,true]){
  const context=await browser.newContext({acceptDownloads:true,viewport:{width:390,height:840},serviceWorkers:'block'});
  const relevant=[];
  await context.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
  await context.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin!==origin||r.request().method()!=='GET')return r.abort();
   const name=u.pathname;
   if(name==='/shared/toolya/premium.mjs'){
    relevant.push(name);return r.fulfill({contentType:'text/javascript',body:enabled?fixture:pilot});
   }
   if(name==='/shared/toolya/supabase-client.js')return r.fulfill({contentType:'text/javascript',body:mock});
   const file=path.resolve(root,'.'+name);
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return r.fulfill({status:404});
   return r.fulfill({contentType:type[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});
  });
  const page=await context.newPage();page.setDefaultTimeout(5000);
  await page.goto(origin+'/tools/estate/index.html');
  await page.locator('#toolya-display-settings').waitFor({state:'attached'});
  assert.equal(await page.locator('#login-form').count(),1);
  assert.match(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content'),/frame-src 'none'/);
  await page.locator('[aria-controls="toolya-display-settings"]').click();
  const settings=page.locator('#toolya-display-settings');
  if(!enabled){
   assert.equal(await settings.locator('[data-pass]').count(),0);
   assert.deepEqual(await page.evaluate(()=>window.testCalls),[]);
  }else{
   const pass=settings.locator('[data-pass]');
   await pass.locator(':scope > summary').click();
   await pass.getByText('Dauerzugang',{exact:true}).waitFor();
   assert.equal(await pass.locator('iframe').count(),0);
   assert.equal(await pass.locator('button').count(),1);
   const [file]=await Promise.all([page.waitForEvent('download'),pass.getByRole('button',{name:'Familienmappe · ZIP',exact:true}).click()]);
   assert.equal(file.suggestedFilename(),'Toolya-estate.zip');
   assert.equal(fs.readFileSync(await file.path()).toString('base64'),receipt);
   assert.deepEqual(await page.evaluate(()=>window.testCalls),['toolya_my_pass',{name:'premium-download',body:{tool:'estate'}}]);
   await page.evaluate(()=>{window.testPass='expired';window.testSignout()});
   await pass.locator(':scope > summary').click();
   await pass.getByText('Basic',{exact:true}).waitFor();
   assert.equal(await pass.getByRole('button',{name:'Familienmappe · ZIP',exact:true}).count(),0);
  }
  for(const name of ['handover.html','heirs.html','print-key.html']){
   const count=relevant.length;
   await page.goto(origin+'/tools/estate/'+name);
   await page.waitForLoadState('networkidle');
   assert.equal(relevant.length,count,name+' must not load Premium');
   assert.equal(await page.locator('[data-pass]').count(),0);
  }
  await context.close();
 }
 console.log('PASS owner only, disabled by default, verified account ZIP only, expiry, beneficiary/print/handover isolation');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
