// Canonical values in the actual forms. All cloud operations use the existing
// in-memory fixture; no real user, external traffic or production storage.
const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
test.use({viewport:{width:320,height:900},serviceWorkers:'block'});
const key='toolya-measurement-system-v1';
async function open(page,tool,locale,snapshot=null){
  await isolated(page,true,false,snapshot);
  await page.addInitScript(key=>{localStorage.setItem(key,'us');localStorage.setItem('toolya.analytics.consent.v1','no')},key);
  await page.goto(origin+'/tools/'+tool+'/index.html?lang='+locale);
  await expect.poll(()=>page.evaluate(()=>window.toolyaGuestAccess?.isVerified())).toBe(true);
}
async function setSystem(page,system){
  await page.evaluate(({key,system})=>{localStorage.setItem(key,system);document.dispatchEvent(new Event('toolya:measurement-change'));},{key,system});
}
function control(page,id){
  const input=page.locator('#toolya-alt-'+id);
  const row=page.locator('.toolya-alt-measurement').filter({has:input});
  return {input,row,unit:row.locator('select'),apply:row.getByRole('button'),status:row.getByRole('status'),original:page.locator('#'+id)};
}
async function convert(page,id,value,unit,expected){
  const c=control(page,id);
  await expect(c.input).toBeVisible();
  await c.unit.selectOption(unit);
  await c.input.fill(String(value));
  await c.apply.click();
  await expect.poll(async()=>Number(await c.original.inputValue())).toBeCloseTo(expected,9);
  return c;
}
async function assertNoWrites(page){expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([])}
for (const locale of ['de','en']){
  test('distance remains canonical during locale/unit changes ('+locale+')',async({page})=>{
    await open(page,'car',locale);
    const c=await convert(page,'carKm',100,'mi',160.9344);
    await c.input.fill('-1');await c.apply.click();
    await expect(c.status).toHaveText(locale==='en'?'Invalid value':'Ungültiger Wert');
    // Trigger an unrelated shared redraw, which previously erased the message.
    await page.evaluate(()=>document.body.classList.toggle('measurement-regression-probe'));
    await expect(c.status).toHaveText(locale==='en'?'Invalid value':'Ungültiger Wert');
    await expect(c.original).toHaveValue('160.9344');
    await setSystem(page,'uk');await expect(c.unit).toHaveValue('mi');await expect(c.original).toHaveValue('160.9344');
    await setSystem(page,'metric');await expect(c.input).toBeHidden();await expect(c.original).toHaveValue('160.9344');
    await setSystem(page,'us');await expect(c.input).toBeVisible();await expect(c.original).toHaveValue('160.9344');
    await assertNoWrites(page);
  });
  test('water/gas meter alternate input does not convert an electricity reading ('+locale+')',async({page})=>{
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await open(page,'meters',locale);
    const c=control(page,'meterValue');
    await page.locator('#meterType').selectOption('Kaltwasser');
    await convert(page,'meterValue',100,'ft³',2.8316846592);
    await setSystem(page,'uk');await expect(c.original).toHaveValue('2.8316846592');
    await page.locator('#meterType').selectOption('Strom');await expect(c.input).toBeHidden();
    await expect(c.original).toHaveValue('2.8316846592');
    await page.locator('#meterType').selectOption('Gas');await expect(c.input).toBeVisible();
    await expect(c.original).toHaveValue('2.8316846592');
    await setSystem(page,'metric');await expect(c.input).toBeHidden();
    await expect(c.original).toHaveValue('2.8316846592');
    expect(errors).not.toContain('toggleTarifSelect is not defined');
    await assertNoWrites(page);
  });
  test('baking input and settings roundtrip preserve metric quantities ('+locale+')',async({page})=>{
    await open(page,'baking',locale);
    const diameter=await convert(page,'orig-d',10,'in',25.4);
    await page.locator('details').filter({has:page.locator('#base-temp')}).last().locator(':scope > summary').click();
    const temp=await convert(page,'base-temp',356,'°F',180);
    await setSystem(page,'uk');await expect(diameter.original).toHaveValue('25.4');await expect(temp.original).toHaveValue('180');
    await setSystem(page,'metric');await expect(diameter.input).toBeHidden();await expect(temp.input).toBeHidden();
    await expect(diameter.original).toHaveValue('25.4');await expect(temp.original).toHaveValue('180');
    await assertNoWrites(page);
  });
}
for(const locale of ['de','en']){
  test('US and UK gallons differ without rewriting the existing fuel quantity ('+locale+')',async({page})=>{
    await open(page,'car',locale,{cars:[{id:1,name:'Fixture vehicle',km:100}],events:[],tires:[]});
    await page.locator('#eventType').selectOption('Tanken');
    const fuel=await convert(page,'eventLitres',1,'gal (US)',3.785411784);
    await setSystem(page,'uk');
    await expect(fuel.unit).toHaveValue('gal (UK)');
    await expect(fuel.original).toHaveValue('3.785411784');
    await convert(page,'eventLitres',1,'gal (UK)',4.54609);
    await setSystem(page,'metric');await expect(fuel.input).toBeHidden();
    await expect(fuel.original).toHaveValue('4.54609');
    await assertNoWrites(page);
  });
  test('pet weight converts to kilograms and keeps the original value across settings ('+locale+')',async({page})=>{
    await open(page,'pet-health',locale);
    await page.locator('#eventType').selectOption('Gewicht');
    const weight=await convert(page,'eventWeight',10,'lb',4.5359237);
    await setSystem(page,'uk');await expect(weight.original).toHaveValue('4.5359237');
    await setSystem(page,'metric');await expect(weight.input).toBeHidden();
    await expect(weight.original).toHaveValue('4.5359237');
    await assertNoWrites(page);
  });
  test('plant pot input enforces its original limits and does not change on unit switch ('+locale+')',async({page})=>{
    await open(page,'plants',locale);
    const pot=await convert(page,'plantPotSize',3,'in',7.62);
    await pot.input.fill('1');await pot.apply.click();
    await expect(pot.status).toHaveText(locale==='en'?'Invalid value':'Ungültiger Wert');
    await expect(pot.original).toHaveValue('7.62');
    await setSystem(page,'metric');await expect(pot.input).toBeHidden();
    await expect(pot.original).toHaveValue('7.62');
    await assertNoWrites(page);
  });
}

for(const locale of ['de','en'])for(const [system,unit,litres] of [['us','gal (US)',3.785411784],['uk','gal (UK)',4.54609]]){
  test('fuel backup retains canonical units after save and fresh load ('+locale+', '+system+')',async({page,context})=>{
    const fixture={cars:[{id:1,name:'Fixture vehicle',km:100}],events:[],tires:[]};
    await open(page,'car',locale,fixture);
    await expect.poll(()=>page.evaluate(()=>toolyaCloudController?.ready)).toBe(true);
    await setSystem(page,system);
    await page.locator('#eventCarSelect').selectOption('1');
    await page.locator('#eventType').selectOption('Tanken');
    await page.locator('#eventDate').fill('2026-12-01');
    await page.locator('#eventTitle').fill('Fixture fuel');
    await page.locator('#eventCost').fill('12.50');
    await convert(page,'eventKm',100,'mi',160.9344);
    await convert(page,'eventLitres',1,unit,litres);
    await page.locator('[onclick="saveEvent()"]').click();
    const saved=await savedOnce(page);
    expect(saved.events).toHaveLength(1);
    expect(saved.events[0]).toMatchObject({km:160.9344,litres,cost:12.5,date:'2026-12-01'});
    await verifyBackup(context,page,'car',locale,saved,system==='us'?'uk':'us',locale==='en'?'vehicle-costs':'kfz');
  });
}

async function savedOnce(page){
  await expect.poll(()=>page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(1);
  const saved=await page.evaluate(()=>window.__toolyaMock.writes[0].p_data);
  await expect.poll(()=>page.evaluate(()=>getData())).toEqual(saved);
  return saved;
}
async function verifyBackup(context,page,tool,locale,saved,system,prefix){
  // Rehydrate from the captured RPC payload in a new document.
  const fresh=await context.newPage();
  try{
    await open(fresh,tool,locale,saved);
    await expect.poll(()=>fresh.evaluate(slug=>slug==='car'?toolyaCloudReady:slug==='meters'?metersCloudReady:petCloudReady,tool)).toBe(true);
    await expect.poll(()=>fresh.evaluate(()=>getData())).toEqual(saved);
    await setSystem(fresh,system);
    const pending=fresh.waitForEvent('download');
    await fresh.evaluate(()=>exportBackup());
    const download=await pending;
    expect(download.suggestedFilename()).toMatch(new RegExp('^'+prefix+'-backup-[0-9]{4}-[0-9]{2}-[0-9]{2}[.]json$'));
    const contents=await require('node:fs/promises').readFile(await download.path(),'utf8');
    expect(JSON.parse(contents)).toEqual(saved);
    await assertNoWrites(fresh);
    expect(await page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(1);
  }finally{await fresh.close()}
}
for(const locale of ['de','en']){
  test('meter backup retains cubic metres after save and fresh load ('+locale+')',async({page,context})=>{
    await open(page,'meters',locale,{readings:[],tarifs:{}});
    await expect.poll(()=>page.evaluate(()=>metersCloudReady)).toBe(true);
    await page.locator('#meterType').selectOption('Kaltwasser');
    await page.locator('#meterName').fill('Fixture water');
    await page.locator('#meterDate').fill('2026-12-01');
    await convert(page,'meterValue',100,'ft³',2.8316846592);
    await page.locator('#meterSaveReading').click();
    const saved=await savedOnce(page);
    expect(saved.readings).toHaveLength(1);
    expect(saved.readings[0]).toMatchObject({value:2.8316846592,type:'Kaltwasser',date:'2026-12-01'});
    await verifyBackup(context,page,'meters',locale,saved,'metric',locale==='en'?'energy':'energie');
  });
  test('pet backup retains kilograms after save and fresh load ('+locale+')',async({page,context})=>{
    await open(page,'pet-health',locale,{pets:[{id:1,name:'Fixture animal',species:'Hund'}],events:[],meds:[]});
    await expect.poll(()=>page.evaluate(()=>petCloudReady)).toBe(true);
    await page.locator('#eventPetSelect').selectOption('1');
    await page.locator('#eventType').selectOption('Gewicht');
    await page.locator('#eventDate').fill('2026-12-01');
    await page.locator('#eventTitle').fill('Fixture weight');
    await convert(page,'eventWeight',10,'lb',4.5359237);
    await page.locator('[onclick="saveEvent()"]').click();
    const saved=await savedOnce(page);
    expect(saved.events).toHaveLength(1);
    expect(saved.events[0]).toMatchObject({weight:4.5359237,type:'Gewicht',date:'2026-12-01'});
    await verifyBackup(context,page,'pet-health',locale,saved,'metric',locale==='en'?'pet-health':'haustier');
  });
}

for(const locale of ['de','en']){
  test('plant pot retains centimetres after save and fresh load ('+locale+')',async({page,context})=>{
    await open(page,'plants',locale,{plants:[],inventory:[],seeds:[],beetSlots:[]});
    await expect.poll(()=>page.evaluate(()=>plantsCloudReady)).toBe(true);
    await page.locator('#plantName').fill('Fixture plant');
    await page.locator('#plantSpecies').fill('Phalaenopsis');
    await convert(page,'plantPotSize',3,'in',7.62);
    await page.locator('[onclick="savePlant()"]').click();
    const saved=await savedOnce(page);
    expect(saved.plants).toHaveLength(1);
    expect(Number(saved.plants[0].potSize)).toBe(7.62);
    const fresh=await context.newPage();
    try{
      await open(fresh,'plants',locale,saved);
      await expect.poll(()=>fresh.evaluate(()=>plantsCloudReady)).toBe(true);
      await setSystem(fresh,'metric');
      expect(await fresh.evaluate(()=>getData())).toEqual(saved);
      await assertNoWrites(fresh);
    }finally{await fresh.close()}
  });
  test('round pan conversion retains recipe and area ratio after save and fresh load ('+locale+')',async({page,context})=>{
    await open(page,'baking',locale,{recipes:[]});
    await expect.poll(()=>page.evaluate(()=>bakingCloudReady)).toBe(true);
    await convert(page,'orig-d',10,'in',25.4);
    await convert(page,'target-d',8,'in',20.32);
    await page.locator('#recipe-name').fill('Fixture recipe');
    await page.locator('#recipe-input').fill('100 g Flour');
    await page.locator('[onclick="calculateRecipe()"]').click();
    await expect.poll(()=>page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(1);
    const saved=await page.evaluate(()=>window.__toolyaMock.writes[0].p_data);
    expect(saved.recipes).toHaveLength(1);
    expect(saved.recipes[0]).toMatchObject({name:'Fixture recipe',text:'100 g Flour',factor:0.64});
    await expect.poll(()=>page.evaluate(()=>getRecipes())).toEqual(saved.recipes);
    const fresh=await context.newPage();
    try{
      await open(fresh,'baking',locale,saved);
      await expect.poll(()=>fresh.evaluate(()=>bakingCloudReady)).toBe(true);
      await setSystem(fresh,'metric');
      expect(await fresh.evaluate(()=>getRecipes())).toEqual(saved.recipes);
      await assertNoWrites(fresh);
    }finally{await fresh.close()}
  });
}

/* A converted value must be readable by the form it was written into; an edited one follows the normal rules. */
for(const locale of ['de','en'])test('converted units stay readable by the form ('+locale+')',async({page})=>{
 await open(page,'pet-health',locale);await page.locator('#eventType').selectOption('Gewicht');
 await convert(page,'eventWeight',10,'lb',4.5359237);
 const read=()=>page.evaluate(()=>{const notes=[];const value=window.toolyaNumberInput.read('eventWeight',{empty:0,decimals:3,notify:text=>notes.push(text)});return{value,notes:notes.length};});
 expect(await read()).toEqual({value:4.5359237,notes:0});
 await page.evaluate(()=>{const input=document.getElementById('eventWeight');input.value=window.__toolyaUILocale==='en'?'4,500':'4.500';input.dispatchEvent(new Event('input',{bubbles:true}));});
 expect(await read()).toEqual({notes:1});
});
