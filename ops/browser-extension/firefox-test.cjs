const {firefox}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
(async()=>{
 const dir=path.resolve(process.argv[2]);
 const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
 assert.equal(manifest.browser_specific_settings.gecko.id,'launcher@toolya.app');
 const browser=await firefox.launch();
 try{
 const context=await browser.newContext({viewport:{width:320,height:600},locale:'de-DE'});
 await context.route('https://**/*',route=>route.fulfill({status:200,body:'isolated test'}));
 const page=await context.newPage();
 await page.goto(require('node:url').pathToFileURL(path.join(dir,'popup.html')).href);
 await page.locator('nav a').first().waitFor();
 assert.equal(await page.locator('nav a').count(),12);
 assert.equal(await page.locator('h1').textContent(),'Deine Tools');
 await page.locator('#language').click();
 assert.equal(await page.locator('h1').textContent(),'Your tools');
 assert.equal(await page.locator('html').getAttribute('lang'),'en');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=320));
 assert.ok(await page.locator('header img').evaluate(i=>i.complete&&i.naturalWidth>0));
 await page.screenshot({path:'test-results/toolya-extension-firefox-light.png'});
 await page.emulateMedia({colorScheme:'dark'});
 await page.screenshot({path:'test-results/toolya-extension-firefox-dark.png'});
 const [tab]=await Promise.all([context.waitForEvent('page'),page.locator('nav a').first().click()]);
 await tab.waitForURL('https://toolya.app/tools/baking/');
 console.log('Firefox popup rendering, DE/EN, links, 320px and intercepted navigation passed; unsigned extension installation not tested.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
