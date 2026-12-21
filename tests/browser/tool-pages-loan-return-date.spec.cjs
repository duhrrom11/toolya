const {test, expect} = require('playwright/test');
const {readFile} = require('node:fs/promises');
const {origin, isolated} = require('./tool-pages-fixtures.cjs');

test.use({timezoneId:'America/Los_Angeles',viewport:{width:320,height:840}});

test('loan return dates match calendar downloads on a mobile browser west of UTC',async({page})=>{
 const common={person:'Fixture recipient',date:'2028-02-17',category:'Werkzeug',status:'active',deposit:0};
 const fixture={contacts:[],inventory:[],items:[
  {...common,id:93,title:'Working fixture',returnDate:'2028-02-29'},
  {...common,id:94,title:'Legacy fixture',returnDate:'2028-02-31'}
 ]};
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await isolated(page,true,true,fixture);
 await page.goto(origin+'/tools/loans/index.html?lang=de');
 await expect.poll(()=>page.evaluate(()=>typeof loansCloudReady!=='undefined'&&loansCloudReady)).toBe(true);
 const list=page.locator('#itemsList');
 const valid=list.locator('.b3-loan-card').filter({hasText:'Working fixture'});
 const invalid=list.locator('.b3-loan-card').filter({hasText:'Legacy fixture'});
 for(const locale of ['de','en']){
  await page.locator('[data-tool-locale="'+locale+'"]').click();
  const en=locale==='en';
  await expect(valid).toContainText(en?'Return: 29/02/2028':'Rückgabe: 29.2.2028');
  await expect(valid).toContainText(en?'Loaned: 17/02/2028':'Ausleihe: 17.2.2028');
  await expect(invalid).toContainText(en?'Check the return date':'Rückgabedatum prüfen');
  await expect(invalid.locator('[data-loan-action="ics"]')).toHaveCount(0);
  await expect(valid.locator('a[href^="https://calendar.google.com"]')).toHaveAttribute('href',/dates=20280229\/20280301/);
  const [file]=await Promise.all([page.waitForEvent('download',{timeout:10000}),valid.locator('[data-loan-action="ics"]').click()]);
  const ics=(await readFile(await file.path(),'utf8')).replaceAll('\r\n ','');
  expect(ics).toContain('UID:loan-93@toolya.app\r\n');
  expect(ics).toContain('DTSTART;VALUE=DATE:20280229\r\n');
 }
 const state=await page.evaluate(()=>({records:loansCloudController.snapshot().items,writes:window.__toolyaMock.writes}));
 expect(state.records).toEqual(fixture.items);
 expect(state.writes).toEqual([]);
});
