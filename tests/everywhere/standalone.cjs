// Public static tools: test the exact released HTML in a network-blocked Chromium context.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {createHash}=require('node:crypto');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
const files=['pocket/Toolya-Pocket-1.0-de.html','pocket/Toolya-Pocket-1.0-en.html','calendar/Toolya-Kalender-0.1-de.html','calendar/Toolya-Kalender-0.1-en.html','quickcalc/Toolya-QuickCalc-Fuel-0.1.0.html'].map(p=>'everywhere/'+p);
const routes=['baking','budget','car','estate','housemates','loans','meters','moving','parking','pet-health','plants','wishes'];
(async()=>{
 const browser=await chromium.launch();
 try {
  for(const width of [320,390,1280]){
   const context=await browser.newContext({viewport:{width,height:800},offline:true,acceptDownloads:true});
   const external=[],errors=[];
   await context.route(/^https?:/,r=>{external.push(r.request().url());return r.abort();});
   const page=await context.newPage();
   page.on('pageerror',e=>errors.push(e.message));
   for(const name of files){
    const html=fs.readFileSync(path.join(root,name),'utf8');
    assert.doesNotMatch(html,/Privater (Prototyp|Prüfkandidat|Teststand)|Private (prototype|review candidate|test version)/);
    const script=html.match(/<script>([\s\S]*?)<\/script>/);
    if(script)assert.ok(html.includes('script-src \'sha256-'+createHash('sha256').update(script[1]).digest('base64')+'\''));
    await page.goto(pathToFileURL(path.join(root,name)).href);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' horizontal overflow');
    if(name.includes('/pocket/')){
     assert.deepEqual(await page.locator('a[href^="https://toolya.app/tools/"]').evaluateAll(a=>a.map(x=>new URL(x.href).pathname.split('/')[2])),routes);
    }else if(name.includes('/calendar/')){
     await page.locator('#tool').selectOption('meters');
     await page.locator('#date').fill('2028-02-29');
     const neutral=page.waitForEvent('download');await page.locator('button[type=submit]').click();
     const ics=fs.readFileSync(await (await neutral).path(),'utf8');
     assert.match(ics,/DTSTART;VALUE=DATE:20280229/);
     assert.match(ics,/BEGIN:VEVENT/);assert.doesNotMatch(ics,/RRULE:/);
     assert.doesNotMatch(ics,/\/tools\/meters\//);
     await page.locator('#detail').check();const detailed=page.waitForEvent('download');await page.locator('button[type=submit]').click();
     assert.match(fs.readFileSync(await (await detailed).path(),'utf8'),/https:\/\/toolya\.app\/tools\/meters\//);
    }else{
     assert.equal(await page.locator('html').getAttribute('lang'),'de');
     await page.goto(pathToFileURL(path.join(root,name)).href+'#en');
     await page.reload();
     assert.equal(await page.locator('html').getAttribute('lang'),'en');
     assert.equal(await page.locator('#language').inputValue(),'en');
     for(const lang of ['de','en']){
      await page.locator('#language').selectOption(lang);
      await page.locator('#example').click();
      await page.locator('button[type=submit]').click();
      assert.equal(await page.locator('#out-litresPer100Km').textContent(),'7 l/100 km');
      assert.match(await page.locator('#out-tripFuelCostEUR').textContent(),/25[.,]20 €/);
      await page.locator('#reset').click();assert.equal(await page.locator('#output').isVisible(),false);
     }
    }
   }
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await context.close();
  }
 }finally{await browser.close();}
 console.log('Pocket, Calendar helper and QuickCalc: offline Chromium checks passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
