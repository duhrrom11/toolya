const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block',locale:'en-US',viewport:{width:320,height:900}});
for(const [zone,iso,de,en] of [
 ['America/Los_Angeles','2026-12-31','31.12.2026','31/12/2026'],
 ['Europe/Luxembourg','2027-01-01','01.01.2027','01/01/2027']
])test.describe(zone,()=>{
 test.use({timezoneId:zone});
 test('recipe uses the local calendar day across language changes',async({page})=>{
  const legacy={name:'Existing',text:'50 g Flour',factor:1,note:'',date:'03/04/2025'};
  await isolated(page,true,false,{recipes:[legacy]});
  await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
  await page.clock.setFixedTime(new Date('2027-01-01T00:30:00Z'));
  await page.goto(origin+'/tools/baking/index.html?lang=de');
  await expect.poll(()=>page.evaluate(()=>bakingCloudReady)).toBe(true);
  await page.locator('#recipe-name').fill('Fixture');
  await page.locator('#recipe-input').fill('100 g Flour');
  await page.locator('[onclick="calculateRecipe()"]').click();
  await expect.poll(()=>page.evaluate(()=>getRecipes().length)).toBe(2);
  const records=await page.evaluate(()=>getRecipes());
  expect(records[0]).toEqual(legacy);
  expect(records[1].date).toBe(iso);
  for(const [lang,day] of [['de',de],['en',en],['de',de]]){
   await page.locator('.ty-tool-language [data-tool-locale="'+lang+'"]').first().click();
   await expect(page.locator('html')).toHaveAttribute('lang',lang);
   await expect(page.locator('[data-recipe-date-source="'+iso+'"]')).toHaveText(day);
   await expect(page.locator('[data-recipe-date-source="'+legacy.date+'"]')).toHaveText(legacy.date);
   expect(await page.evaluate(()=>getRecipes())).toEqual(records);
  }
  expect(await page.evaluate(()=>window.__toolyaMock.writes.map(w=>w.p_data.recipes))).toEqual([records]);
 });
});
