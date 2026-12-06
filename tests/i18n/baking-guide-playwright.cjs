/* Browser smoke test for both public baking guides. --live explicitly checks production without writes. */
const assert=require('node:assert/strict');
const {createServer}=require('node:http');
const {readFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {resolve,extname}=require('node:path');
const {chromium}=require('playwright');
const root=resolve(__dirname,'../..');
const live=process.argv.includes('--live');
const production='https://toolya.app';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'};
const server=createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 const file=resolve(root,'.'+(url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname));
 if(!file.startsWith(root+'/')){res.writeHead(403).end();return}
 try{res.setHeader('content-type',types[extname(file)]||'application/octet-stream');res.end(readFileSync(file))}
 catch{res.writeHead(404).end()}
});
(async()=>{
 if(!live)await new Promise(done=>server.listen(0,'127.0.0.1',done));
 const origin=live?production:'http://127.0.0.1:'+server.address().port;
 if(live){
  // Pages builds and health jobs may start in parallel after a merge.
  const deadline=Date.now()+180000;
  for(const [urlPath,localPath] of [
   ['/backform-rechner/','backform-rechner/index.html'],
   ['/en/cake-pan-calculator/','en/cake-pan-calculator/index.html'],
   ...['recipe-resize.mjs','pan-calculator.mjs','pan-calculator.css'].map(name=>['/shared/toolya/i18n/'+name,'shared/toolya/i18n/'+name])
  ]){
   const expectedHash=hash(readFileSync(resolve(root,localPath)));
   for(;;){
    try{
     const response=await fetch(origin+urlPath,{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(25000)});
     assert.equal(response.status,200,urlPath+' live HTTP status');
     const actual=hash(Buffer.from(await response.arrayBuffer()));
     assert.equal(actual,expectedHash,urlPath+' published bytes differ from checkout');
     console.log('RECIPE_LIVE_BYTES',JSON.stringify({path:urlPath,status:response.status,sha256:actual}));
     break;
    }catch(error){
     if(Date.now()>=deadline)throw error;
     console.log('RECIPE_LIVE_RETRY',urlPath,error.message);
     await new Promise(done=>setTimeout(done,12000));
    }
   }
  }
 }
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const context=await browser.newContext({serviceWorkers:'block'});
  // Only the disposable local test may inject consent. Live checks stay read-only.
  if(!live)await context.addInitScript(()=>{
    const now=Date.now(), make=p=>({decision:'granted',noticeVersion:p+'-2026-12-06-v5',language:'de',decidedAt:new Date(now).toISOString(),expiresAt:new Date(now+180*86400000).toISOString()});
    localStorage.setItem('toolya.analytics.consent.v5',JSON.stringify({schemaVersion:5,statistics:make('statistics'),clarity:make('clarity')}));
  });
  const page=await context.newPage();
  const vendorRequests=[];
  let writes=0;
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/*',route=>{
   const request=route.request();
   if(new URL(request.url()).origin!==origin){
    if(/googletagmanager\.com|google-analytics\.com|analytics\.google\.com|metricool\.com|clarity\.ms/.test(request.url()))vendorRequests.push(request.url());
    return route.abort();
   }
   if(!['GET','HEAD'].includes(request.method())){writes++;return route.abort();}
   return route.continue();
  });
  assert.equal((await page.goto(origin+'/en/cake-pan-calculator/')).status(),200);
  await page.locator('#ty-en-pan-calculator button[type=submit]').click();
  const result=await page.locator('#ty-en-pan-calculator output').innerText();
  assert.match(result,/0[.,]64/,'10-inch recipe converted to 8-inch pan');
  assert.match(await page.locator('#studio-guide').innerText(),/Recipe photo and OCR/);
  assert.match(await page.locator('#faq').innerText(),/Bundt pan/);
  for(const [path,form,source,target,expected] of [
   ['/en/cake-pan-calculator/','#ty-en-pan-calculator','10','8','128 g flour'],
   ['/backform-rechner/','#pan-calculator','26','28','231,95266 g flour']
  ]){
   await page.setViewportSize({width:390,height:844});
   assert.equal((await page.goto(origin+path)).status(),200);
   assert.equal(page.url(),origin+path);
   const batch=page.locator(form+' [data-recipe-batch]');
   await batch.fill('200 g flour\n150 ml milk');
   await page.locator(form+' button[type=submit]').click();
   assert.ok((await page.locator('[data-recipe-result]').innerText()).includes(expected),path+' batch calculation');
   await batch.fill('1/2 cup flour');
   assert.equal(await page.locator('[data-recipe-result]').innerText(),'');
   await page.locator(form+' button[type=submit]').click();
   assert.match(await page.locator('[data-recipe-error]').innerText(),/1/);
   assert.equal(await batch.getAttribute('aria-invalid'),'true');
   await batch.fill('200 g flour');
   assert.equal(await batch.getAttribute('aria-invalid'),null);
   await page.locator(form+' button[type=submit]').click();
   assert.equal(await page.locator('[data-recipe-error]').innerText(),'');
   const fieldName=path.startsWith('/en/')?'sourceLength':'sourceSize';
   await page.locator(form+' [name="'+fieldName+'"]').fill('20');
   assert.equal(await page.locator('[data-recipe-result]').innerText(),'');
   assert.ok(await batch.evaluate(el=>el.getBoundingClientRect().right<=window.innerWidth),path+' mobile batch field');
   if(!live){
    assert.equal(await page.locator('#toolya-consent-panel').count(),0,path+' offline guide must not acquire consent UI');
    assert.equal(await page.evaluate(()=>typeof window.gtag),'undefined',path+' no GA4 runtime');
    assert.equal(await page.evaluate(()=>typeof window.clarity),'undefined',path+' no Clarity runtime');
    assert.equal(await page.locator('#toolya-metricool-tracker').count(),0,path+' no Metricool runtime');
    assert.deepEqual(vendorRequests,[],path+' no analytics vendor requests even with stored opt-in');
   }
   if(live)console.log('RECIPE_LIVE_BROWSER',JSON.stringify({path,viewport:390,calculation:true,invalidInput:true,staleResultCleared:true}));
  }
  assert.equal(errors.length,0,'page script must not throw');
  assert.equal(writes,0,'unexpected same-origin write');
  if(live)console.log('RECIPE_LIVE_SUMMARY',JSON.stringify({passed:2,files:5,serverWrites:writes,thirdPartyRequestsBlocked:true}));
  console.log('English baking guide browser checks passed:',result.replace(/\s+/g,' ').slice(0,150));
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>{if(server.listening)server.close()});
