const assert = require('node:assert/strict');
const fs = require('node:fs');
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
   if(name==='/')return route.fulfill({contentType:'text/html',body:'<main></main>'});
   if(!['/premium.mjs','/cloud-auth-gate.mjs'].includes(name))return route.abort();
   return route.fulfill({contentType:'text/javascript',body:fs.readFileSync('shared/toolya'+name)});
 });
 await page.goto('https://isolated.invalid/');
 await page.evaluate(async()=>{
  const {mountPass}=await import('/premium.mjs');
  window.start=(lang,tool,enabled)=>{
   const main=document.querySelector('main');main.replaceChildren();
   let paid=false;
   const client={auth:{getUser:async()=>({data:{user:{id:'local',email_confirmed_at:'confirmed'}}}),
    onAuthStateChange:fn=>{window.logout=()=>fn('SIGNED_OUT',null);return {data:{subscription:{unsubscribe(){}}}}}},
    rpc:async()=>({data:{active:paid,lifetime:paid}}),
    functions:{invoke:async(name,options)=>{
     if(name==='premium-claim'){paid=options.body.action==='confirm' && options.body.code==='123456abcdef';return {data:{claimed:paid}}}
     return {data:new Blob(['isolated'])};
    }}};
   window.toolyaAuth={get:()=>client};
   mountPass(main,tool,()=>lang,{enabled,downloads:[tool],products:[]});
  };
 });
 await page.evaluate(()=>start('de','estate',false));
 assert.equal(await page.locator('details').count(),0);
 for(const tool of ['estate','budget','moving','pet-health','baking','housemates','wishes','meters','car','plants','loans','parking']){
  for(const lang of ['en','de']){
   await page.evaluate(([l,t])=>start(l,t,true),[lang,tool]);
   await page.click('summary');await page.locator('button').first().click();
   await page.getByText(lang==='en'?'If the purchase matches':'Bei passendem Kauf',{exact:false}).waitFor();
   await page.fill('input','123456abcdef');await page.locator('button').last().click();
   await page.getByText(lang==='en'?'Lifetime access':'Dauerzugang').waitFor();
   const d=page.waitForEvent('download');await page.click('button');assert.equal((await d).suggestedFilename(),'Toolya-'+tool+'.zip');
   await page.evaluate(()=>logout());await page.waitForFunction(()=>!document.querySelector('button'));
  }
 }
 assert.deepEqual(errors,[]);console.log('PASS premium panel, disabled state, 12 tools × 2 languages, claim, download, sign-out');
 } finally {await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
