// The owner page keeps a single real static heading, usable login and its
// existing local styles while platform enhancement is delayed or unavailable.
const {test,expect}=require('playwright/test');
const {origin,isolatedEstate}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
const files=['tokens.css','buddy.css','platform.css','footer.css?v=footer-ticket','header.css?v=20261126-account-header-v2','settings-accordion.css?v=20261126-shared-settings','cyan-utilities.css'];
for(const locale of ['de','en'])for(const width of [320,1440])for(const verified of [false,true])test('estate static heading and early styles '+locale+' '+width+' '+verified,async({page})=>{
 await page.setViewportSize({width,height:900});await isolatedEstate(page,verified);
 await page.addInitScript(()=>localStorage.setItem('helferlein-toolya-preferences-v1',JSON.stringify({character:'purple'})));
 const requests=new Map();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('request',req=>{const u=new URL(req.url());if(u.origin===origin&&u.pathname.startsWith('/shared/toolya/')){const name=u.pathname.split('/').pop()+u.search;if(files.includes(name))requests.set(name,(requests.get(name)||0)+1);}});
 let signal,release;const requested=new Promise(resolve=>{signal=resolve});const hold=new Promise(resolve=>{release=resolve});
 await page.route(/\/shared\/toolya\/platform\.mjs(?:\?|$)/,async route=>{signal();await hold;return route.fallback()});
 const navigation=page.goto(origin+'/tools/estate/?lang='+locale,{waitUntil:'domcontentloaded'});
 try{
  await requested;await expect(page.locator('#login-panel')).toBeVisible();await expect(page.locator('#owner-app')).toBeHidden();
  const hero=page.locator('.ty-tool-hero[data-toolya-estate-hero]');await expect(hero).toBeVisible();await expect(hero.locator('h1')).toBeVisible();await expect(page.locator('h1')).toHaveCount(1);
  await expect(hero.locator('.ty-tool-hero-settings')).toBeDisabled();await expect(hero.locator('[data-estate-locale]')).toHaveCount(2);
  await hero.locator('h1').evaluate(e=>{window.__initialEstateHeading=e});
  await expect(page.locator('link[data-toolya-early-style]')).toHaveCount(files.length);
  await page.waitForFunction(()=>[...document.querySelectorAll('link[data-toolya-early-style]')].every(e=>e.sheet!==null));
 }finally{release();await navigation;}
 const hero=page.locator('.ty-tool-hero[data-toolya-estate-hero]');await expect(hero).toHaveAttribute('data-toolya-hero-enhanced','true');await expect(hero).toHaveAttribute('data-character','purple');
 await expect(hero.locator('h1[data-toolya-hero-heading]')).toBeVisible();expect(await hero.locator('h1').evaluate(e=>window.__initialEstateHeading===e)).toBe(true);
 await expect(page.locator('html')).toHaveAttribute('lang',locale);await expect(page.locator('#login-panel')).toBeVisible();await expect(page.locator('#owner-app')).toBeHidden();
 await expect(hero.locator('.ty-tool-hero-settings')).toBeEnabled();await expect(hero.locator('.ty-estate-locale button')).toHaveCount(2);await expect(hero.locator('.ty-tool-hero-settings')).toHaveCount(1);
 await expect(hero.locator('h1')).toHaveText(locale==='en'?'Digital estate: My vault':'Digitaler Nachlass: Mein Tresor');
 for(const name of files){expect(await page.locator('link[rel=stylesheet]').evaluateAll((links,name)=>links.filter(l=>new URL(l.href).pathname.split('/').pop()+new URL(l.href).search===name).length,name)).toBe(1);expect(requests.get(name)).toBe(1);}
 await hero.locator('.ty-tool-hero-settings').click();await expect(page.locator('#toolya-display-settings')).toBeVisible();await page.locator('#toolya-display-settings').getByRole('button',{name:locale==='en'?'Close settings':'Einstellungen schließen',exact:true}).click();
 await hero.locator('[data-estate-locale="'+(locale==='en'?'de':'en')+'"]').click();await expect(hero.locator('h1')).toHaveText(locale==='en'?'Digitaler Nachlass: Mein Tresor':'Digital estate: My vault');
 await expect(hero.locator('.ty-tool-hero-copy > p')).toHaveText(locale==='en'?'In Ruhe das Wichtige ordnen.':'Organize what matters at your own pace.');
 expect(await page.evaluate(()=>window.__estateMock.writes.length)).toBe(0);expect(errors).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
test('estate static heading and login remain visible when shared enhancement fails',async({page})=>{
 await isolatedEstate(page,false);await page.route(/\/shared\/toolya\/platform\.mjs(?:\?|$)/,route=>route.abort());await page.goto(origin+'/tools/estate/');
 await expect(page.locator('.ty-tool-hero h1')).toBeVisible();await expect(page.locator('h1')).toHaveCount(1);await expect(page.locator('#login-panel')).toBeVisible();await expect(page.locator('#owner-app')).toBeHidden();await expect(page.locator('.ty-tool-hero-settings')).toBeDisabled();
 await page.locator('#email').fill('fixture@example.invalid');await expect(page.locator('#email')).toHaveValue('fixture@example.invalid');expect(await page.evaluate(()=>window.__estateMock.writes.length)).toBe(0);
});
