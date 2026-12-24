const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block',viewport:{width:320,height:800}});
for(const lang of ['de','en'])test('vehicle backup notice keeps keyboard focus above settings '+lang,async({page})=>{
 await isolated(page,true,true,{cars:[],events:[],tires:[]});
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await page.goto(origin+'/tools/car/index.html?lang='+lang);
 await expect.poll(()=>page.evaluate(()=>toolyaCloudReady&&toolyaCloudController?.ready)).toBe(true);
 await page.evaluate(()=>openSettings());
 const settings=page.locator('#settingsModal');
 const picker=settings.locator('input[onchange="importBackup(event)"]');
 const section=picker.locator('xpath=ancestor::details[@data-settings-section][1]');
 if(await section.getAttribute('open')===null)await section.locator(':scope>summary').click();
 const notice=page.getByRole('alertdialog',{name:'Toolya'});
 const ok=notice.getByRole('button',{name:'OK'});
 for(const key of ['Escape','Enter']){
  await picker.focus();
  await expect(picker).toBeFocused();
  await picker.setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await expect(notice).toContainText(lang==='en'?'Invalid backup format.':'Ungültiges Backup-Format.');
  await expect(ok).toBeFocused({timeout:1500});
  for(const tab of ['Tab','Shift+Tab']){
   await page.keyboard.press(tab);
   await expect(ok).toBeFocused();
  }
  await page.keyboard.press(key);
  await expect(notice).toBeHidden();
  await expect(settings).toBeVisible();
  await expect(picker).toBeFocused();
 }
 await page.keyboard.press('Escape');
 await expect(settings).toBeHidden();
 expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([]);
});
