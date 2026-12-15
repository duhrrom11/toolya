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
  window.start=(lang,tool,enabled,state="none")=>{
   const main=document.querySelector('main');main.replaceChildren();
   let paid=false;
   const client={auth:{getUser:async()=>({data:{user:{id:'local',email_confirmed_at:'confirmed'}}}),
    onAuthStateChange:fn=>{window.logout=()=>fn('SIGNED_OUT',null);return {data:{subscription:{unsubscribe(){}}}}}},
    rpc:async()=>({data:{active:paid,lifetime:paid}}),
    functions:{invoke:async(name,options)=>{
     if(name==='premium-claim' && options.body.action==='status'){
      return state==='error'?{error:true}:{data:{state,products:[
       {url:'https://ko-fi.com/s/example',price:5,months:1},
       {url:'https://example.invalid/s/fake',price:1,months:1}
      ]}};
     }
     if(name==='premium-claim'){paid=options.body.action==='confirm' && options.body.code==='123456abcdef';return {data:{claimed:paid}}}
     return {data:new Blob(['isolated'])};
    }}};
   window.toolyaAuth={get:()=>client};
   mountPass(main,tool,()=>lang,{enabled,downloads:[tool],products:[]});
  };
 });
 await page.evaluate(()=>start('de','estate',false));
 assert.equal(await page.locator('details').count(),0);
 for(const state of ['pending','sent','review','error','none']){
  await page.evaluate(state=>start('en','budget',true,state),state);
  await page.click('summary');await page.locator('input').waitFor();
  assert.equal(await page.locator('a').count(),state==='none'?1:0);
  if(state==='none')assert.equal(await page.locator('a').textContent(),'1 month · 5 €');
  await page.evaluate(()=>logout());
 }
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
 assert.deepEqual(errors,[]);console.log('PASS premium panel, disabled state, 12 tools × 2 languages, claim, download, sign-out');
 } finally {await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
