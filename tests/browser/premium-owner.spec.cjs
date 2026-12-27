const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
const widths=[320,360,390,430,768,1024,1440];
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const cases=[
 {tool:'moving',key:'toolyaMovingPremiumSnapshot',title:['Helferliste aus meinem Umzug','Helper list from my move'],
  expected:'Fixture trip · Fixture kitchen · Level B',state:{locations:[],boxes:[{id:2,name:'PRIVATE BOX',contents:[]},{id:7,name:'OTHER BOX',contents:[]}],moving:{schemaVersion:1,
  projects:[{id:id(1),name:'Fixture move',status:'active'}],rooms:[{id:id(2),name:'Fixture kitchen',floor:'Level B',projectId:id(1)},
   {id:id(4),name:'Fixture kitchen',floor:'Level A',projectId:id(1)}],
  assignments:[{id:id(3),boxId:2,projectId:id(1),targetRoomId:id(2),trip:'Fixture trip',status:'loaded',priority:'normal'},
   {id:id(5),boxId:7,projectId:id(1),targetRoomId:id(4),trip:'Fixture trip',status:'loaded',priority:'normal'}]}}},
 {tool:'housemates',key:'toolyaHousematesPremiumSnapshot',query:'&id=secure_'+id(109),title:['Aufgabentausch ausprobieren','Preview a task swap'],
  expected:'Fixture bins · Kim',state:{__wg:{id:id(109),updated_at:'2026-11-17T00:00:00Z',payload:{
  flatmates:[{vorname:'Kim',nachname:'Test'},{vorname:'Kai',nachname:'Test'}],notes:[],data:[],budgets:{},goals:[],
  events:[],inventory:[],diets:{},cleaning:[{id:11,task:'Fixture bins',assignee:'Kim'},{id:12,task:'Fixture dishes',assignee:'Kai'}],
  shopping:[],contracts:[],cooking:[],infoboard:{wifi:'',landlord:'',caretaker:'',trash:''}}}}},
 {tool:'wishes',key:'toolyaWishesPremiumSnapshot',path:'/dashboard/index.html',title:['Geschenkbudget prüfen','Check a gift budget'],
  expected:'Fixture birthday list',state:{__dashboard:true,__wishes:{
  wishlist_directory_profiles:[{id:id(31),owner_id:'ui-fixture-user',kind:'individual',display_name:'Fixture profile',visibility:'private'}],
  wishlist_directory_lists:[{id:id(32),owner_id:'ui-fixture-user',profile_id:id(31),name:'Fixture birthday list',visibility:'private',
   wishlist_directory_profiles:{owner_id:'ui-fixture-user',managed_by_finder:false}}],
  wishlist_card_drafts:[]}}},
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
const {assertPdfText}=require('../pdf-text-check.cjs');
const {recordPdfVisual}=require('../pdf-visual-check.cjs');
// Validate the real downloaded HTML as an offline document and print it in both paper sizes.
async function assertOfflinePrint(browser,delivery,testInfo,filename,markers,excluded){
 const context=await browser.newContext({offline:true,serviceWorkers:'block'});
 try{
  const sheet=await context.newPage(),outbound=[];
  sheet.on('request',req=>{if(/^https?:/.test(req.url()))outbound.push(req.url())});
  const target=testInfo.outputPath(filename);
  expect(delivery.suggestedFilename()).toMatch(/\.html$/);
  await delivery.saveAs(target);
  await sheet.goto(require('node:url').pathToFileURL(target).href);
  expect(await sheet.evaluate(()=>document.contentType)).toBe('text/html');
  for(const marker of markers)await expect(sheet.locator('body')).toContainText(marker);
  await expect(sheet.locator('body')).not.toContainText(excluded);
  await sheet.emulateMedia({media:'print'});
  for(const [format,width,height] of [['A4',595,842],['Letter',612,792]]){
   const pdf=await sheet.pdf({format,printBackground:true});
   const bytes=pdf.toString('latin1');
   expect(bytes.startsWith('%PDF-')).toBe(true);
   expect(pdf.length).toBeGreaterThan(3000);
   expect((bytes.match(/\/Type\s*\/Page\b/g)||[]).length).toBeGreaterThan(0);
   const box=bytes.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);
   expect(box).not.toBeNull();
   expect(Math.abs(Number(box[1])-width)).toBeLessThan(3);
   expect(Math.abs(Number(box[2])-height)).toBeLessThan(3);
   assertPdfText(pdf,markers,excluded);
   recordPdfVisual(pdf,filename,format);
   console.log('PREMIUM_PDF_TEXT_PASS '+filename+' '+format);
  }
  expect(outbound).toEqual([]);
 }finally{await context.close()}
}

test.describe.configure({timeout:60_000});
for(const item of cases)for(const lang of ['de','en']){
 test(item.tool+' real owner page · '+lang,async({page,browser},testInfo)=>{
  await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
  await isolated(page,true,true,item.state,{premium:item.tool});
  await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  await page.goto(origin+(item.path||'/tools/'+item.tool+'/index.html')+'?lang='+lang+(item.query||''));
  await expect.poll(()=>page.evaluate(key=>Boolean(window[key]?.('ui-fixture-user')),item.key)).toBe(true);
  expect(await page.evaluate(key=>window[key]('other-account'),item.key)).toBeNull();
  const pass=page.locator('[data-pass]');
  const opener=page.locator('.b3-settings-trigger:visible,.ty-tool-hero-settings:visible').first();
  if(item.tool!=='wishes')await opener.click();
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
  else await expect(scope.getByRole('option',{name:item.expected,exact:true})).toHaveCount(item.tool==='housemates'?2:1);
  for(const width of widths){
   await page.setViewportSize({width,height:900});
   await expect(scope).toBeVisible();
   expect(await scope.evaluate(el=>el.scrollWidth<=el.clientWidth+2)).toBe(true);
   const bounds=await scope.boundingBox();expect(bounds.x).toBeGreaterThanOrEqual(0);
   expect(bounds.x+bounds.width).toBeLessThanOrEqual(width+1);
   if([320,1440].includes(width))await page.screenshot({path:testInfo.outputPath(item.tool+'-'+lang+'-'+width+'.png')});
  }
  if(item.tool==='baking'){
   const factor=await page.evaluate(()=>{
    for(const [id,value] of Object.entries({'orig-shape':'round','orig-d':'20','target-shape':'round','target-d':'24','combinator-mode':'single'}))
     document.getElementById(id).value=value;
    document.getElementById('keep-recipe-amount').checked=false;
    window.calculateAll();
    return document.getElementById('res-factor').textContent;
   });
   expect(factor.replace(',','.')).toContain('1.44');
   for(const [i,value] of ['20 cm','35','175','24 cm','40','180'].entries())await scope.locator('fieldset input').nth(i).fill(value);
   await scope.locator('select').last().selectOption('minutes');
   await scope.getByText(lang==='en'?'Compare pan and fill height':'Form und Teighöhe vergleichen',{exact:true}).click();
   await scope.getByRole('checkbox',{name:lang==='en'?'Include comparison in trial card':'Vergleich in Versuchskarte aufnehmen',exact:true}).check();
   await scope.getByRole('combobox',{name:lang==='en'?'Unit for both pans':'Maßeinheit beider Formen',exact:true}).selectOption('cm');
   const first=scope.locator('[data-pan-geometry="1"] input'),second=scope.locator('[data-pan-geometry="2"] input');
   await first.nth(0).fill('20');await first.nth(2).fill('4');
   await second.nth(0).fill('24');await second.nth(2).fill('4');
   await expect(scope.getByText(lang==='en'?'Geometric quantity factor: × 1.44':'Geometrischer Mengenfaktor: × 1,44',{exact:false})).toBeVisible();
   await page.setViewportSize({width:320,height:900});
   expect(await scope.evaluate(el=>el.scrollWidth<=el.clientWidth+2)).toBe(true);
   const [card]=await Promise.all([page.waitForEvent('download'),scope.getByRole('button',{name:lang==='en'?'Download trial card':'Versuchskarte herunterladen',exact:true}).click()]);
   const html=require('node:fs').readFileSync(await card.path(),'utf8');
   expect(html).toMatch(lang==='en'?/Geometric quantity factor: × 1.44/:/Geometrischer Mengenfaktor: × 1,44/);
   expect(html).not.toContain('PRIVATE-RECIPE');
   await assertOfflinePrint(browser,card,testInfo,'baking-trial-'+lang+'.html',[lang==='en'?'Geometric quantity factor: × 1.44':'Geometrischer Mengenfaktor: × 1,44'],/PRIVATE-RECIPE/);

  }
  if(item.tool==='moving'){
   await scope.getByRole('combobox').selectOption({label:item.expected});
   await expect(scope.getByText(lang==='en'?'Preview of box numbers: 2':'Vorschau der Nummern: 2',{exact:true})).toBeVisible();
   const [file]=await Promise.all([page.waitForEvent('download'),scope.getByRole('button',{name:lang==='en'?'Download helper list':'Helferliste herunterladen',exact:true}).click()]);
   const html=require('node:fs').readFileSync(await file.path(),'utf8');
   expect(html).toMatch(lang==='de'?/Kiste 2/:/Box 2/);
   expect(html).not.toMatch(/PRIVATE BOX|Fixture move|Fixture kitchen|Level B|Kiste 7|Box 7/);
   const before=await page.evaluate(()=>JSON.stringify(window.toolyaMovingPremiumSnapshot('ui-fixture-user')));
   await page.setViewportSize({width:320,height:900});
   const number=scope.getByLabel(lang==='en'?'Box number':'Kistennummer',{exact:true});
   await number.fill('02');await number.press('Enter');
   await scope.getByRole('button',{name:lang==='en'?'Explicitly confirm receipt':'Empfang ausdrücklich bestätigen',exact:true}).click();
   const [report]=await Promise.all([page.waitForEvent('download'),scope.getByRole('button',{name:lang==='en'?'Download personal arrival report':'Persönliches Ankunftsprotokoll herunterladen',exact:true}).click()]);
   const reportHtml=require('node:fs').readFileSync(await report.path(),'utf8');
   expect(reportHtml).toMatch(lang==='en'?/Receipt explicitly confirmed in this session/:/Empfang in dieser Sitzung ausdrücklich bestätigt/);
   expect(reportHtml).toMatch(lang==='en'?/Box 2 · Checked/:/Kiste 2 · Geprüft/);
   expect(reportHtml).not.toMatch(/PRIVATE BOX|Fixture move|Fixture kitchen|Level B|Kiste 7|Box 7/);
   expect(await page.evaluate(()=>JSON.stringify(window.toolyaMovingPremiumSnapshot('ui-fixture-user')))).toBe(before);
   expect(await scope.evaluate(el=>el.scrollWidth<=el.clientWidth+2)).toBe(true);
  }
  if(item.tool==='housemates'){
   const before=await page.evaluate(()=>JSON.stringify(window.toolyaHousematesPremiumSnapshot('ui-fixture-user')));
   await scope.getByRole('combobox').nth(0).selectOption('11');
   await scope.getByRole('combobox').nth(1).selectOption('12');
   await scope.getByRole('button').last().click();
   await expect(scope.getByText('Fixture bins: Kim → Kai',{exact:true})).toBeVisible();
   await scope.getByText(/Zeitaufwand vergleichen|Compare time commitments/).click();
   await scope.getByLabel(/Minuten für Aufgabe 1|Minutes for task 1/).fill('60');
   await scope.getByLabel(/Minuten für Aufgabe 2|Minutes for task 2/).fill('15');
   await scope.getByLabel(/Anzahl im nächsten Monat · Aufgabe 1|Occurrences next month · task 1/).fill('4');
   await scope.getByLabel(/Anzahl im nächsten Monat · Aufgabe 2|Occurrences next month · task 2/).fill('4');
   await scope.getByRole('button').last().click();
   await expect(scope.locator('[data-month-preview]')).toContainText('Kim · -180 min');
   await expect(scope.locator('[data-month-preview]')).toContainText('Kai · +180 min');
   await page.setViewportSize({width:320,height:900});
   expect(await scope.evaluate(el=>el.scrollWidth<=el.clientWidth+2)).toBe(true);

   expect(await page.evaluate(()=>JSON.stringify(window.toolyaHousematesPremiumSnapshot('ui-fixture-user')))).toBe(before);
   await pass.getByRole('button',{name:lang==='en'?'Split a bill when roommates move':'Rechnung nach Ein- und Auszug aufteilen',exact:true}).click();
   await scope.locator('input[type=month]').fill('2026-11');
   await scope.getByRole('textbox',{name:lang==='en'?'Bill amount (€)':'Rechnungsbetrag (€)',exact:true}).fill('300');
   await scope.getByRole('spinbutton',{name:lang==='en'?'From day Kai Test':'Ab Tag Kai Test',exact:true}).fill('16');
   await scope.getByRole('button').last().click();
   await expect(scope.getByRole('listitem').nth(0)).toContainText(lang==='en'?'225.00':'225,00');
   await expect(scope.getByRole('listitem').nth(1)).toContainText(lang==='en'?'75.00':'75,00');
   expect(await page.evaluate(()=>JSON.stringify(window.toolyaHousematesPremiumSnapshot('ui-fixture-user')))).toBe(before);
  }
  if(item.tool==='wishes'){
   await scope.getByRole('textbox').nth(0).fill('40');
   await scope.getByRole('textbox').nth(1).fill('10,45');
   await scope.getByRole('button').last().click();
   await expect(scope.getByRole('status')).toContainText(lang==='en'?'€29.55':'29,55');
   await scope.locator('summary').click();
   await scope.getByRole('textbox',{name:lang==='en'?'Total shipping (€)':'Versand insgesamt (€)',exact:true}).fill('2');
   const unknown=scope.getByRole('spinbutton',{name:lang==='en'?'Gifts without a known price':'Geschenke ohne bekannten Preis',exact:true});
   const group=scope.getByRole('spinbutton',{name:lang==='en'?'People sharing the cost':'Personen, die sich Kosten teilen',exact:true});
   await unknown.fill('1');await group.fill('3');
   await scope.getByRole('button').last().click();
   await expect(scope.getByRole('status')).toContainText(lang==='en'?'the average remaining cap is €27.55':'im Schnitt höchstens 27,55');
   await expect(scope.getByRole('status')).not.toContainText(lang==='en'?'Per person:':'Pro Person:');
   await unknown.fill('0');
   await scope.getByRole('button').last().click();
   await expect(scope.getByRole('status')).toContainText(lang==='en'?'Per person: €4.15':'Pro Person: 4,15');
   await scope.getByRole('spinbutton',{name:lang==='en'?'Quantity for gift 1':'Anzahl für Geschenk 1',exact:true}).fill('2');
   const savePlan=scope.getByRole('button',{name:lang==='en'?'Download anonymous gift plan':'Anonymen Geschenkplan herunterladen',exact:true});
   await expect(savePlan).toBeDisabled();
   await scope.getByRole('button').last().click();
   await expect(scope.getByRole('status')).toContainText(lang==='en'?'€22.90':'22,90');
   await page.setViewportSize({width:320,height:900});
   expect(await scope.evaluate(el=>el.scrollWidth<=el.clientWidth+2)).toBe(true);
   const [giftFile]=await Promise.all([page.waitForEvent('download'),savePlan.click()]);
   const html=require('node:fs').readFileSync(await giftFile.path(),'utf8');
   expect(html).toMatch(/<td>2<\/td>/);expect(html).not.toContain('Fixture birthday list');

  }
  if(item.tool==='meters'){
   await scope.getByText(/Check an invoice against payments|Rechnung mit Belegen abgleichen/,{exact:true}).click();
   await scope.getByLabel(/Billing period from|Rechnung von/).fill('2026-01-01');
   await scope.getByLabel(/Billing period to|Rechnung bis/).fill('2026-01-31');
   await scope.getByLabel(/Billed consumption|Abgerechnete Verbrauchsmenge/).fill('100');
   await scope.getByLabel(/Billed unit rate|Abgerechneter Arbeitspreis/).fill('0,30');
   await scope.getByLabel(/Standing charge for billing period|Grundpreis im Rechnungszeitraum/).fill('10');
   await scope.getByLabel(/Receipt label 1|Belegkürzel 1/).fill('A1');
   await scope.getByLabel(/Paid amount .* 1|Gezahlter Betrag .* 1/).fill('35');
   await scope.getByRole('button',{name:lang==='en'?'Check invoice':'Rechnung abgleichen',exact:true}).click();
   await expect(scope.getByText(lang==='en'?/Billing period: 31 days.*Still due €5.00/:/Rechnungszeitraum: 31 Tage.*Noch offen 5,00/)).toBeVisible();
   await page.setViewportSize({width:320,height:900});
   expect(await scope.evaluate(el=>el.scrollWidth<=el.clientWidth+2)).toBe(true);
  }
  if(item.tool==='car'){
   await scope.getByText(/When does switching|Ab welcher Strecke/).click();
   const costs=scope.locator('details:has(>summary:text-matches("When does switching|Ab welcher Strecke")) input');
   for(const [i,v] of ['200','0,20','300','0.10','1000'].entries())await costs.nth(i).fill(v);
   await scope.getByRole('button',{name:/Calculate distance|Strecke berechnen/}).click();
   await expect(scope.getByText(lang==='en'?/At your distance: keep .*400.00.*replace .*400.00.*Same cost/:/Bei deiner Strecke: Behalten .*400,00.*Ersetzen .*400,00.*Gleich teuer/)).toBeVisible();
   await page.setViewportSize({width:320,height:900});
   expect(await scope.evaluate(el=>el.scrollWidth<=el.clientWidth+2)).toBe(true);
  }
  if(item.tool==='plants'){
   await scope.locator('input[type=date]').nth(0).fill('2026-12-01');
   await scope.locator('input[type=date]').nth(1).fill('2026-12-31');
   await scope.getByRole('checkbox',{name:item.expected,exact:true}).check();
   await scope.getByRole('textbox',{name:/Name on checklist|Name auf der Liste/}).fill('Blue pot');
   await scope.getByRole('combobox',{name:/Assigned to|Zuständig für/}).selectOption('B');
   await scope.getByRole('combobox',{name:/Download checklist for|Liste herunterladen für/}).selectOption('B');
   await page.setViewportSize({width:320,height:900});
   expect(await scope.evaluate(el=>el.scrollWidth<=el.clientWidth+2)).toBe(true);
   const [file]=await Promise.all([page.waitForEvent('download'),scope.getByRole('button',{name:/Download watering checklist|Gießliste herunterladen/}).click()]);
   expect(file.suggestedFilename()).toMatch(/-B[.]html$/);
   const html=require('node:fs').readFileSync(await file.path(),'utf8');
   expect(html).toContain('Blue pot');expect(html).not.toContain('Fixture fern');expect(html).toContain('value="moist"');
  }
  if(item.tool==='loans'){
   await scope.getByRole('textbox').first().fill('Cable');
   await scope.getByLabel(/Return status|Rückgabestand/).selectOption('missing');
   await scope.getByText(/Check missing parts during a move|Fehlteile beim Umzug prüfen/).click();
   await page.setViewportSize({width:320,height:900});
   expect(await scope.evaluate(el=>el.scrollWidth<=el.clientWidth+2)).toBe(true);
   const [file]=await Promise.all([page.waitForEvent('download'),scope.getByRole('button',{name:/Save missing parts for the move|Fehlteile für den Umzug speichern/}).click()]);
   const transfer=JSON.parse(require('node:fs').readFileSync(await file.path(),'utf8'));
   expect(transfer.names).toEqual(['Cable']);expect(transfer.format).toBe('toolya-missing-parts-v2');
   await scope.getByLabel(/Open found-parts report from moving|Fundmeldung aus der Umzugshilfe öffnen/).setInputFiles({
    name:'found.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'toolya-found-parts-v1',reference:transfer.reference,found:[0]}))});
   await expect(scope.getByLabel(/Return status|Rückgabestand/)).toHaveValue('missing');
   await scope.getByRole('checkbox',{name:/Cable/}).check();
   await scope.getByRole('button',{name:/Confirm selected parts actually returned|Ausgewählte Teile als tatsächlich zurückgegeben bestätigen/}).click();
   await expect(scope.getByLabel(/Return status|Rückgabestand/)).toHaveValue('returned');
   await scope.getByRole('button',{name:/Undo last return confirmation|Letzte Rückgabebestätigung zurücknehmen/}).click();
   await expect(scope.getByLabel(/Return status|Rückgabestand/)).toHaveValue('missing');
  }
  if(item.tool==='parking'){
   await scope.getByLabel(/Entrance or starting point|Eingang oder Startpunkt/).fill('West');
   await scope.getByLabel(/Up to 8 landmarks|Bis zu 8 Wegmarken/).fill('Lift\nDoor\nShop');
   await scope.getByRole('checkbox').check();
   await scope.getByText(/Your own landmark photos|Eigene Wegmarkenfotos/).click();
   await scope.getByRole('combobox',{name:/Photo belongs to|Foto gehört zu/}).selectOption('1');
   const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=2;c.height=2;c.getContext('2d').fillRect(0,0,2,2);return c.toDataURL('image/png').split(',')[1];});
   await scope.getByLabel(/Choose your own photo|Eigenes Foto auswählen/).setInputFiles({name:'private.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
   await scope.getByRole('button',{name:/Include this reviewed photo|Dieses geprüfte Foto übernehmen/}).click();
   await page.setViewportSize({width:320,height:900});
   expect(await scope.evaluate(el=>el.scrollWidth<=el.clientWidth+2)).toBe(true);
   const [file]=await Promise.all([page.waitForEvent('download'),scope.getByRole('button',{name:/Download return card|Rückwegkarte herunterladen/}).click()]);
   const html=require('node:fs').readFileSync(await file.path(),'utf8');
   expect(html).toMatch(/Shop<img /);expect(html).not.toContain('private.png');expect(html).not.toContain('Fixture garage');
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
for(const lang of ['de','en'])test('expired pass keeps the real vehicle records and export available · '+lang,async({page})=>{
 const car=cases.find(x=>x.tool==='car');
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await isolated(page,true,true,car.state,{premium:car.tool});
 await page.goto(origin+'/tools/car/index.html?lang='+lang);
 await expect(page.getByText('Fixture hatchback',{exact:true}).first()).toBeVisible();
 await page.evaluate(()=>{window.__toolyaMock.paid=false});
 await page.locator('.b3-settings-trigger:visible,.ty-tool-hero-settings:visible').first().click();
 const pass=page.locator('[data-pass]');
 await pass.locator(':scope > summary').click();
 await expect(pass.getByText('Basic',{exact:true})).toBeVisible();
 await expect(pass.locator('.ty-premium-benefit')).toContainText(lang==='en'?'repair or replace':'Reparieren oder Ersetzen');
 await expect(pass.getByRole('link')).toHaveCount(0);
 await expect(pass.getByRole('button',{name:car.title[lang==='en'?1:0],exact:true})).toHaveCount(0);
 const backup=page.locator('button[onclick="exportBackup()"]').first();
 const disclosure=backup.locator('xpath=ancestor::details[1]');
 if(await disclosure.count() && await disclosure.getAttribute('open')===null)await disclosure.locator(':scope > summary').click();
 await expect(backup).toBeVisible();
 const [file]=await Promise.all([page.waitForEvent('download'),backup.click()]);
 const content=JSON.parse(require('node:fs').readFileSync(await file.path(),'utf8'));
 expect(content.cars[0].name).toBe('Fixture hatchback');
 expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([]);
});

for(const lang of ['de','en'])test('expired pass keeps the real meter records and backup available · '+lang,async({page})=>{
 const meters=cases.find(x=>x.tool==='meters');
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await isolated(page,true,true,meters.state,{premium:meters.tool});
 await page.goto(origin+'/tools/meters/index.html?lang='+lang);
 await expect.poll(()=>page.evaluate(()=>Boolean(window.toolyaMetersPremiumSnapshot?.('ui-fixture-user')))).toBe(true);
 await page.evaluate(()=>{window.__toolyaMock.paid=false});
 await page.locator('.b3-settings-trigger:visible,.ty-tool-hero-settings:visible').first().click();
 const pass=page.locator('[data-pass]');
 await pass.locator(':scope > summary').click();
 await expect(pass.getByText('Basic',{exact:true})).toBeVisible();
 await expect(pass.getByRole('button',{name:meters.title[lang==='en'?1:0],exact:true})).toHaveCount(0);
 const backup=page.locator('button[onclick="exportBackup()"]').first();
 const disclosure=backup.locator('xpath=ancestor::details[1]');
 if(await disclosure.count() && await disclosure.getAttribute('open')===null)await disclosure.locator(':scope > summary').click();
 await expect(backup).toBeVisible();
 const [file]=await Promise.all([page.waitForEvent('download'),backup.click()]);
 expect(file.suggestedFilename()).toMatch(lang==='en'?/^energy-backup-/:/^energie-backup-/);
 const content=JSON.parse(require('node:fs').readFileSync(await file.path(),'utf8'));
 expect(content.readings.map(({name,value})=>({name,value}))).toEqual([
  {name:'Fixture meter',value:1000},{name:'Fixture meter',value:1500}
 ]);
 expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([]);
});

test('WG does not hydrate the previous account after a switch during cloud read',async({page})=>{
 const wg=cases.find(x=>x.tool==='housemates');
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await isolated(page,true,true,wg.state,{premium:wg.tool,switchWgOnRead:true});
 await page.goto(origin+'/tools/housemates/index.html?lang=de'+wg.query);
 await expect.poll(()=>page.evaluate(()=>window.__toolyaMock?.wgReads??0)).toBeGreaterThan(0);
 await expect.poll(()=>page.evaluate(()=>Boolean(document.querySelector('#receiptForm')?.offsetWidth))).toBe(false);
 expect(await page.evaluate(()=>window.toolyaHousematesPremiumSnapshot('ui-fixture-user'))).toBeNull();
 expect(await page.evaluate(()=>localStorage.getItem('wg_cleaning'))).toBeNull();
 expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([]);
});

for(const lang of ['de','en'])test('pet sitter file stays offline and contains only selected routine · '+lang,async({page,browser},testInfo)=>{
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 const date=new Date(Date.now()-86400000).toISOString().slice(0,10);
 const pet={pets:[{id:1,name:'Fixture cat',species:'Katze',chip:'PRIVATE CHIP'},{id:2,name:'Fixture dog',chip:'PRIVATE OTHER'}],
   meds:[{id:1,petId:1,name:'PRIVATE DRUG',stock:'2 boxes'}],events:[
    {id:11,petId:1,title:'PRIVATE JOURNAL TITLE',type:'Tagebuch',date,cost:30,photo:'PRIVATE PHOTO'},
    {id:12,petId:1,title:'PRIVATE TREATMENT',type:'Medikament',date,cost:20}
   ]};
 await isolated(page,true,true,pet,{premium:'pet-health'});
 await page.setViewportSize({width:320,height:900});
 await page.goto(origin+'/tools/pet-health/index.html?lang='+lang);
 await expect.poll(()=>page.evaluate(()=>Boolean(window.toolyaPetPremiumSnapshot?.('ui-fixture-user')))).toBe(true);
 await page.locator('.b3-settings-trigger:visible,.ty-tool-hero-settings:visible').first().click();
 const pass=page.locator('[data-pass]');
 await pass.locator(':scope > summary').click();
 await pass.getByRole('button',{name:lang==='de'?'Betreuung für den Urlaub':'Prepare a pet sitter checklist',exact:true}).click();
 const scope=pass.locator('[data-premium-preview]');
 await expect(scope.getByRole('option',{name:/PRIVATE JOURNAL TITLE/})).toHaveCount(1);
 await expect(scope.getByRole('option',{name:/PRIVATE TREATMENT/})).toHaveCount(0);
 const share=scope.getByRole('textbox',{name:lang==='de'?'Eigener kurzer Hinweis für die Vertretung':'Your short note for the sitter',exact:true});
 await expect(share).toHaveCount(0);
 await scope.getByRole('checkbox',{name:lang==='de'?'Wasser prüfen':'Check water',exact:true}).check();
 await scope.getByRole('combobox').nth(1).selectOption('11');
 await share.fill('Blue bowl');
 const [file]=await Promise.all([page.waitForEvent('download'),scope.getByRole('button').last().click()]);
 const html=require('node:fs').readFileSync(await file.path(),'utf8');
 expect(html).toMatch(/Fixture cat/);expect(html).toMatch(/Blue bowl/);expect(html).not.toMatch(/PRIVATE|Fixture dog/);
 const offline=await browser.newPage({offline:true});
 const output=testInfo.outputPath('care-checklist.html');
 await file.saveAs(output);
 await offline.goto(require('node:url').pathToFileURL(output).href);
 await offline.getByRole('checkbox',{name:lang==='de'?'Wasser prüfen':'Check water',exact:true}).check();
 await offline.close();
 await assertOfflinePrint(browser,file,testInfo,'pet-care-'+lang+'.html',['Fixture cat','Blue bowl'],/PRIVATE|Fixture dog/);
 await scope.getByText(/Aufgaben zuordnen und ersten Tag prüfen|Assign tasks and check the first day/).click();
 const firstDay=scope.getByRole('checkbox',{name:/Am ersten Tag bereits erledigt|Already done on the first day/});
 await firstDay.check();
 await scope.getByRole('combobox',{name:/Zuständig|Responsible/}).selectOption('A');
 const [handover]=await Promise.all([page.waitForEvent('download'),scope.getByRole('button').last().click()]);
 const done=require('node:fs').readFileSync(await handover.path(),'utf8');
 expect(done).toMatch(/bereits erledigt|already done/);
 expect(done).not.toMatch(/PRIVATE|type="checkbox"/);
 await assertOfflinePrint(browser,handover,testInfo,'pet-first-day-'+lang+'.html',[lang==='de'?'bereits erledigt':'already done'],/PRIVATE/);
 await scope.getByText(/Gemeinsame Liste für mehrere Tiere|Shared checklist for several pets/).click();
 const remember=scope.getByRole('button',{name:/Tier in gemeinsame Liste übernehmen|Add pet to shared checklist/});
 const shared=scope.getByRole('button',{name:/Gemeinsame Liste herunterladen|Download shared checklist/});
 await expect(shared).toBeDisabled();
 await remember.click();await remember.click(); // same pet replaces instead of duplicating
 await expect(scope.getByText(/Tiere: 1 · 1\/1 erledigt|Pets: 1 · 1\/1 done/)).toBeVisible();
 await scope.getByRole('combobox',{name:lang==='de'?'Haustier':'Pet',exact:true}).selectOption('2');
 await expect(scope.getByRole('checkbox',{name:lang==='de'?'Wasser prüfen':'Check water',exact:true})).not.toBeChecked();
 await expect(firstDay).toHaveCount(0);
 await expect(share).toHaveCount(0);
 await scope.getByRole('checkbox',{name:lang==='de'?'Wasser prüfen':'Check water',exact:true}).check();
 await scope.getByRole('checkbox',{name:lang==='de'?'Gewohntes Futter geben':'Serve the usual food',exact:true}).check();
 await scope.getByRole('combobox',{name:/Zuständig|Responsible/}).nth(0).selectOption('B');
 await scope.getByRole('combobox',{name:/Zuständig|Responsible/}).nth(1).selectOption('open');
 await remember.click();
 await expect(scope.getByText(/Tiere: 2 · 1\/3 erledigt · Offene Zuständigkeiten: 1|Pets: 2 · 1\/3 done · Open assignments: 1/)).toBeVisible();
 const [combined]=await Promise.all([page.waitForEvent('download'),shared.click()]);
 const combinedHtml=require('node:fs').readFileSync(await combined.path(),'utf8');
 expect(combinedHtml).toMatch(/Fixture cat/);
 expect(combinedHtml).toMatch(/Fixture dog/);
 expect(combinedHtml).not.toMatch(/PRIVATE/);
 const combinedPage=await browser.newPage({offline:true});
 const combinedPath=testInfo.outputPath('shared-care-checklist.html');
 await combined.saveAs(combinedPath);
 await combinedPage.goto(require('node:url').pathToFileURL(combinedPath).href);
 await expect(combinedPage.getByText(/Zuständigkeit klären|Confirm who will do this/)).toHaveCount(1);
 await combinedPage.getByRole('checkbox',{name:/Person B|Sitter B/}).check();
 await combinedPage.close();
 await assertOfflinePrint(browser,combined,testInfo,'pet-shared-'+lang+'.html',['Fixture cat','Fixture dog'],/PRIVATE/);
 await scope.getByRole('button',{name:/Entfernen · Fixture dog|Remove · Fixture dog/}).click();
 await expect(scope.getByText(/Tiere: 1 · 1\/1 erledigt|Pets: 1 · 1\/1 done/)).toBeVisible();
 expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([]);
});

for(const lang of ['de','en'])test('Basic pet diary shows only recorded follow-ups · '+lang,async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await isolated(page,true,true,{pets:[{id:1,name:'Fixture cat',species:'Katze'}],meds:[],events:[
  {id:11,petId:1,type:'Entwurmung',date:'2026-11-18',title:'Fixture without an appointment'},
  {id:12,petId:1,type:'Entwurmung',date:'2026-11-22',title:'Fixture with an appointment',followUpDate:'2027-01-19'}
 ]});
 await page.goto(origin+'/tools/pet-health/index.html?lang='+lang);
 const list=page.locator('#deadlinesList');
 await expect(list.getByText(lang==='en'?'No follow-up recorded.':'Kein Folgetermin eingetragen.',{exact:true})).toBeVisible();
 await expect(list.getByText(lang==='en'?'Agreed follow-up: 19 Jan 2027':'Vereinbarter Folgetermin: 19.01.2027',{exact:true})).toBeVisible();
 await expect(list).not.toContainText(/Next deworming|Nächste Entwurmung/);
 await page.locator('#eventType').selectOption('Entwurmung');
 const input=page.locator('#eventFollowUpDate');
 await expect(input).toBeVisible();
 await input.fill('2027-02-01');
 await page.locator('#eventPetSelect').selectOption('1');
 await page.locator('#eventDate').fill('2026-12-10');
 await page.locator('#eventTitle').fill('Fixture saved date');
 await page.locator('button[onclick="saveEvent()"]').click();
 await expect.poll(()=>page.evaluate(()=>window.__toolyaMock.writes.at(-1)?.p_data.events.at(-1)?.followUpDate)).toBe('2027-02-01');
 await expect(input).toHaveValue('');
});

for(const tool of ['moving','pet-health'])for(const lang of ['de','en'])test('Basic backup after Premium ends · '+tool+' '+lang,async({page})=>{
 const row=cases.find(x=>x.tool===tool);
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await isolated(page,true,true,row.state,{premium:tool});
 await page.goto(origin+(row.path||'/tools/'+tool+'/index.html')+'?lang='+lang+(row.query||''));
 await expect.poll(()=>page.evaluate(k=>Boolean(window[k]?.('ui-fixture-user')),row.key)).toBe(true);
 await page.evaluate(()=>{window.__toolyaMock.paid=false});
 await page.locator('.b3-settings-trigger:visible,.ty-tool-hero-settings:visible').first().click();
 const pass=page.locator('[data-pass]');
 await pass.locator(':scope > summary').click();
 await expect(pass.getByText('Basic',{exact:true})).toBeVisible();
 const backup=page.locator('button[onclick="exportBackup()"]').first();
 const disclosure=backup.locator('xpath=ancestor::details[1]');
 if(await disclosure.count() && await disclosure.getAttribute('open')===null)await disclosure.locator(':scope > summary').click();
 await expect(backup).toBeVisible();
 const [file]=await Promise.all([page.waitForEvent('download'),backup.click()]);
 const content=JSON.parse(require('node:fs').readFileSync(await file.path(),'utf8'));
 if(tool==='moving'){
  expect(content.boxes.map(box=>box.name)).toEqual(expect.arrayContaining(['PRIVATE BOX','OTHER BOX']));
  expect(content.moving.projects.map(project=>project.name)).toContain('Fixture move');
 }else{
  expect(content.pets.map(pet=>pet.name)).toContain('Fixture cat');
  expect(content.meds).toEqual([]);
  await page.evaluate(()=>{window.__backupAlerts=[];window.alert=msg=>window.__backupAlerts.push(msg);window.confirm=()=>{throw Error('Invalid backup reached confirmation');};});
  const restore=page.locator('input[onchange="importBackup(event)"]');
  for(const meds of [{invalid:true},[null]]){
   await restore.setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...content,meds}))});
  }
  await expect.poll(()=>page.evaluate(()=>window.__backupAlerts)).toEqual(Array(2).fill(lang==='en'?'Invalid backup format.':'Ungültiges Backup-Format.'));
 }
 expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([]);
});

// Keep the full existing Basic records when the same authenticated account loses access.
for(const [tool,marker] of [['plants','Fixture fern'],['loans','Fixture drill'],['parking','Fixture garage'],['baking','Fixture lemon cake']])for(const lang of ['de','en'])test('existing Basic records survive Premium loss · '+tool+' '+lang,async({page})=>{
 const item=cases.find(x=>x.tool===tool);
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await isolated(page,true,true,item.state,{premium:tool});
 await page.goto(origin+'/tools/'+tool+'/index.html?lang='+lang);
 await expect.poll(()=>page.evaluate(k=>Boolean(window[k]?.('ui-fixture-user')),item.key)).toBe(true);
 const snapshot=()=>page.evaluate(t=>t==='baking'?window.getRecipes():window.getData(),tool);
 const before=await snapshot();
 expect(JSON.stringify(before)).toContain(marker);
 await page.locator('.b3-settings-trigger:visible,.ty-tool-hero-settings:visible').first().click();
 const pass=page.locator('[data-pass]');
 const summary=pass.locator(':scope > summary');
 const launch=pass.getByRole('button',{name:item.title[Number(lang==='en')],exact:true});
 await summary.click();
 await expect(pass.getByText(lang==='en'?'Lifetime access':'Dauerzugang',{exact:true})).toBeVisible();
 await expect(launch).toBeVisible();
 await summary.click();
 await expect(pass).toHaveJSProperty('open',false);
 await page.evaluate(()=>{window.__toolyaMock.paid=false});
 await summary.click();
 await expect(pass.getByText('Basic',{exact:true})).toBeVisible();
 await expect(launch).toHaveCount(0);
 await expect(pass.getByRole('button',{name:/ · ZIP$/})).toHaveCount(0);
 expect(await snapshot()).toEqual(before);
 expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([]);
});

// Real Basic owner screens: verify their records, not just the Premium summaries.
for(const lang of ['de','en'])test('WG full Basic cache survives Premium loss · '+lang,async({page})=>{
 const item=cases.find(x=>x.tool==='housemates');
 const state=structuredClone(item.state);
 const payload=state.__wg.payload;
 payload.data=[{id:21,title:'Fixture groceries',store:'Fixture market',date:'2026-12-10',price:24,category:'Haushalt',payer:'Kim Test',entryType:'ausgabe',splitWith:['Kim Test','Kai Test'],isFixkosten:false,isTax:false}];
 payload.notes=[{id:22,title:'Fixture note',content:'Fixture private note',author:'Kim Test',color:'yellow',pinned:false,date:'2026-12-10'}];
 payload.shopping=[{id:23,title:'Fixture milk'}];
 payload.infoboard={wifi:'Fixture network',landlord:'Fixture owner',caretaker:'Fixture caretaker',trash:'Friday'};
 const fields={flatmates:'wg_flatmates',notes:'wg_notes',data:'wg_kassenbon_data',budgets:'wg_budgetbuch_budgets',goals:'wg_budgetbuch_goals',events:'wg_events',inventory:'wg_inventory',diets:'wg_diets',cleaning:'wg_cleaning',shopping:'wg_shopping',cooking:'wg_cooking',contracts:'wg_contracts',infoboard:'wg_infoboard'};
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await isolated(page,true,true,state,{premium:item.tool});
 await page.goto(origin+'/tools/housemates/index.html?lang='+lang+item.query);
 await expect.poll(()=>page.evaluate(k=>Boolean(window[k]?.('ui-fixture-user')),item.key)).toBe(true);
 const snapshot=()=>page.evaluate(fields=>Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,JSON.parse(localStorage.getItem(v))])),fields);
 const before=await snapshot();
 expect(before).toEqual(payload);
 await page.locator('.b3-settings-trigger:visible,.ty-tool-hero-settings:visible').first().click();
 const pass=page.locator('[data-pass]'),summary=pass.locator(':scope > summary');
 await summary.click();
 await expect(pass.getByText(lang==='en'?'Lifetime access':'Dauerzugang',{exact:true})).toBeVisible();
 const launch=pass.getByRole('button',{name:item.title[Number(lang==='en')],exact:true});
 await expect(launch).toBeVisible();
 await summary.click();await expect(pass).toHaveJSProperty('open',false);
 await page.evaluate(()=>{window.__toolyaMock.paid=false});
 await summary.click();
 await expect(pass.getByText('Basic',{exact:true})).toBeVisible();
 await expect(launch).toHaveCount(0);
 await expect(pass.getByRole('button',{name:/ · ZIP$/})).toHaveCount(0);
 expect(await snapshot()).toEqual(before);
 expect(await page.evaluate(k=>window[k]('ui-fixture-user'),item.key)).not.toBeNull();
 expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([]);
});

for(const lang of ['de','en'])test('wishlist profiles lists and card links survive Premium loss · '+lang,async({page})=>{
 const item=cases.find(x=>x.tool==='wishes');
 const state=structuredClone(item.state),data=state.__wishes;
 Object.assign(data.wishlist_directory_profiles[0],{kind:'person',first_name:'Fixture',last_name:'Profile',country:'DE',managed_by_finder:false});
 Object.assign(data.wishlist_directory_lists[0],{url:'https://www.amazon.de/hz/wishlist/ls/FIXTURE123',occasion:'Fixture birthday'});
 data.wishlist_card_drafts.push({id:id(33),owner_id:'ui-fixture-user',title:'Fixture private card'});
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await isolated(page,true,true,state,{premium:item.tool});
 await page.goto(origin+item.path+'?lang='+lang);
 await expect.poll(()=>page.evaluate(k=>Boolean(window[k]?.('ui-fixture-user')),item.key)).toBe(true);
 const profiles=page.locator('#wish-profiles'),cards=page.locator('#wish-cards');
 await expect(profiles).toContainText('Fixture profile');
 await expect(profiles).toContainText('Fixture birthday list');
 const card=cards.getByRole('link',{name:'Fixture private card',exact:true});
 await expect(card).toBeVisible();
 const href=await card.getAttribute('href');
 expect(href).toContain(id(33));
 const formValues=()=>profiles.locator('form').evaluate(f=>Object.fromEntries(new FormData(f)));
 const readList=async()=>{
  await profiles.locator('.wish-managed-list button').first().click();
  const values=await formValues();
  expect(values).toMatchObject({name:'Fixture birthday list',url:data.wishlist_directory_lists[0].url,occasion:'Fixture birthday',visibility:'private',profile:id(31)});
  await profiles.locator('form .wish-edit-actions button').last().click();
  return values;
 };
 const before=await readList();
 const pass=page.locator('[data-pass]'),summary=pass.locator(':scope > summary');
 await summary.click();
 await expect(pass.getByText(lang==='en'?'Lifetime access':'Dauerzugang',{exact:true})).toBeVisible();
 const launch=pass.getByRole('button',{name:item.title[Number(lang==='en')],exact:true});
 await expect(launch).toBeVisible();
 await summary.click();await expect(pass).toHaveJSProperty('open',false);
 await page.evaluate(()=>{window.__toolyaMock.paid=false});
 await summary.click();
 await expect(pass.getByText('Basic',{exact:true})).toBeVisible();
 await expect(launch).toHaveCount(0);
 await expect(pass.getByRole('button',{name:/ · ZIP$/})).toHaveCount(0);
 await expect(profiles).toContainText('Fixture profile');
 await expect(card).toHaveAttribute('href',href);
 expect(await readList()).toEqual(before);
 expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([]);
});

for(const lang of ['de','en'])test('Basic long recipe printing '+lang,async({page})=>{
 const item=cases.find(x=>x.tool==='baking');
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await isolated(page,true,true,item.state,{premium:item.tool});
 await page.goto(origin+'/tools/baking/index.html?lang='+lang);
 await expect.poll(()=>page.evaluate(k=>Boolean(window[k]?.('ui-fixture-user')),item.key)).toBe(true);
 await page.evaluate(()=>{window.__toolyaMock.paid=false;window.__printClicked=0;window.print=()=>window.__printClicked++});
 await page.locator('.b3-settings-trigger:visible,.ty-tool-hero-settings:visible').first().click();
 await page.locator('[data-pass] > summary').click();
 await expect(page.locator('[data-pass]').getByText('Basic',{exact:true})).toBeVisible();
 await page.keyboard.press('Escape');
 await page.locator('#recipe-name').fill('Long recipe example');
 const ingredients=Array.from({length:45},(_,i)=>'100 g Ingredient '+String(i+1).padStart(2,'0'));
 await page.locator('#recipe-input').fill(ingredients.join('\n'));
 await page.locator('#unit-system').dispatchEvent('change');
 await expect(page.locator('#print-card')).toContainText('Ingredient 45');
 await page.locator('button[onclick="window.print()"]').click();
 expect(await page.evaluate(()=>window.__printClicked)).toBe(1);
 await page.emulateMedia({media:'print'});
 const card=page.locator('#print-card');
 await expect(card).toHaveCSS('max-height','none');
 await expect(card).toHaveCSS('overflow-y','visible');
 await expect(page.locator('#recipe-input')).toBeHidden();
 for(const format of ['A4','Letter']){
  const pdf=await page.pdf({format});
  assertPdfText(pdf,ingredients.map((_,i)=>'Ingredient '+String(i+1).padStart(2,'0')),null,2);
  recordPdfVisual(pdf,'basic-recipe-'+lang,format);
  console.log('BASIC_LONG_RECIPE_PDF_TEXT_PASS '+lang+' '+format);
 }
 expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([]);
});

for(const lang of ['de','en'])test('expired pass keeps household budget backups restorable from Settings · '+lang,async({page})=>{
 const en=lang==='en';
 const accounts=[{id:'fixture-account',name:'Fixture account',openingCents:123}];
 const previous={entries:[{id:58,title:'Fixture receipt',date:'2026-10-04',price:5,entryType:'ausgabe',category:'Sonstiges',accountId:accounts[0].id,photos:[]}],accounts,budgets:{Sonstiges:12},goals:[]};
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await isolated(page,true,true,previous,{premium:'budget'});
 await page.setViewportSize({width:390,height:844});
 await page.goto(origin+'/tools/budget/index.html?lang='+lang);
 await expect.poll(()=>page.evaluate(()=>typeof toolyaCloudReady!=="undefined"&&toolyaCloudReady?window.toolyaCleverBudget.snapshot().entries[0]?.id:null)).toBe(58);
 await page.evaluate(()=>{window.__toolyaMock.paid=false});
 await page.getByRole('button',{name:en?'Open settings':'Einstellungen öffnen',exact:true}).click();
 const pass=page.locator('[data-pass]');
 await pass.locator(':scope > summary').click();
 await expect(pass.getByText('Basic',{exact:true})).toBeVisible();

 const settings=page.locator('#settingsModal');
 const backup=settings.locator('button[onclick="exportBackup()"]');
 const disclosure=backup.locator('xpath=ancestor::details[1]');
 if(await disclosure.count() && await disclosure.getAttribute('open')===null)await disclosure.locator(':scope > summary').click();
 await expect(backup).toBeVisible();
 const restore=settings.getByText(en?'📤 Restore':'📤 Wiederherstellen',{exact:true});
 const [manual]=await Promise.all([page.waitForEvent('download'),backup.click()]);
 expect(manual.suggestedFilename()).toMatch(en?/^household-budget-backup-/:/^haushaltsbuch-backup-/);
 const fs=require('node:fs');
 const manualBytes=fs.readFileSync(await manual.path());
 const manualData=JSON.parse(manualBytes);
 expect(manualData.accounts).toEqual(accounts);
 expect(manualData.data).toEqual(previous.entries);
 expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([]);

 const input=settings.locator('input[onchange="importBackup(event)"]');
 const dialogs=[];
 let approval=false;
 page.on('dialog',async dialog=>{
  dialogs.push(dialog.message());
  if(dialog.type()!=='confirm'||approval)await dialog.accept(); else await dialog.dismiss();
 });
 async function load(name,buffer){
  const [picker]=await Promise.all([page.waitForEvent('filechooser',{timeout:6000}),restore.click({timeout:6000})]);
  await picker.setFiles({name,buffer,mimeType:'application/json'});
 }
 const incoming={...previous,entries:previous.entries.map(row=>({...row,price:8})),
  accounts:accounts.map(account=>({...account,openingCents:456}))};
 const priorBytes=Buffer.from(JSON.stringify(incoming));
 await load('legacy-safety.json',priorBytes);
 await expect.poll(()=>dialogs.length).toBe(1);
 expect(dialogs[0]).toContain(en?'Accounts: 1 → 1':'Konten: 1 → 1');
 expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([]);

 approval=true;
 const safetyPending=page.waitForEvent('download');
 await load('legacy-safety.json',priorBytes);
 const safety=await safetyPending;
 expect(safety.suggestedFilename()).toBe(en?'toolya-cloud-before-import-household-budget.json':'toolya-cloud-vor-import-haushaltsbuch.json');
 const safetyBytes=fs.readFileSync(await safety.path());
 expect(JSON.parse(safetyBytes)).toEqual(manualData);
 await expect.poll(()=>page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(1);
 await expect(input).toHaveValue('');
 expect(await page.evaluate(()=>window.toolyaCleverBudget.snapshot())).toMatchObject(incoming);
 expect(dialogs.slice(1,5)[2]).toBe(en?'Confirm that the cloud backup has been downloaded and stored safely.':'Bitte bestätigen, dass die Cloud-Sicherung tatsächlich heruntergeladen und sicher gespeichert wurde.');

 const success=page.getByRole('alertdialog');
 await expect(success).toContainText(en?'Backup saved in Toolya Cloud.':'Backup in Toolya Cloud gespeichert.');
 await success.getByRole('button',{name:'OK'}).click();
 const secondSafety=page.waitForEvent('download');
 await load('new-safety.json',safetyBytes);
 await secondSafety;
 await expect.poll(()=>page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(2);
 const writes=await page.evaluate(()=>window.__toolyaMock.writes);
 expect(writes[0].p_data).toMatchObject(incoming);
 expect(writes[1].p_data).toMatchObject(previous);
 await expect(input).toHaveValue('');
 expect(await page.evaluate(()=>window.toolyaCleverBudget.snapshot())).toMatchObject(previous);
});

for(const lang of ['de','en'])for(const tool of ['housemates','meters','car'])test('Basic multipage PDF downloads '+tool+' '+lang,async({page})=>{
 const en=lang==='en',item=cases.find(x=>x.tool===tool),fs=require('node:fs');
 const asset=process.env.TOOLYA_TEST_JSPDF;
 expect(asset,'Prepare the real pinned jsPDF bundle via Browser and Cloud CI').toBeTruthy();
 const names=Array.from({length:64},(_,i)=>'Record-'+String(i+1).padStart(3,'0'));
 const note=Array.from({length:95},(_,i)=>'Note-'+String(i+1).padStart(3,'0')).join(' ');
 const state=structuredClone(item.state);
 if(tool==='housemates')state.__wg.payload.data=names.map((title,i)=>({id:i+21,title:i===0?title+' '+note:title,date:'2026-12-10',price:12.5,category:'Lebensmittel',payer:'Kim Test',entryType:'ausgabe',splitWith:['Kim Test','Kai Test'],isFixkosten:false,isTax:false}));
 if(tool==='meters')state.readings=names.map((name,i)=>({id:i+1,type:i%2?'Kaltwasser':'Strom',name,location:'Haupt',date:'2026-12-10',value:i,note:i===0?note:''}));
 if(tool==='car'){
  state.cars=[{id:1,name:'Fixture vehicle',km:0,plate:'TEST-01',insurance:'Fixture policy'}];
  state.events=names.map((title,i)=>({id:i+1,carId:1,type:'Inspektion',title:i===0?title+' '+note:title,date:'2026-12-10',cost:12.5}));
 }
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 const outbound=await isolated(page,true,true,state,{premium:tool});
 let libraryLoads=0;
 await page.route('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',route=>{
  libraryLoads++;return route.fulfill({contentType:'text/javascript',path:asset});
 });
 await page.goto(origin+'/tools/'+tool+'/index.html?lang='+lang+(item.query||''));
 await expect.poll(()=>page.evaluate(k=>Boolean(window[k]?.('ui-fixture-user')),item.key)).toBe(true);
 await page.evaluate(()=>{window.__toolyaMock.paid=false});
 await page.locator('.b3-settings-trigger:visible,.ty-tool-hero-settings:visible').first().click();
 await page.locator('[data-pass] > summary').click();
 await expect(page.locator('[data-pass]').getByText('Basic',{exact:true})).toBeVisible();
 await page.keyboard.press('Escape');
 const exports=tool==='housemates'?[['exportAbrechnungPDF',en?'household-finance-report':'haushaltsbericht',[en?'Household Finance Report':'WG- & Haushaltsbuch Abrechnung',en?'Transactions: 64':'Buchungen: 64',en?'Groceries':'Lebensmittel',en?'12.50 EUR':'12,50 EUR','Kim Test']]]
  :tool==='meters'?[['exportPDF',en?'meter-readings':'zaehlerstaende',[en?'Meter readings report':'Zählerstands-Bericht',en?'Recorded readings: 64':'Erfasste Ablesungen: 64',en?'Electricity':'Strom','0 kWh',en?'Cold water':'Kaltwasser','1 m³']],['exportHandoverPDF',en?'meter-handover-report':'zaehler-uebergabeprotokoll',[en?'Property and meter handover report':'Wohnungs- & Zählerübergabe-Protokoll',en?'Signature of outgoing occupant / tenant':'Unterschrift Übergeber / Mieter',en?'Signature of incoming occupant / landlord':'Unterschrift Übernehmer / Vermieter']]]
  :[['exportPDF',en?'vehicle-maintenance-report':'kfz-wartungs-report',[en?'Vehicle and maintenance report':'KFZ- & Wartungs-Report','Fixture vehicle','TEST-01',en?'Mileage: 0':'KM: 0',en?'Inspection & service':'Inspektion',en?'Total costs: 800.00 EUR':'Gesamtkosten: 800.00 EUR']]];
 for(const [handler,filename,markers] of exports){
  // Call the existing Basic exporter as the settings action does; do not mock jsPDF or the download.
  const [delivery]=await Promise.all([page.waitForEvent('download'),page.evaluate(name=>window[name](),handler)]);
  expect(delivery.suggestedFilename()).toMatch(new RegExp('^'+filename+'(?:-\\d{4}-\\d{2}-\\d{2})?\\.pdf$'));
  const pdf=fs.readFileSync(await delivery.path());
  expect(pdf.subarray(0,5).toString()).toBe('%PDF-');
  const pages=assertPdfText(pdf,[...markers,...names,...note.split(' ')],null,2);
  // Every unique record label must appear once (no lost/duplicated rows).
  for(const name of names)expect(pages.join(' ').split(name).length-1).toBe(1);
  recordPdfVisual(pdf,'basic-'+tool+'-'+lang+'-'+handler,'A4');
  console.log('BASIC_PDF_CONTENT_PASS '+tool+' '+lang+' '+handler+' '+pages.length+' pages');
 }
 expect(libraryLoads).toBe(1);
 expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([]);
 expect(outbound.some(url=>url.includes('jspdf'))).toBe(false);
});

// Activate the actual tool language control while the settings panel is open.
// This exercises the real tool-entry -> platform -> mountPass event chain;
// programmatic click avoids closing the legacy settings overlay first.
test('open premium panel follows real parking tool locale changes',async({page})=>{
 const item=cases.find(x=>x.tool==='parking');
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await isolated(page,true,true,item.state,{premium:item.tool});
 await page.goto(origin+'/tools/parking/index.html?lang=de');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.toolyaParkingPremiumSnapshot?.('ui-fixture-user')))).toBe(true);
 await page.locator('.b3-settings-trigger:visible,.ty-tool-hero-settings:visible').first().click();
 const pass=page.locator('[data-pass]');
 await pass.locator(':scope > summary').click();
 await expect(pass.getByRole('button',{name:item.title[0],exact:true})).toBeVisible();
 for(const lang of ['en','de']){
  const button=page.locator('.ty-tool-language [data-tool-locale="'+lang+'"]').first();
  await button.evaluate(el=>el.click());
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await expect(pass.getByRole('button',{name:item.title[Number(lang==='en')],exact:true})).toBeVisible();
  await expect(pass.getByRole('button',{name:item.title[Number(lang!=='en')],exact:true})).toHaveCount(0);
 }
 console.log('PREMIUM_REAL_TOOL_LOCALE_SWITCH_PASS');
 // Keep the actual local route draft intact across language changes.
 const snapshotBefore=await page.evaluate(()=>JSON.stringify(window.toolyaParkingPremiumSnapshot('ui-fixture-user')));
 await pass.getByRole('button',{name:item.title[0],exact:true}).click();
 const scope=pass.locator('[data-premium-preview]');
 const entrance=scope.getByLabel(/Entrance or starting point|Eingang oder Startpunkt/);
 const landmarks=scope.getByLabel(/Up to 8 landmarks|Bis zu 8 Wegmarken/);
 await entrance.fill('Fixture Entrance');await landmarks.fill('Fixture Lift\nFixture Door');
 await entrance.evaluate(el=>{window.__localeOriginalInput=el});
 await page.locator('.ty-tool-language [data-tool-locale="en"]').first().evaluate(el=>el.click());
 const reset=pass.getByRole('button',{name:'Switch language and reset Premium inputs',exact:true});
 await expect(reset).toBeVisible();
 await expect(entrance).toHaveValue('Fixture Entrance');
 await expect(landmarks).toHaveValue('Fixture Lift\nFixture Door');
 expect(await entrance.evaluate(el=>el===window.__localeOriginalInput)).toBe(true);
 await page.locator('.ty-tool-language [data-tool-locale="de"]').first().evaluate(el=>el.click());
 await expect(reset).toHaveCount(0);await expect(entrance).toHaveValue('Fixture Entrance');
 await page.locator('.ty-tool-language [data-tool-locale="en"]').first().evaluate(el=>el.click());
 await reset.click();
 await expect(pass.getByRole('button',{name:item.title[1],exact:true})).toBeVisible();
 await expect(entrance).toHaveCount(0);
 expect(await page.evaluate(()=>JSON.stringify(window.toolyaParkingPremiumSnapshot('ui-fixture-user')))).toBe(snapshotBefore);
 expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([]);
 console.log('PREMIUM_REAL_TOOL_LOCALE_DRAFT_PASS');
});
