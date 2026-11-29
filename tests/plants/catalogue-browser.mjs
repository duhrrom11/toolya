import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';
import {chromium} from 'playwright';
import {performance} from 'node:perf_hooks';
const base=new URL('../../tools/plants/',import.meta.url);
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true});
try{
 const manifest=JSON.parse(await readFile(new URL('data/search/manifest.json',base),'utf8'));
 const files=await readdir(new URL('data/search/',base));
 const totalBytes=(await Promise.all(files.map(f=>stat(new URL('data/search/'+f,base))))).reduce((a,b)=>a+b.size,0);
 for(const width of [320,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});let requests=[],bytes=0,fail=true;
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url());if(u.origin!=='https://garden.invalid')return route.abort();
   if(u.pathname==='/'){return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><input id="plantSpecies"><input id="plantLight"><input id="plantName"><section id="plants-search"></section><main id="garden-v2"></main><script type="module" src="/garden-ui.mjs"></script>'});}
   const file=u.pathname.slice(1);if(!/^(?:garden-(?:ui|core|catalogue)\.mjs|data\/search\/(?:manifest|[a-z]|other)\.json)$/.test(file))return route.abort();
   if(file.startsWith('data/')){requests.push(file);if(fail)return route.fulfill({status:503,body:'offline'});}
   try{const body=await readFile(new URL(file,base));if(file.startsWith('data/'))bytes+=body.length;return route.fulfill({body,contentType:file.endsWith('.mjs')?'text/javascript':'application/json'});}catch{return route.fulfill({status:404});}
  });
  await page.goto('https://garden.invalid/');
  const lex=page.locator('details').filter({has:page.locator('summary',{hasText:'Erweitertes Pflanzenlexikon'})});
  await lex.locator('summary').click();assert.equal(requests.length,0);
  const local=page.locator('details').filter({has:page.locator('summary',{hasText:/^Pflanzenlexikon$/})});await local.locator('summary').click();assert.ok(await local.getByText('Tomate · Solanum lycopersicum',{exact:true}).isVisible());
  const input=lex.getByRole('textbox');await input.fill('So');await lex.getByRole('button',{name:'Katalog durchsuchen'}).click();await lex.getByRole('status').getByText(/nicht verfügbar/).waitFor();
  fail=false;requests=[];bytes=0;const start=performance.now();await lex.getByRole('button',{name:'Katalog durchsuchen'}).click();await lex.getByRole('status').getByText(/Treffer:/).waitFor();
  assert.equal(requests.length,2);assert.ok(bytes<totalBytes);const firstMs=performance.now()-start;
  assert.ok(await lex.getByRole('link',{name:'CC BY 4.0',exact:true}).isVisible());await lex.getByRole('button',{name:'Art übernehmen'}).first().click();assert.ok(await page.locator('#plantSpecies').inputValue());
  const firstSearchBytes=bytes;const before=requests.length;await input.fill('Sol');await input.press('Enter');await lex.getByRole('status').getByText(/Treffer:/).waitFor();assert.equal(requests.length,before);
  const locale=width===320?'de':'en';
  await page.evaluate(locale=>{window.__toolyaUILocale=locale;document.dispatchEvent(new Event('toolya:locale-change'));},locale);
  const quick=page.locator('#plants-search').getByRole('searchbox');
  const dialog=page.getByRole('dialog',{name:locale==='de'?'Suchergebnisse':'Search results'});
  requests=[];bytes=0;fail=true;
  await quick.fill(locale==='de'?'Tomate':'Tomato');
  assert.equal(requests.length,0);
  await quick.press('Enter');
  await dialog.getByRole('heading',{name:locale==='de'?'Tomate':'Tomato',exact:true}).waitFor();
  await dialog.getByRole('status').getByText(/nicht erreichbar|currently unavailable/).waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  assert.equal(await quick.evaluate(e=>e===document.activeElement),true);
  fail=false;requests=[];
  await quick.fill('Mahonia trifoliolata');
  await page.locator('#plants-search').getByRole('button',{name:locale==='de'?'Suchen':'Search'}).click();
  const card=dialog.getByRole('listitem').filter({hasText:'Mahonia trifoliolata'});
  await card.first().getByRole('button',{name:locale==='de'?'Art übernehmen':'Use species'}).click();
  await dialog.waitFor({state:'hidden'});
  assert.equal(await page.locator('#plantSpecies').inputValue(),'Mahonia trifoliolata');
  assert.equal(await page.locator('#plantName').evaluate(e=>e===document.activeElement),true);
  await quick.fill('zzzzzzz');
  await quick.press('Enter');
  await dialog.getByRole('status').getByText(/Keine Treffer|No results/).waitFor();
  await dialog.getByRole('button',{name:locale==='de'?'Schließen':'Close'}).click();
  await page.evaluate(()=>document.dispatchEvent(new Event('toolya:plants-cloud-reset')));
  assert.equal(await quick.inputValue(),'');
  console.log('PLANTS_SEARCH_BROWSER_OK',locale);
  console.log('CATALOGUE_BROWSER',JSON.stringify({width,total:manifest.total,totalBytes,firstSearchBytes,firstSearchMs:Math.round(firstMs),requests:before}));
  await page.close();
 }
}finally{await browser.close();}
