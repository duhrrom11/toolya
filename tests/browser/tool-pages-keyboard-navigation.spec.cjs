// Real sequential keyboard navigation on the twelve tools, with isolated identities.
// The guest must skip to a visible public explanation, not a hidden private tool.
const {test,expect}=require('playwright/test');
const {origin,isolated,isolatedWishlist,isolatedEstate}=require('./tool-pages-fixtures.cjs');
test.use({viewport:{width:320,height:812},serviceWorkers:'block',reducedMotion:'reduce'});
const tools=['budget','housemates','plants','moving','parking','car','meters','loans','pet-health','baking','wishes','estate'];
for(const tool of tools)for(const locale of ['de','en'])for(const verified of (tool==='estate'?[false]:[false,true]))test('skip link reaches visible content '+tool+' '+locale+' '+(verified?'verified':'guest'),async({page})=>{
 test.setTimeout(30000);
 if(tool==='wishes')await isolatedWishlist(page,verified);
 else if(tool==='estate')await isolatedEstate(page,false);
 else await isolated(page,verified,false);
 const route=tool==='wishes'?'/tools/wishes/public.html':'/tools/'+tool+'/';
 await page.goto(origin+route+'?lang='+locale,{waitUntil:'domcontentloaded'});
 await expect(page.locator('body')).toHaveAttribute('data-ty-ux-mounted','true',{timeout:15000});
 await expect(page.locator('html')).toHaveAttribute('lang',locale);
 const wanted=tool==='estate'?'#main':tool==='wishes'?'#wishlist-main':verified?'#main-content':'#toolya-guest-description';
 // First Tab must land on the skip link. It must not bypass a private gate.
 const skip=page.locator('a.sr-only[href^="#"],a.skip[href^="#"]').first();
 await page.keyboard.press('Tab');
 await expect(skip).toBeFocused();
 await expect(skip).toHaveAttribute('href',wanted,{timeout:2000});
 const target=page.locator(wanted);
 await expect(target).toBeVisible();
 await page.keyboard.press('Enter');
 await expect(target).toBeFocused();
 await page.keyboard.press('Tab');
 expect(await target.evaluate(e=>e.contains(document.activeElement))).toBe(true);
 expect(await page.evaluate(()=>[window.__toolyaMock,window.__wishlistMock,window.__estateMock].filter(Boolean).reduce((n,m)=>n+(m.writes?.length||0),0))).toBe(0);
});
