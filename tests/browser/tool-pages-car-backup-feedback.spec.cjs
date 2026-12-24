const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block'});

for(const lang of ['de','en'])test('car: malformed backup is rejected with clear '+lang+' feedback and no writes',async({page})=>{
 const fixture={cars:[{id:1,name:'Synthetic vehicle',plate:'TEST',km:1000}],events:[],tires:[]};
 const errors=[],confirms=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.on('dialog',async dialog=>{confirms.push(dialog.message());await dialog.dismiss();});
 await isolated(page,true,true,fixture);
 await page.setViewportSize({width:320,height:800});
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await page.goto(origin+'/tools/car/index.html?lang='+lang);
 await expect.poll(()=>page.evaluate(()=>toolyaCloudReady&&toolyaCloudController?.ready)).toBe(true);
 await expect(page.locator('html')).toHaveAttribute('lang',lang);
 const original=await page.evaluate(()=>getData());
 await page.evaluate(()=>openSettings());
 const input=page.locator('input[type="file"][onchange="importBackup(event)"]');
 const section=input.locator('xpath=ancestor::details[@data-settings-section][1]');
 await expect(section).toHaveCount(1);
 if(await section.getAttribute('open')===null)await section.locator(':scope>summary').click();
 await expect(input.locator('..')).toBeVisible();
 const alert=page.getByRole('alertdialog',{name:'Toolya'});
 const cases=[
  {buffer:Buffer.alloc(20*1024*1024+1),de:'Backup zu groß (maximal 20 MB).',en:'Backup too large (maximum 20 MB).'},
  {buffer:Buffer.from('{"cars":[],"events":false}'),de:'Ungültiges Backup-Format.',en:'Invalid backup format.'},
  {buffer:Buffer.from('{"cars":[],"events":[],"tires":false}'),de:'Ungültige Reifendaten im Backup.',en:'Invalid tyre data in the backup.'},
  ...[null,[],false,42,'SYNTHETIC_PRIVATE_TYRE'].map(invalid=>({
   buffer:Buffer.from(JSON.stringify({cars:fixture.cars,events:[],tires:[{id:1,carId:1},invalid]})),
   de:'Ungültige Reifendaten im Backup.',en:'Invalid tyre data in the backup.'
  })),
  {buffer:Buffer.from('SYNTHETIC_PRIVATE_INPUT_INVALID_JSON'),de:'Backup-Datei konnte nicht gelesen werden.',en:'The backup file could not be read.'}
 ];
 for(const item of cases){
  await input.setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:item.buffer});
  await expect(alert.locator('#hl-alert-message')).toHaveText(item[lang]);
  await expect(alert.locator('#hl-alert-message')).not.toContainText('SYNTHETIC_');
  await alert.getByRole('button',{name:'OK'}).click();
  await expect(alert).toBeHidden();
  await expect(input).toHaveValue('');
  expect(await page.evaluate(()=>({data:getData(),writes:window.__toolyaMock.writes}))).toEqual({data:original,writes:[]});
 }
 expect(confirms).toEqual([]);
 // Older backups omit tyres. Both formats must still reach the first
 // confirmation, which the dialog listener dismisses without writing.
 for(const backup of [{cars:fixture.cars,events:[]},{...fixture,tires:[{id:1,carId:1,type:'Winter'}]}]){
  const count=confirms.length;
  await input.setInputFiles({name:'valid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
  await expect.poll(()=>confirms.length).toBe(count+1);
  expect(confirms[count]).toBe(lang==='en'?'Import replaces existing cloud data. Download a backup first?':'Import ersetzt vorhandene Cloud-Daten. Zuerst eine Sicherung herunterladen?');
  await expect(input).toHaveValue('');
  await expect(alert).toBeHidden();
  expect(await page.evaluate(()=>({data:getData(),writes:window.__toolyaMock.writes}))).toEqual({data:original,writes:[]});
 }
 expect(errors).toEqual([]);
});
