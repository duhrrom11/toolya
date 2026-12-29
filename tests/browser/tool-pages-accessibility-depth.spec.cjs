// Actual public/home/tool shells with synthetic auth only. No production writes.
const {test,expect}=require('playwright/test');
const {writeFileSync}=require('node:fs');
const {inspectAccessibility}=require('./accessibility-evidence.cjs');
const {origin,isolated,isolatedWishlist,isolatedEstate}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block'});
for(const path of ['/','/en/'])test('home simplified catalog, dashboard targets and skip-link keyboard focus '+path,async({page})=>{
 await isolated(page,false);
 await page.goto(origin+path);
 await expect(page.locator('body')).toHaveAttribute('data-ty-ux-mounted','true',{timeout:15000});
 await expect(page.locator('#ty-ux-start,#ty-ux-welcome,#ty-ux-demo,#ty-ux-extra-demos,#toolSearch')).toHaveCount(0);
 await expect(page.locator('#toolsGrid .ty-tool-card')).toHaveCount(12);
 const dashboard=page.locator('#toolDiscovery ~ #schiff .b3-dashboard-teaser');
 await expect(dashboard).toBeVisible();
 for(const target of await dashboard.locator('a').all()){
  await expect(target).toBeVisible();
  const size=await target.evaluate(e=>{const r=e.getBoundingClientRect();return [r.width,r.height]});
  expect(size[0]).toBeGreaterThanOrEqual(44);expect(size[1]).toBeGreaterThanOrEqual(44);
  await target.focus();await expect(target).toBeFocused();
 }
 const skip=page.locator('a[href="#main-content"]').first();await skip.focus();await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');await expect(skip).toBeFocused();
 await page.keyboard.press('Enter');await expect(page.locator('#main-content')).toBeFocused();
});
for(const slug of ['budget','housemates','plants','moving','parking','car','meters','loans','pet-health','baking','wishes','estate','dashboard']){
 for(const signedIn of [false,true])test('isolated shell accessibility evidence '+slug+' '+(signedIn?'signed-in':'guest'),async({page},info)=>{
  test.setTimeout(60000);
  if(slug==='wishes')await isolatedWishlist(page,signedIn);
  else if(slug==='estate')await isolatedEstate(page,signedIn);
  else await isolated(page,signedIn,false);
  const route=slug==='dashboard'?'/dashboard/':slug==='wishes'?'/tools/wishes/public.html':'/tools/'+slug+'/';
  await page.addInitScript(()=>localStorage.setItem('toolya_ui_appearance_v2','system'));
  await page.goto(origin+route,{waitUntil:'domcontentloaded'});
  await expect(page.locator('body')).toHaveAttribute('data-ty-ux-mounted','true',{timeout:15000});
  const evidence=[];
  for(const width of [320,1440])for(const scheme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.emulateMedia({colorScheme:scheme,reducedMotion:'reduce'});
   await expect(page.locator('html')).toHaveAttribute('data-ty-ux-theme',scheme);
   evidence.push({width,requestedScheme:scheme,...await inspectAccessibility(page)});
  }
  // Focus navigation is audited only where the shared heading links exist.
  const link=page.locator('#ty-section-nav a').first();
  if(await link.count()&&await link.isVisible()){
   await link.focus();
   await page.evaluate(()=>document.dispatchEvent(new Event('toolya:locale-change')));
   await expect(link).toBeFocused();
  }
  writeFileSync(info.outputPath('shell-accessibility-deep.json'),JSON.stringify({slug,signedIn,scope:'isolated synthetic auth; external requests blocked; data/visibility depend on fixture; review candidates',views:evidence},null,2));
  expect(await page.evaluate(()=>[window.__toolyaMock,window.__wishlistMock,window.__estateMock].filter(Boolean).reduce((n,m)=>n+(m.writes?.length||0),0))).toBe(0);
 });
}
