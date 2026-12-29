// Read-only production smoke test; intentionally separate from isolated PR tests.
const assert=require('node:assert/strict');
const {assertDirectToolLinks}=require('./assert-direct-tool-links.cjs');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {setTimeout:sleep}=require('node:timers/promises');
const origin='https://toolya.app';
const dir='/everywhere/downloads/';
const root=path.resolve(__dirname,'../..');
const automation=["Toolya-n8n-MCP-1.0.json","Toolya-n8n-Offline-1.0.json","Toolya-Zapier-Code-1.0.txt","Toolya-Make-Clipboard-1.0.json","Toolya-Recipe-Example-1.0.json"];
const ha=["Toolya-Meter-Snapshot-1.0.yaml","Toolya-Meter-Daily-1.0.yaml"];
const manifest=fs.readFileSync(path.join(root,dir,'SHA256SUMS.txt'),'utf8');
async function get(route){
 const response=await fetch(origin+route,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
 assert.equal(response.status,200,route);
 return Buffer.from(await response.arrayBuffer());
}
async function check(){
 for(const name of ['pocket/Toolya-Pocket-1.0-de.html','pocket/Toolya-Pocket-1.0-en.html','calendar/Toolya-Kalender-0.1-de.html','calendar/Toolya-Kalender-0.1-en.html','quickcalc/Toolya-QuickCalc-Fuel-0.1.0.html']){
  const file='everywhere/'+name;assert.deepEqual(await get('/'+file),fs.readFileSync(path.join(root,file)),file+' live byte match');
 }
 for(const [route,lang,home] of [['/everywhere/','de','/'],['/en/everywhere/','en','/en/']]){
  const html=(await get(route)).toString('utf8');
  assert.ok(html.includes('<html lang="'+lang+'"'),route);
  assert.equal([...html.matchAll(/data-integration="/g)].length,16,route);
  const homepage=(await get(home)).toString('utf8');
  const labs=home+'labs/';
  const nav=homepage.match(/<div class="menu-groups">[\s\S]*?<p class="ty-favorite-feedback"/)[0];
  const extras=['/everywhere/pocket/Toolya-Pocket-1.0-'+lang+'.html','/everywhere/calendar/Toolya-Kalender-0.1-'+lang+'.html','/everywhere/quickcalc/Toolya-QuickCalc-Fuel-0.1.0.html'+(lang==='en'?'#en':'')];
  const group=nav.match(/<ul class="ty-labs-group"><li><a href="[^"]+">Toolya Labs<\/a><ul>([\s\S]*?)<\/ul><\/li><\/ul>/);
  assert.ok(group,home);assert.ok(nav.includes('<a href="'+labs+'">Toolya Labs</a>'),home);
  assert.deepEqual([...group[1].matchAll(/<li><a href="([^"]+)">[^<]+<\/a><\/li>/g)].map(m=>m[1]),[route,...extras]);
  const labsPage=(await get(labs)).toString('utf8');
  assert.ok(labsPage.includes('<section id="everywhere"><h2>Toolya Everywhere</h2>'),labs);
  assert.ok(labsPage.includes('href="'+route+'"'),labs);
  for(const href of extras)assert.ok(labsPage.includes('href="'+href+'"'),href);
  assert.ok(html.includes('<a href="'+labs+'">Toolya Labs</a>'),route);
  console.log('LIVE Labs hierarchy verified '+lang);
  for(const name of ['Toolya-Chromium-0.1.0.zip','Toolya-Firefox-0.1.0.zip','Toolya-Backstudio.xlsx','Toolya-Backstudio-1.1.xlsx'])assert.ok(html.includes('href="'+dir+name+'" download'),route+' '+name);
  for(const name of automation)assert.ok(html.includes('href="/everywhere/automation/'+name+'" download'),route+' '+name);
  for(const name of ha)assert.ok(html.includes('href="/everywhere/home-assistant/'+name+'" download'),route+' '+name);
  const copyUrl='https://docs.google.com/spreadsheets/d/1O5YNyrD-kbenMjEB8weeAMuHllE85AwMcBtVwYH_Cvs/copy';
  const sheetCard=html.match(/<article class="card" data-integration="Google Sheets">[\s\S]*?<\/article>/)?.[0];
  assert.ok(sheetCard?.includes('href="'+copyUrl+'" rel="noreferrer"'),route);
  assert.equal([...html.matchAll(/href="(https:\/\/docs\.google\.com\/spreadsheets\/[^"]+)"/g)].map(m=>m[1]).join(''),copyUrl,route);
  assert.ok(sheetCard.includes('href="'+dir+'Toolya-Backstudio-1.1.xlsx" download'),route);
  console.log('LIVE Sheets copy link and XLSX fallback verified '+lang+' (Google not contacted)');
  const guidePairs=[["backform-rechner","cake-pan-calculator"],["haushaltsbuch","household-budget"],["autokosten","vehicle-costs"],["digitaler-nachlass","digital-estate"],["wg-organisator","roommate-organizer"],["verliehene-dinge","lent-items"],["zaehlerstaende","meter-readings"],["umzugskisten","moving-boxes"],["parkplatz-merker","parking-spot"],["tiergesundheit","pet-health"],["pflanzenpflege","plant-care"],["amazon-wunschliste-veroeffentlichen","publish-amazon-wishlist"]];
  const prefix=lang==='en'?'en/':'';
  const col=lang==='en'?1:0;
  const guideSection=html.match(/<section id="tool-guides">[\s\S]*?<\/section>/)?.[0];
  assert.ok(guideSection);assert.equal([...guideSection.matchAll(/<li><a href="/g)].length,12);
  for(const pair of guidePairs)assert.ok(guideSection.includes('href="/'+prefix+pair[col]+'/"'));
  assertDirectToolLinks(html,lang);
  console.log('LIVE all 12 paired direct tool links verified '+lang);
  for(const [index,anchors] of [[0,['spreadsheet-template','n8n-workflows']],[6,['home-assistant-meter']]]){
   const guideRoute='/'+prefix+guidePairs[index][col]+'/';
   const guide=(await get(guideRoute)).toString('utf8');
   const block=guide.match(/<section id="everywhere-integrations">[\s\S]*?<\/section>/)?.[0];assert.ok(block,guideRoute);
   for(const anchor of anchors){assert.ok(block.includes('href="'+route+'#'+anchor+'"'));assert.ok(html.includes('id="'+anchor+'"'));}
  }
  console.log('LIVE portfolio links and reciprocal guides verified '+lang);
  assert.doesNotMatch(html, /calculator-preview|integrations\/toolya-calculators\/README\.md/, route+' cancelled hosted previews');
  console.log('LIVE cancelled hosted calculator previews absent '+lang);
  console.log('LIVE verified '+route+' and '+home+' navigation');
 }
 for(const name of automation){
  const actual=await get('/everywhere/automation/'+name);
  assert.deepEqual(actual,fs.readFileSync(path.join(root,'everywhere/automation',name)),name);
  console.log('LIVE automation download verified '+name+' '+crypto.createHash('sha256').update(actual).digest('hex'));
 }
 for(const name of ha){const actual=await get('/everywhere/home-assistant/'+name);assert.deepEqual(actual,fs.readFileSync(path.join(root,'everywhere/home-assistant',name)),name);console.log('LIVE Home Assistant download verified '+name+' '+crypto.createHash('sha256').update(actual).digest('hex'));}
 assert.equal((await get(dir+'SHA256SUMS.txt')).toString('utf8'),manifest);
 for(const line of manifest.trim().split('\n')){
  const [hash,name]=line.split('  ');
  assert.match(name,/^Toolya-[A-Za-z0-9.-]+\.(zip|xlsx)$/);
  const actual=await get(dir+name);
  const expected=fs.readFileSync(path.join(root,dir,name));
  assert.equal(crypto.createHash('sha256').update(actual).digest('hex'),hash,name);
  assert.deepEqual(actual,expected,name);
  console.log('LIVE download verified '+name+' '+actual.length+' bytes '+hash);
 }
}
(async()=>{for(let attempt=1;attempt<=10;attempt++){try{await check();return;}catch(e){if(attempt===10)throw e;console.warn('Awaiting Pages rollout, attempt '+attempt+': '+e.message);await sleep(30000);}}})().catch(e=>{console.error(e);process.exitCode=1;});
