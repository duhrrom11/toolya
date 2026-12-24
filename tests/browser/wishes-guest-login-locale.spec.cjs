// Exercise the real Wishlist pages and locale listener, with only the auth
// boundary isolated. Assert private content remains hidden and no writes occur.
const {test,expect}=require('playwright/test');
const {origin,isolatedWishlist}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block'});
const routes=['gift-tasks','report','reservations','occasions','notifications','planner','gift-analytics','dashboard','cockpit','assistant'];
for(const route of routes)for(const initial of ['de','en'])test('Wishlist guest login copy: '+route+' '+initial,async({page})=>{
 const errors=[],writes=[];
 page.on('pageerror',e=>errors.push(e.message));
 await isolatedWishlist(page,false);
 await page.route('**/*',async r=>{
  if(!['GET','HEAD'].includes(r.request().method())){writes.push(r.request().method());return r.abort();}
  return r.fallback();
 });
 await page.goto(origin+'/tools/wishes/'+route+'.html?lang='+initial);
 await expect(page.locator('#login')).toBeVisible();
 for(const lang of [initial,initial==='de'?'en':'de',initial]){
  if((await page.locator('html').getAttribute('lang'))!==lang)await page.locator('[data-wishes-locale="'+lang+'"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await expect(page.locator('#status')).toHaveText(lang==='en'?'Please sign in.':'Bitte anmelden.');
  await expect(page.locator('#status')).toBeVisible();
  await expect(page.locator('#login')).toBeVisible();
  await expect(page.locator(route==='report'?'#report':'#content')).toBeHidden();
 }
 expect(await page.evaluate(()=>window.__wishlistMock.writes)).toEqual([]);
 expect(writes).toEqual([]);
 expect(errors).toEqual([]);
});

test('Wishlist occasions editor still opens for an isolated verified user',async({page})=>{
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await isolatedWishlist(page,true);
 await page.goto(origin+'/tools/wishes/occasions.html?lang=en');
 await expect(page.locator('#content')).toBeVisible();
 await expect(page.locator('#login')).toBeHidden();
 await expect(page.locator('#title')).toBeEditable();
 await expect(page.locator('#status')).toHaveText('Your private occasions are up to date.');
 expect(await page.evaluate(()=>window.__wishlistMock.writes)).toEqual([]);
 expect(errors).toEqual([]);
});
