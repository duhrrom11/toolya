const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block',viewport:{width:390,height:900}});
const {cases}=require('./premium-owner-cases.cjs');
const snapshot={readings:[
 {id:1,type:'Strom',name:'Main',location:'Keller',date:'2026-01-01',value:1000},
 {id:2,type:'Strom',name:'Main',location:'Keller',date:'2026-12-01',value:2830}
],tarifs:{Strom:{priceHT:0.32,abschlag:45}}};
const copy={
 de:{name:'Rechnungscheck',locked:'Rechnungscheck: Ansehen',open:'Rechnungscheck: Öffnen',feature:'Preisänderung durchrechnen',field:'Neuer Arbeitspreis'},
 en:{name:'Bill check',locked:'Bill check: View',open:'Bill check: Open',feature:'Compare a price change',field:'New unit rate'}
};
async function start(page,lang,active,data=snapshot){
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await isolated(page,true,true,data,{premium:'meters',paid:active});
 await page.goto(origin+'/tools/meters/index.html?lang='+lang);
 await expect.poll(()=>page.evaluate(()=>metersCloudReady)).toBe(true);
}
for(const lang of ['de','en']){
 test('meters '+lang+' hint marks the paid pack once, below the free forecast, and opens its panel',async({page})=>{
  await start(page,lang,false);
  const hint=page.locator('[data-premium-hint]');
  await expect(hint).toHaveCount(1);
  await expect(hint).toContainText('🔒');
  await expect(hint).toContainText(copy[lang].name);
  await expect(page.locator('#prognosisContent')).toContainText(lang==='en'?'Additional payment':'Nachzahlung');
  const box=await page.locator('#prognosisContent').boundingBox(),own=await hint.boundingBox();
  expect(own.y).toBeGreaterThanOrEqual(box.y+box.height);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
  const button=page.getByRole('button',{name:copy[lang].locked,exact:true});
  expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await button.click();
  await expect(page.locator('[data-pass]')).toHaveJSProperty('open',true);
  await expect(page.locator('.ty-pass-features li')).toHaveCount(4);
  await expect(page.locator('.ty-pass-features')).toBeInViewport({ratio:1});
 });
 test('meters '+lang+' owner sees no lock and goes straight to the feature',async({page})=>{
  await start(page,lang,true);
  const hint=page.locator('[data-premium-hint]');
  await expect(hint).toContainText(copy[lang].name);
  await expect(hint).not.toContainText('🔒');
  await page.getByRole('button',{name:copy[lang].open,exact:true}).click();
  const field=page.getByLabel(copy[lang].field);
  await expect(field).toBeInViewport({ratio:1});
  // Taking over must stop the automatic positioning.
  await field.click();await field.fill('0,35');
  await expect(field).toBeFocused();await expect(field).toHaveValue('0,35');
 });
}
test('meters without a forecast shows no hint',async({page})=>{
 await start(page,'de',false,{readings:[],tarifs:{}});
 await expect(page.locator('[data-premium-hint]')).toBeHidden();
});

const all=[...cases,{tool:'budget',state:{entries:[{id:1,type:'expense',title:'Fixture shop',amount:12,date:'2026-12-01',category:'Lebensmittel'}],budgets:{},goals:[]}}];
for(const item of all.filter(x=>x.tool!=='meters'))for(const lang of ['de','en']){
 const open=async(page,paid)=>{
  await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
  await isolated(page,true,true,item.state,{premium:item.tool,paid});
  await page.goto(origin+(item.path||'/tools/'+item.tool+'/index.html')+'?lang='+lang+(item.query||''));
 };
 test(item.tool+' '+lang+' shows one locked pointer that opens the honest overview',async({page})=>{
  await open(page,false);
  const hint=page.locator('[data-premium-hint]');
  await expect(hint).toHaveCount(1);
  if(item.tool==='baking')await page.evaluate(()=>openTab('rezepte'));
  if(item.tool==='moving')await page.locator('[data-mv-phase="transport"]').click();
  await expect(hint).toBeVisible();
  await expect(hint).toContainText('🔒');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
  await hint.getByRole('button').click();
  await expect(page.locator('[data-pass]')).toHaveJSProperty('open',true);
  const list=page.locator('.ty-pass-features li');
  expect(await list.count()).toBeGreaterThanOrEqual(3);
  await expect(list.first()).toBeInViewport();
 });
 if(item.key)test(item.tool+' '+lang+' owner opens the feature from the pointer',async({page})=>{
  await open(page,true);
  if(item.tool==='baking')await page.evaluate(()=>openTab('rezepte'));
  if(item.tool==='moving')await page.locator('[data-mv-phase="transport"]').click();
  await expect.poll(()=>page.evaluate(key=>Boolean(window[key]?.('ui-fixture-user')),item.key)).toBe(true);
  const hint=page.locator('[data-premium-hint]');
  await expect(hint).toBeVisible();await expect(hint).not.toContainText('🔒');
  await hint.getByRole('button').click();
  await expect(page.locator('[data-premium-preview]')).toContainText(item.expected);
 });
}
test('every account tool has exactly one pointer with its own text',()=>{
 const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'../..');
 const source=fs.readFileSync(path.join(root,'shared/toolya/premium.mjs'),'utf8');
 const copyOf=name=>new Function('offline','return '+source.split('const '+name+'=')[1].split('\n};')[0]+'\n}')(['a','b']);
 const hints=copyOf('hintCopy'),features=copyOf('featureCopy');
 const tools=['baking','budget','car','estate','housemates','loans','meters','moving','parking','pet-health','plants','wishes'];
 expect(Object.keys(hints).sort()).toEqual(tools);expect(Object.keys(features).sort()).toEqual(tools);
 for(const tool of tools){
  const page=fs.readFileSync(path.join(root,tool==='wishes'?'dashboard/index.html':'tools/'+tool+'/index.html'),'utf8');
  expect(page.split('data-premium-hint').length-1,tool).toBe(1);
  for(const pair of [hints[tool],...features[tool]])expect(pair.length,tool).toBe(2);
 }
});
