// Initial estate login remains usable even while the platform module loads.
// Early shared styles are the identical styles reused by the renderer.
const {test,expect}=require('playwright/test');
const {origin,isolatedEstate}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
const files=['tokens.css','buddy.css','platform.css','footer.css?v=footer-ticket','header.css?v=20261126-account-header-v2','settings-accordion.css?v=20261126-shared-settings','cyan-utilities.css'];
for(const locale of ['de','en'])for(const width of [320,1440])test('estate early platform styles '+locale+' '+width,async({page})=>{
 await page.setViewportSize({width,height:900});
 await isolatedEstate(page,false);
 const requests=new Map();
 page.on('request',req=>{const u=new URL(req.url());if(u.origin===origin&&u.pathname.startsWith('/shared/toolya/')){const name=u.pathname.split('/').pop()+u.search;if(files.includes(name))requests.set(name,(requests.get(name)||0)+1);}});
 let signal,release;
 const requested=new Promise(resolve=>{signal=resolve});
 const hold=new Promise(resolve=>{release=resolve});
 // Artificially hold only the platform module; do not hold the auth/crypto code.
 await page.route(/\/shared\/toolya\/platform\.mjs(?:\?|$)/,async route=>{signal();await hold;return route.fallback()});
 const navigation=page.goto(origin+'/tools/estate/?lang='+locale,{waitUntil:'domcontentloaded'});
 try{
  await requested;
  await expect(page.locator('#login-panel')).toBeVisible();
  await expect(page.locator('.ty-tool-hero')).toHaveCount(0);
  await expect(page.locator('link[data-toolya-early-style]')).toHaveCount(files.length);
  await page.waitForFunction(()=>[...document.querySelectorAll('link[data-toolya-early-style]')].every(e=>e.sheet!==null));
 }finally{release();await navigation;}
 await expect(page.locator('.ty-tool-hero h1[data-toolya-hero-heading]')).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('lang',locale);
 await expect(page.locator('#login-panel')).toBeVisible();
 for(const name of files){
  expect(await page.locator('link[rel=stylesheet]').evaluateAll((links,name)=>links.filter(l=>new URL(l.href).pathname.split('/').pop()+new URL(l.href).search===name).length,name)).toBe(1);
  expect(requests.get(name)).toBe(1);
 }
 expect(await page.evaluate(()=>window.__estateMock.writes.length)).toBe(0);
});
