/* Browser smoke test for the public English baking guide (no account/data writes). */
const assert=require('node:assert/strict');
const {createServer}=require('node:http');
const {readFileSync}=require('node:fs');
const {resolve,extname}=require('node:path');
const {chromium}=require('playwright');
const root=resolve(__dirname,'../..');
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'};
const server=createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 const file=resolve(root,'.'+(url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname));
 if(!file.startsWith(root+'/')){res.writeHead(403).end();return}
 try{res.setHeader('content-type',types[extname(file)]||'application/octet-stream');res.end(readFileSync(file))}
 catch{res.writeHead(404).end()}
});
(async()=>{
 await new Promise(done=>server.listen(0,'127.0.0.1',done));
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
  await page.goto('http://127.0.0.1:'+server.address().port+'/en/cake-pan-calculator/');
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
   await page.goto('http://127.0.0.1:'+server.address().port+path);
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
  }
  assert.equal(errors.length,0,'page script must not throw');
  console.log('English baking guide browser checks passed:',result.replace(/\s+/g,' ').slice(0,150));
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>server.close());
