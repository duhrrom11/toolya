const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
const widths=[320,360,390,430,768,1024,1440];
const cases=[
 {tool:'baking',key:'toolyaBakingPremiumSnapshot',title:['Nächsten Backversuch planen','Plan the next baking trial'],
  expected:'Fixture lemon cake',state:{recipes:[{id:1,name:'Fixture lemon cake',text:'PRIVATE-RECIPE',factor:1}]}},
 {tool:'pet-health',key:'toolyaPetPremiumSnapshot',title:['Besuchsübersicht aus meinem Tagebuch','Visit summary from my diary'],
  expected:'Fixture cat',state:{pets:[{id:1,name:'Fixture cat',species:'Katze'}],events:[],meds:[]}},
 {tool:'car',key:'toolyaCarPremiumSnapshot',title:['Reparieren oder ersetzen?','Repair or replace?'],
  expected:'Fixture hatchback',state:{cars:[{id:1,name:'Fixture hatchback',km:2000}],events:[],tires:[]}},
 {tool:'meters',key:'toolyaMetersPremiumSnapshot',title:['Preisänderung durchrechnen','Compare a price change'],
  expected:/Strom \(HT|Electricity \(day/,state:{readings:[{id:1,type:'Strom',name:'Fixture meter',date:'2026-09-01',value:1000},
   {id:2,type:'Strom',name:'Fixture meter',date:'2026-12-01',value:1500}],tarifs:{Strom:{priceHT:.30,abschlag:50}}}},
 {tool:'plants',key:'toolyaPlantsPremiumSnapshot',title:['Gießliste für die Vertretung','Watering checklist for a sitter'],
  expected:'Fixture fern',state:{plants:[{id:1,name:'Fixture fern',lastWatered:'2026-12-10',interval:14}],monthWaterLiters:0,totalHarvestGrams:0,
   inventory:[],seeds:[],beetSlots:Array(16).fill(null),cisternMax:500,cisternCurrent:500}},
 {tool:'loans',key:'toolyaLoansPremiumSnapshot',title:['Teilrückgabe prüfen','Check a partial return'],
  expected:'Fixture drill',state:{items:[{id:1,title:'Fixture drill',person:'DO NOT EXPORT',date:'2026-11-18',status:'active'}],contacts:[],inventory:[]}},
 {tool:'parking',key:'toolyaParkingPremiumSnapshot',title:['Rückweg ohne GPS festhalten','Save a return route without GPS'],
  expected:'Fixture garage · -2 / C17',state:{sessions:[{id:1764520180000,timestamp:1764520180000,desc:'Fixture garage',sector:'-2 / C17',cost:2}],activeEndTime:null}}
];
test.describe.configure({timeout:60_000});
for(const item of cases)for(const lang of ['de','en']){
 test(item.tool+' real owner page · '+lang,async({page},testInfo)=>{
  await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
  await isolated(page,true,true,item.state,{premium:item.tool});
  await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  await page.goto(origin+'/tools/'+item.tool+'/index.html?lang='+lang);
  await expect.poll(()=>page.evaluate(key=>Boolean(window[key]?.('ui-fixture-user')),item.key)).toBe(true);
  expect(await page.evaluate(key=>window[key]('other-account'),item.key)).toBeNull();
  const pass=page.locator('[data-pass]');
  const opener=page.locator('.b3-settings-trigger:visible,.ty-tool-hero-settings:visible').first();
  await opener.click();
  await expect(pass).toBeVisible();
  const summary=pass.locator(':scope > summary');
  await summary.focus();await summary.press('Enter');
  const launch=pass.getByRole('button',{name:item.title[Number(lang==='en')],exact:true});
  await expect(launch).toBeVisible();await launch.focus();await launch.press('Enter');
  const scope=pass.locator('[data-premium-preview]');
  await expect(scope).toBeVisible();
  await expect.poll(()=>scope.getByRole('button').last()
   .evaluate(el=>el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  if(item.tool==='plants')await expect(scope.getByRole('checkbox',{name:item.expected})).toBeVisible();
  else if(item.tool==='meters')await expect(scope.getByRole('option',{name:item.expected})).toHaveCount(1);
  else await expect(scope.getByRole('option',{name:item.expected,exact:true})).toHaveCount(1);
  for(const width of widths){
   await page.setViewportSize({width,height:900});
   await expect(scope).toBeVisible();
   expect(await scope.evaluate(el=>el.scrollWidth<=el.clientWidth+2)).toBe(true);
   const bounds=await scope.boundingBox();expect(bounds.x).toBeGreaterThanOrEqual(0);
   expect(bounds.x+bounds.width).toBeLessThanOrEqual(width+1);
   if([320,1440].includes(width))await page.screenshot({path:testInfo.outputPath(item.tool+'-'+lang+'-'+width+'.png')});
  }
  expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([]);
  await page.evaluate(()=>{
   const mock=window.__toolyaMock;mock.signedIn=false;
   for(const listener of mock.authListeners||[])listener('SIGNED_OUT',null);
  });
  await expect(scope).toHaveCount(0);
  await expect.poll(()=>page.evaluate(key=>window[key]?.('ui-fixture-user')??null,item.key)).toBeNull();
 });
}
test('expired pass keeps the real vehicle records and export available',async({page})=>{
 const car=cases.find(x=>x.tool==='car');
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await isolated(page,true,true,car.state,{premium:car.tool});
 await page.goto(origin+'/tools/car/index.html?lang=de');
 await expect(page.getByText('Fixture hatchback',{exact:true}).first()).toBeVisible();
 await page.evaluate(()=>{window.__toolyaMock.paid=false});
 await page.locator('.b3-settings-trigger:visible,.ty-tool-hero-settings:visible').first().click();
 const pass=page.locator('[data-pass]');
 await pass.locator(':scope > summary').click();
 await expect(pass.getByText('Basic',{exact:true})).toBeVisible();
 await expect(pass.locator('.ty-premium-benefit')).toContainText('Reparieren oder Ersetzen');
 await expect(pass.getByRole('link')).toHaveCount(0);
 await expect(pass.getByRole('button',{name:car.title[0],exact:true})).toHaveCount(0);
 const backup=page.locator('button[onclick="exportBackup()"]').first();
 const disclosure=backup.locator('xpath=ancestor::details[1]');
 if(await disclosure.count() && await disclosure.getAttribute('open')===null)await disclosure.locator(':scope > summary').click();
 await expect(backup).toBeVisible();
 const [file]=await Promise.all([page.waitForEvent('download'),backup.click()]);
 const content=JSON.parse(require('node:fs').readFileSync(await file.path(),'utf8'));
 expect(content.cars[0].name).toBe('Fixture hatchback');
 expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([]);
});
