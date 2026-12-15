const {test,expect}=require('playwright/test');
const {origin,isolated,isolatedEstate,isolatedWishlist}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block'});
for(const slug of ['baking','budget','car','estate','housemates','loans','meters','moving','parking','pet-health','plants','wishes','dashboard']){
 test('Cyber Glass default and saved preference — '+slug,async({page})=>{
  const route=slug==='dashboard'?'/dashboard/':slug==='wishes'?'/tools/wishes/public.html':'/tools/'+slug+'/index.html';
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  if(slug==='wishes')await isolatedWishlist(page,true);
  else if(slug==='estate')await isolatedEstate(page,true);
  else await isolated(page,true,true);
  await page.addInitScript(()=>{
   localStorage.setItem('toolya.analytics.consent.v2','no');
   localStorage.setItem('helferlein-toolya-preferences-v1',JSON.stringify({character:'purple'}));
  });
  await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
  await page.goto(origin+route);
  const root=page.locator('html');
  await expect(root).toHaveAttribute('data-ty-ux-theme','dark');
  await expect(root).toHaveCSS('color-scheme','dark');
  await expect(page.locator('body')).toHaveCSS('background-color','rgb(9, 14, 36)');
  for(const width of [320,390,768,1024,1440]){
   await page.setViewportSize({width,height:900});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  }
  expect(await page.evaluate(()=>localStorage.getItem('toolya_ui_appearance_v2'))).toBeNull();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('helferlein-toolya-preferences-v1')).character)).toBe('purple');
  await page.evaluate(()=>localStorage.setItem('toolya_ui_appearance_v2','light'));
  await page.reload();
  await expect(root).toHaveAttribute('data-ty-ux-theme','light');
  await expect(root).toHaveCSS('color-scheme','light');
  expect(errors).toEqual([]);
 });
}
