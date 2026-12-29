const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('Both languages have truthful statuses, canonical links and existing local resources',()=>{const de=read('everywhere/index.html'),en=read('en/everywhere/index.html');for(const [html,lang,route] of [[de,'de','/everywhere/'],[en,'en','/en/everywhere/']]){assert.ok(html.includes('<html lang="'+lang+'"'));assert.ok(html.includes('rel="canonical" href="https://toolya.app'+route+'"'));assert.ok(html.includes('hreflang="de" href="https://toolya.app/everywhere/"'));assert.ok(html.includes('hreflang="en" href="https://toolya.app/en/everywhere/"'));assert.equal([...html.matchAll(/data-integration="/g)].length,16);assert.ok(html.includes('2.50.8'));assert.ok(html.includes('0.73.0'));assert.equal([...html.matchAll(/<script\b[^>]*>/gi)].length,1);const meta=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);assert.equal(meta.publisher['@id'],'https://toolya.app/legal.html#betreiber');assert.equal(meta.inLanguage,lang);assert.equal(meta.url,'https://toolya.app'+route);for(const m of html.matchAll(/href="(\/[^"]+)"/g)){const rel=m[1].split('#')[0].split('?')[0];if(!rel||rel==='/')continue;const local=path.join(root,rel);assert.ok(fs.existsSync(local),rel);}for(const m of html.matchAll(/href="https:\/\/github.com\/duhrrom11\/toolya\/blob\/main\/([^"#]+)(?:#[^"]+)?"/g))assert.ok(fs.existsSync(path.join(root,m[1])),m[1]);}assert.deepEqual([...de.matchAll(/data-integration="([^"]+)"/g)].map(x=>x[1]),[...en.matchAll(/data-integration="([^"]+)"/g)].map(x=>x[1]));assert.ok(de.includes('native Excel-Ausführung nicht bestätigt'));assert.ok(/native Excel execution unverified/i.test(en));assert.ok(en.includes('signed installation and store releases pending'));});
test('Everywhere is a semantic child of Labs in the home menu, with matching Labs overview and return link',()=>{
 for(const [prefix,file] of [['','index.html'],['en/','en/index.html']]){
  const labs='/'+prefix+'labs/', hub='/'+prefix+'everywhere/';
  const home=read(file),nav=home.match(/<div class="menu-groups">[\s\S]*?<p class="ty-favorite-feedback"/)[0];
  const extras=['/everywhere/pocket/Toolya-Pocket-1.0-'+(prefix?'en':'de')+'.html','/everywhere/calendar/Toolya-Kalender-0.1-'+(prefix?'en':'de')+'.html','/everywhere/quickcalc/Toolya-QuickCalc-Fuel-0.1.0.html'+(prefix?'#en':'')];
  const group=nav.match(/<ul class="ty-labs-group"><li><a href="[^"]+">Toolya Labs<\/a><ul>([\s\S]*?)<\/ul><\/li><\/ul>/);
  assert.ok(group,file);
  assert.ok(nav.includes('<a href="'+labs+'">Toolya Labs</a>'),file);
  assert.deepEqual([...group[1].matchAll(/<li><a href="([^"]+)">[^<]+<\/a><\/li>/g)].map(m=>m[1]),[hub,...extras]);
  const footer=home.match(/<footer\b[\s\S]*?<\/footer>/i)[0];
  assert.ok(footer.includes('href="'+labs+'"'));assert.ok(!footer.includes('href="'+hub+'"'));
  const overview=read(prefix+'labs/index.html');
  assert.ok(overview.includes('<a href="#everywhere">Toolya Everywhere</a>'));
  assert.ok(overview.includes('<section id="everywhere"><h2>Toolya Everywhere</h2>'));
  assert.ok(overview.includes('href="'+hub+'"'));
  for(const href of extras)assert.ok(overview.includes('href="'+href+'"'),href);
  const directory=read(prefix+'everywhere/index.html');
  assert.ok(directory.includes('<a href="'+labs+'">Toolya Labs</a>'));
 }
});

test('Original public packages match pinned byte sizes and SHA-256, with download links in both languages',()=>{
 const crypto=require('node:crypto');
 const expected=[
 ['Toolya-Chromium-0.1.0.zip',4088,'8a05991ce85780dfa3eff1908f73a143f75e6292fca962b0301b2ea5c59080c5'],
 ['Toolya-Firefox-0.1.0.zip',4191,'e43586e60d32576f945bd712bb9646a69b8849d0a462cef26c67225b21f58995'],
 ['Toolya-Backstudio.xlsx',6165,'316b2307edc9f1df989e2e421a318ad08e3845f405d248368d7061489d3ced20'],
 ['Toolya-Backstudio-1.1.xlsx',6150,'d3aa027ca3a433c228592a5d8bfc68bcf90445e5e91dce81b3dadcdc57010c69']];
 const dir='everywhere/downloads/';
 assert.equal(read(dir+'SHA256SUMS.txt'),expected.map(([name,,hash])=>hash+'  '+name).join('\n')+'\n');
 for(const [name,size,hash] of expected){
  const bytes=fs.readFileSync(path.join(root,dir,name));
  assert.equal(bytes.length,size,name);
  assert.equal(bytes.subarray(0,4).toString('hex'),'504b0304');
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),hash,name);
  for(const page of ['everywhere/index.html','en/everywhere/index.html']){
   const html=read(page);
   assert.ok(html.includes('href="/'+dir+name+'" download'),page+' '+name);
   assert.ok(html.includes('href="/'+dir+'SHA256SUMS.txt"'));
   assert.ok(!html.includes('16407870732'));
  }
 }
});

test('Sheets and Excel each offer latest workbook; archive and honest compatibility status remain clear',()=>{
 for(const page of ['everywhere/index.html','en/everywhere/index.html']){
  const html=read(page);for(const host of ['Google Sheets','Microsoft Excel']){
   const card=html.match(new RegExp('<article class="card" data-integration="'+host+'">[\\s\\S]*?<\\/article>'))[0];
   assert.ok(card.includes('href="/everywhere/downloads/Toolya-Backstudio-1.1.xlsx" download'),host);
   assert.ok(card.includes('14'),host);
  }
  assert.ok(html.includes('Toolya-Backstudio.xlsx" download>Version 1.0'));
  const copyUrl='https://docs.google.com/spreadsheets/d/1O5YNyrD-kbenMjEB8weeAMuHllE85AwMcBtVwYH_Cvs/copy';
  const sheetCard=html.match(/<article class="card" data-integration="Google Sheets">[\s\S]*?<\/article>/)[0];
  assert.equal([...html.matchAll(/href="(https:\/\/docs\.google\.com\/spreadsheets\/[^"]+)"/g)].map(m=>m[1]).join(''),copyUrl,page);
  assert.ok(sheetCard.includes('href="'+copyUrl+'" rel="noreferrer"'),page);
  assert.match(sheetCard,/Google-Konto erforderlich|Google account required/);
  assert.match(sheetCard,/nur lesbar|read-only/);
  assert.match(sheetCard,/XLSX-Import in Google Sheets ist noch nicht bestätigt|XLSX import into Google Sheets remains unverified/);
  assert.doesNotMatch(html,/Kopierlink fehlt noch|No public Google Sheets copy link yet/);
  assert.ok(read('ops/mcp-registry/backstudio/clients/google-sheets.md').includes(']('+copyUrl+')'));
 }
});

test('Cancelled hosted calculator previews are absent; existing web tools and Backstudio remain',()=>{
 for(const page of ['everywhere/index.html','en/everywhere/index.html']){
  const html=read(page);
  assert.doesNotMatch(html, /calculator-preview|integrations\/toolya-calculators\/README\.md/);
  for(const tool of ['meters','car','housemates','budget'])assert.ok(html.includes('href="/tools/'+tool+'/"'));
  assert.equal([...html.matchAll(/data-integration="/g)].length,16);
  assert.ok(html.includes('https://toolya-ai-backstudio.toolya.workers.dev/mcp'));
 }
});

test('Home Assistant downloads are opt-in local actions, with no advertised sync',()=>{
 const dir='everywhere/home-assistant/';
 for(const name of ['Toolya-Meter-Snapshot-1.0.yaml','Toolya-Meter-Daily-1.0.yaml']){
  const yaml=read(dir+name);assert.match(yaml,/action: persistent_notification\.create/);
  assert.doesNotMatch(yaml,/https?:\/\/|rest_command|mqtt\.publish|shell_command|notify\.|webhook/);
  if(name.includes('Daily'))assert.match(yaml,/initial_state: false/);
  for(const [page,status] of [['everywhere/index.html','Keine automatische Synchronisation'],['en/everywhere/index.html','No automatic sync']]){
   const card=read(page).match(/<article class="card" data-integration="Home Assistant">[\s\S]*?<\/article>/)[0];
   assert.ok(card.includes('href="/'+dir+name+'" download'));assert.ok(card.includes(status));
  }
 }
});

test('All twelve guides have canonical links, reciprocal relevant entry points and stable integration anchors',()=>{
 const pairs=[["backform-rechner","cake-pan-calculator"],["haushaltsbuch","household-budget"],["autokosten","vehicle-costs"],["digitaler-nachlass","digital-estate"],["wg-organisator","roommate-organizer"],["verliehene-dinge","lent-items"],["zaehlerstaende","meter-readings"],["umzugskisten","moving-boxes"],["parkplatz-merker","parking-spot"],["tiergesundheit","pet-health"],["pflanzenpflege","plant-care"],["amazon-wunschliste-veroeffentlichen","publish-amazon-wishlist"]];
 for(const [lang,prefix,col] of [['de','',0],['en','en/',1]]){
  const html=read(prefix+'everywhere/index.html');
  const section=html.match(/<section id="tool-guides">[\s\S]*?<\/section>/)[0];
  assert.equal([...section.matchAll(/<li><a href="/g)].length,12);
  for(const [index,pair] of pairs.entries()){
   const route='/'+prefix+pair[col]+'/';
   assert.ok(section.includes('href="'+route+'"'),route);
   const guide=read(prefix+pair[col]+'/index.html');
   assert.ok(guide.includes('rel="canonical" href="https://toolya.app'+route+'"'),route);
   if(index===0||index===6)continue; // Existing specific integration links checked below.
   const blocks=[...guide.matchAll(/<p data-everywhere-guide-link>([\s\S]*?)<\/p>/g)];
   assert.equal(blocks.length,1,route+' reciprocal link block');
   assert.ok(guide.indexOf(blocks[0][0])>guide.indexOf('<main'),route);
   assert.ok(guide.indexOf(blocks[0][0])<guide.indexOf('</main>'),route);
   const target='/'+prefix+'everywhere/#tool-guides';
   assert.equal([...blocks[0][1].matchAll(/href="([^"]+)"/g)].map(m=>m[1]).join(''),target,route);
   const anchor=blocks[0][1].match(/<a href="[^"]+">([^<]+)<\/a>/);
   assert.ok(anchor&&anchor[1].includes('Toolya Everywhere'),route+' descriptive link');
   assert.doesNotMatch(blocks[0][0],/<script|onclick|target=|nofollow|\bhidden\b/i,route);
   assert.ok(html.includes('id="tool-guides"'),target);
  }
  for(const id of ['getting-started','tool-guides','n8n-workflows','spreadsheet-template','home-assistant-meter']){assert.equal([...html.matchAll(new RegExp('id="'+id+'"','g'))].length,1,id);assert.ok(html.includes('href="#'+id+'"'),id);}
  for(const [index,anchors] of [[0,['spreadsheet-template','n8n-workflows']],[6,['home-assistant-meter']]]){
   const guide=read(prefix+pairs[index][col]+'/index.html');const block=guide.match(/<section id="everywhere-integrations">[\s\S]*?<\/section>/)[0];
   for(const anchor of anchors)assert.ok(block.includes('href="/'+prefix+'everywhere/#'+anchor+'"'),anchor);
   assert.doesNotMatch(block,/workers\.dev|<script/);
  }
 }
});

test('Everywhere pairs all twelve localized guides with accessible direct tool links',()=>{
 const slugs=["baking","budget","car","estate","housemates","loans","meters","moving","parking","pet-health","plants","wishes"];
 for(const [page,label] of [['everywhere/index.html','Webtool öffnen'],['en/everywhere/index.html','Open web tool']]){
  const section=read(page).match(/<section id="tool-guides">[\s\S]*?<\/section>/)[0];
  const items=[...section.matchAll(/<li><a href="[^"]+">([^<]+)<\/a> · <a href="\/tools\/([^/]+)\/" aria-label="([^"]+)">([^<]+)<\/a><\/li>/g)];
  assert.deepEqual(items.map(m=>m[2]),slugs,page);
  for(const [,guide,slug,accessible,visible] of items){
   assert.equal(accessible,label+': '+guide);
   assert.equal(visible,label);
   assert.ok(fs.existsSync(path.join(root,'tools',slug,'index.html')),slug);
  }
 }
});

test('The live direct-link checker rejects missing, swapped, duplicate and mislabeled links',()=>{
 const {assertDirectToolLinks}=require('./assert-direct-tool-links.cjs');
 for(const [page,lang] of [['everywhere/index.html','de'],['en/everywhere/index.html','en']]){
  const html=read(page),section=html.match(/<section id="tool-guides">[\s\S]*?<\/section>/)[0];
  assertDirectToolLinks(html,lang);
  const variants=[
   section.replace(/ · <a href="\/tools\/baking\/"[^>]*>[^<]+<\/a>/,''),
   section.replace('href="/tools/baking/"','href="/tools/__swap__/"').replace('href="/tools/car/"','href="/tools/baking/"').replace('href="/tools/__swap__/"','href="/tools/car/"'),
   section.replace('href="/tools/baking/"','href="/tools/budget/"'),
   section.replace(/aria-label="[^"]+"/,'aria-label="Wrong label"'),
   section.replace(/<li><a href="[^"]+"/,'<li><a href="/wrong/"')
  ];
  for(const changed of variants){assert.notEqual(changed,section);assert.throws(()=>assertDirectToolLinks(html.replace(section,changed),lang),lang);}
 }
});

test('Baking guides offer the approved read-only Google Sheets copy directly with existing fallbacks',()=>{
 const copyUrl='https://docs.google.com/spreadsheets/d/1O5YNyrD-kbenMjEB8weeAMuHllE85AwMcBtVwYH_Cvs/copy';
 for(const [lang,prefix,slug,label,account,readonly,language] of [
  ['de','','backform-rechner','Eigene Google-Sheets-Kopie erstellen','Google-Konto erforderlich','nur lesbar','deutschsprachigen'],
  ['en','en/','cake-pan-calculator','Create your own Google Sheets copy','Google account required','read-only','German-language']
 ]){
  const guide=read(prefix+slug+'/index.html'),hub=read(prefix+'everywhere/index.html');
  const block=guide.match(/<section id="everywhere-integrations">[\s\S]*?<\/section>/)[0];
  const card=hub.match(/<article class="card" data-integration="Google Sheets">[\s\S]*?<\/article>/)[0];
  assert.ok(card.includes('href="'+copyUrl+'" rel="noreferrer"'),lang);
  assert.deepEqual([...guide.matchAll(/href="(https:\/\/docs\.google\.com\/spreadsheets\/[^"]+)"/g)].map(m=>m[1]),[copyUrl],lang);
  assert.ok(block.includes('<a href="'+copyUrl+'" rel="noreferrer">'+label+'</a>'),lang);
  for(const hint of [account,readonly,language])assert.ok(block.includes(hint),lang+' '+hint);
  for(const anchor of ['spreadsheet-template','n8n-workflows'])assert.ok(block.includes('href="/'+prefix+'everywhere/#'+anchor+'"'),lang);
  assert.match(block,/XLSX-Import in Sheets und die Ausführung in Microsoft Excel sind noch nicht bestätigt|importing XLSX into Sheets and running it in Microsoft Excel remain unverified/);
  assert.ok(guide.includes('href="/tools/baking/index.html'+(lang==='en'?'?lang=en':'')+'"'),lang);
  assert.doesNotMatch(block,/<script|onclick|target=|<iframe|\bhidden\b/i,lang);
 }
});

test('Bookmark files are unchanged, list the twelve tools once and are offered in the matching language',()=>{
 const crypto=require('node:crypto');
 for(const [lang,page,hash] of [['de','everywhere/index.html','87b35e5e4b7ca31de9c03c7aea798531f9cb11787ac4f014d4afcbecb036629a'],['en','en/everywhere/index.html','fbd3acf58fbbda1478e51c716802177c8cd145e01c41f257e854a0b332276ca4']]){
  const file='everywhere/favorites/Toolya-Favorites-1.0-'+lang+'.html',text=read(file);
  assert.equal(crypto.createHash('sha256').update(text).digest('hex'),hash);
  const links=[...text.matchAll(/HREF="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(links).size,12);assert.equal(links.length,12);
  for(const link of links){assert.match(link,/^https:\/\/toolya\.app\/tools\/[a-z-]+\/$/);assert.ok(fs.existsSync(path.join(root,new URL(link).pathname,'index.html')),link);}
  assert.doesNotMatch(text,/<script/i);
  assert.ok(read(page).includes('href="/'+file+'" download'),page);
 }
});
