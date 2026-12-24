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

test('loan report uses the same civil dates while keeping legacy timestamps local',async({page})=>{
 const common={person:'Fixture recipient',status:'active',deposit:0};
 const fixture={contacts:[],inventory:[],items:[
  {...common,id:93,title:'Leap day item',date:'2028-02-29'},
  {...common,id:94,title:'Legacy timestamp item',date:'2028-02-29T02:00:00Z'}
 ]};
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await isolated(page,true,true,fixture);
 await page.goto(origin+'/tools/loans/index.html?lang=de');
 await expect.poll(()=>page.evaluate(()=>typeof loansCloudReady!=='undefined'&&loansCloudReady)).toBe(true);
 await page.evaluate(()=>{
  window.reportLines=[];
  window.jspdf={jsPDF:class{
   setFont(){} setFontSize(){} text(){} addPage(){}
   splitTextToSize(line){window.reportLines.push(line);return [line];}
   save(file){window.reportName=file;}
  }};
 });
 for(const lang of ['de','en']){
  await page.locator('[data-tool-locale="'+lang+'"]').click();
  await page.evaluate(()=>{window.reportLines=[];window.reportName=null;});
  await page.locator('.b3-more > summary').click();
  await page.locator('.b3-more-item').filter({hasText:/PDF/i}).click();
  await expect.poll(()=>page.evaluate(()=>window.reportName)).toBe(lang==='en'?'lending-report.pdf':'verleih-report-pro.pdf');
  const rows=await page.evaluate(()=>window.reportLines);
  expect(rows.find(row=>row.includes('Leap day item'))).toContain(lang==='en'?'29/02/2028':'29.2.2028');
  expect(rows.find(row=>row.includes('Legacy timestamp item'))).toContain(lang==='en'?'28/02/2028':'28.2.2028');
 }
 expect(await page.evaluate(()=>loansCloudController.snapshot().items)).toEqual(fixture.items);
 expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([]);
});

for(const lang of ['de','en']){
 test('loan extension keeps local dates across daylight saving and rejects invalid stored dates ('+lang+')',async({page})=>{
  const en=lang==='en';
  const common={person:'Fixture recipient',date:'2028-03-09',category:'Werkzeug',status:'active',deposit:0};
  const fixture={contacts:[],inventory:[],items:[
   {...common,id:93,title:'DST fixture',returnDate:'2028-03-10'},
   {...common,id:94,title:'No deadline fixture',returnDate:''},
   {...common,id:95,title:'Invalid fixture',date:'2027-02-29',returnDate:'2028-02-31'}
  ]};
  await page.clock.setFixedTime(new Date('2028-03-10T01:00:00Z'));
  await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
  await isolated(page,true,true,fixture);
  await page.goto(origin+'/tools/loans/index.html?lang='+lang);
  await expect.poll(()=>page.evaluate(()=>typeof loansCloudReady!=='undefined'&&loansCloudReady)).toBe(true);
  await expect(page.locator('#itemDate')).toHaveValue('2028-03-09');
  await page.evaluate(()=>{window.extensionNotices=[];window.alert=message=>window.extensionNotices.push(message);});
  const byTitle=title=>page.locator('#itemsList .b3-loan-card').filter({hasText:title});
  const dst=byTitle('DST fixture'),missing=byTitle('No deadline fixture'),invalid=byTitle('Invalid fixture');
  await expect(dst).toContainText(en?'active (0d)':'aktiv (0T)');
  await expect(invalid).toContainText(en?'Check date':'Datum prüfen');
  await dst.locator('[data-loan-action="extend7"]').click();
  await expect(dst).toContainText(en?'Return: 17/03/2028':'Rückgabe: 17.3.2028');
  await missing.locator('[data-loan-action="extend7"]').click();
  await expect(missing).toContainText(en?'Return: 16/03/2028':'Rückgabe: 16.3.2028');
  await invalid.locator('[data-loan-action="extend7"]').click();
  await expect.poll(()=>page.evaluate(()=>window.extensionNotices.at(-1))).toContain(en?'Check the return date':'Rückgabedatum prüfen');
  const state=await page.evaluate(()=>({records:loansCloudController.snapshot().items,writes:window.__toolyaMock.writes}));
  expect(state.records).toEqual([
   {...fixture.items[0],returnDate:'2028-03-17'},
   {...fixture.items[1],returnDate:'2028-03-16'},
   fixture.items[2]
  ]);
  expect(state.writes).toHaveLength(2);
 });
}
