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
