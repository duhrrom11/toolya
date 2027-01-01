import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {addressLocation,byScore,duplicateGroups,fundScore,helpPages,inferOwnerType,isoWeek,pageOwner,restingSource,unreadableSource} from '../../supabase/functions/wishlist-discovery/finder-quality.mjs';
import {upgradeAmazon} from '../../supabase/functions/wishlist-discovery/model.mjs';
import {canonicalCountry,categories,countryCode,listLink,normalizeSearch,regions,weeklyPlan} from '../../supabase/functions/wishlist-discovery/guided-model.mjs';
import {imprintLocation,inspectSource} from '../../supabase/functions/wishlist-discovery/guided-source.mjs';
import {snapshotAccess,weeklyAccess,workflowRun} from '../../supabase/functions/wishlist-discovery/snapshot-oidc.mjs';

const doc=html=>parseHTML('<html><head></head><body>'+html+'</body></html>').document;
const inspect=(html,base='https://shelter.example.de/news')=>inspectSource({document:doc(html),base,filters:normalizeSearch(),resolveRedirect:async()=>null});

test('unreadable platforms are skipped, independent sites of every topic are not',()=>{
 for(const url of ['https://www.instagram.com/a','https://de.linkedin.com/in/a','https://www.pinterest.de/pin/1','https://www.aboutamazon.sg/x','https://amazon.com.br/x','https://old.reddit.com/r/a'])assert.equal(unreadableSource(url),true,url);
 for(const url of ['https://linktr.ee/mistress','https://domina-studio.example.com','https://notreddit.com','https://dogstrust.org.uk','https://fox.com'])assert.equal(unreadableSource(url),false,url);
});

test('help pages are recognised internationally, strongest wording first, and stay on the site',()=>{
 const base='https://site.example.org/news';
 const pages=links=>helpPages(links.map(([path,label])=>({url:new URL(path,base).href,label})),base);
 assert.deepEqual(pages([['/about','About'],['/donate','Donate'],['/in-kind','In-kind gifts'],['/wl','My Wish List']]),['https://site.example.org/wl','https://site.example.org/in-kind']);
 for(const [path,label] of [['/a','So helfen Sie'],['/a','Nous aider'],['/a','Colabora'],['/a','Sostienici'],['/a','Steun ons'],['/a','Doações'],['/a','ご支援'],['/a','Tribute'],['/a','Wspieraj'],['/ways-to-give','']])assert.equal(pages([[path,label]]).length,1,label||path);
 for(const [path,label] of [['/a','Forgiveness'],['/donate.pdf','Donate'],['/login','Donate'],['https://other.example.com/donate','Donate'],['/news','Donate']])assert.equal(pages([[path,label]]).length,0,label+path);
});

test('source memory rests empty and failed pages for a limited time and never hides pages with lists',()=>{
 const now=Date.parse('2027-01-31T00:00:00Z'),ago=days=>new Date(now-days*86400000).toISOString();
 assert.equal(restingSource({outcome:'empty',checked_at:ago(29)},now),true);
 assert.equal(restingSource({outcome:'empty',checked_at:ago(31)},now),false);
 assert.equal(restingSource({outcome:'failed',checked_at:ago(13)},now),true);
 assert.equal(restingSource({outcome:'failed',checked_at:ago(15)},now),false);
 assert.equal(restingSource({outcome:'lists',checked_at:ago(1)},now),false);
 assert.equal(restingSource(undefined,now),false);
});

test('topic, language and owner type do not change the review score',()=>{
 const row=(type,extra={})=>({id:'1',type,country:'Deutschland',finder_details:{health:'public',identity:'https://a.example/',city:'Bonn',evidence:'Wunschliste',...extra}});
 const shelter=fundScore(row('organization',{categories:['charity'],language:'de'})).score;
 assert.equal(fundScore(row('organization',{categories:['adult'],language:'pt'})).score,shelter);
 assert.equal(fundScore(row('person',{categories:['adult'],city:''})).score,shelter);
 assert.equal(fundScore({...row('person'),finder_details:{health:'unavailable'}}).score,0);
 assert.deepEqual(byScore([{id:'a',finder_details:{}},row('person')]).map(x=>x.id),['1','a']);
});

test('town and postcode are read per country and never for a person',async()=>{
 assert.deepEqual(addressLocation('Musterweg 1\n50667 Köln\nTelefon 0221 1','DE'),{postcode:'50667',city:'Köln'});
 assert.deepEqual(addressLocation('1 Main St, San Diego, CA 92101','US'),{postcode:'92101',city:'San Diego'});
 assert.deepEqual(addressLocation('5111 E. McKinley Ave.Fresno, CA 93727',''),{postcode:'93727',city:'Fresno',country:'US'});
 assert.deepEqual(addressLocation('1234 AB Den Haag','NL'),{postcode:'1234 AB',city:'Den Haag'});
 assert.equal(addressLocation('Spendenkonto 12345678','DE'),null);
 assert.deepEqual(imprintLocation(doc('<main><p>Tierheim e.V.<br>Weg 1<br>53111 Bonn<br>Telefon 1</p></main>'),'https://a.example.de/impressum','DE'),{postcode:'53111',city:'Bonn'});
 const person=await inspect('<h1>Mistress Example</h1><address>Weg 1, 50667 Köln</address><a href="https://www.amazon.de/hz/wishlist/ls/AAA">Meine Wunschliste</a>');
 assert.equal(person.candidates[0].ownerType,'person');
 assert.equal(person.candidates[0].city+person.candidates[0].postcode,'');
 const shelter=await inspect('<h1>Tierheim Beispiel e.V.</h1><address>Weg 1, 50667 Köln</address><a href="/impressum">Impressum</a><a href="https://www.amazon.de/hz/wishlist/ls/AAA">Wunschliste</a>');
 assert.equal(shelter.candidates[0].ownerType,'organization');
 assert.equal(shelter.candidates[0].city,'Köln');
 assert.equal(shelter.imprint,'https://shelter.example.de/impressum');
});

test('owner types come from wording, otherwise remain open',()=>{
 assert.equal(inferOwnerType('Happy Paws Animal Rescue'),'organization');
 assert.equal(inferOwnerType('Lady X','My Amazon wish list'),'person');
 assert.equal(inferOwnerType('Studio'),'unknown');
});

test('country spellings are unified and further marketplaces accepted',()=>{
 for(const [input,output] of [['Canada','Kanada'],['Kanada ','Kanada'],['Italy','Italien'],['日本','Japan'],['United States','USA'],['Brasil','Brasilien'],['Deutschland ','Deutschland'],['Global','Global'],['','']])assert.equal(canonicalCountry(input),output);
 assert.equal(countryCode('Georgia'),'');
 for(const market of ['ie','in','sg','com.br','com.mx','com.tr','ae','co.za'])assert.ok(listLink('https://www.amazon.'+market+'/hz/wishlist/ls/ABC'),market);
 assert.equal(listLink('https://www.amazon.evil.com/hz/wishlist/ls/ABC'),null);
});

test('all common share-link forms lead to the same list, other Amazon pages do not',()=>{
 const expected='https://www.amazon.de/hz/wishlist/ls/1ABCDEFGHIJKL?tag=duhrrom-21';
 for(const url of ['https://www.amazon.de/hz/wishlist/ls/1ABCDEFGHIJKL/ref=nav_wishlist_lists_1','http://www.amazon.de/registry/wishlist/1ABCDEFGHIJKL/ref=cm_sw','https://smile.amazon.de/hz/wishlist/ls/1ABCDEFGHIJKL','https://www.amazon.de/wishlist/1ABCDEFGHIJKL/?_encoding=UTF8','https://www.amazon.de/-/en/hz/wishlist/ls/1ABCDEFGHIJKL'])assert.equal(listLink(upgradeAmazon(url))?.url,expected,url);
 for(const url of ['https://www.amazon.de/wishlist/intro','https://www.amazon.de/dp/B09Y58RR5B','http://amazon.de.evil.com/wishlist/1ABCDEFGHIJKL','https://www.amazon.de/hz/wishlist/ls/1ABCDEFGHIJKL/other'])assert.equal(listLink(upgradeAmazon(url)),null,url);
});

test('page owner is preferred over headings such as "our wish list"',()=>{
 assert.equal(pageOwner('Unsere Wunschliste – Tierheim Quedlinburg e.V.','Unsere Wunschliste','https://www.tierheim-quedlinburg.de/wunschliste/'),'Tierheim Quedlinburg e.V.');
 assert.equal(pageOwner('Amazon Wunschliste','','https://www.beispielhilfe.example.com/x'),'beispielhilfe.example.com');
 assert.equal(pageOwner('','Podcast Studio','https://studio.example.com/'),'Podcast Studio');
});

test('duplicates are grouped without touching entries',()=>{
 const rows=[{name:'Tierheim Köln e.V.'},{name:'tierheim koln'},{name:'Other Place'}];
 assert.deepEqual(duplicateGroups(rows),[[rows[0],rows[1]]]);
});

test('weekly plan is bounded and covers every country and topic in turn',()=>{
 const seenCountries=new Set(),counts={};
 for(let week=0;week<Object.keys(regions).length*7;week++){
  const plan=weeklyPlan(week);assert.equal(plan.length,20);
  assert.equal(new Set(plan.map(x=>x.query)).size,20);
  for(const item of plan){seenCountries.add(item.country);counts[item.category]=(counts[item.category]||0)+1;assert.ok(!item.query.includes('undefined'));}
 }
 assert.equal(seenCountries.size,Object.keys(regions).length);
 assert.deepEqual(new Set(Object.keys(counts)),new Set(Object.keys(categories)));
 assert.equal(new Set(Object.values(counts)).size,1);
 assert.equal(isoWeek(new Date('2027-01-01T12:00:00Z')).label,'2026-W53');
 assert.equal(isoWeek(new Date('2027-01-04T00:00:00Z')).index-isoWeek(new Date('2027-01-03T23:00:00Z')).index,1);
});

test('weekly and snapshot workflow identities are not interchangeable',()=>{
 const now=1800000000,sha='a'.repeat(40);
 const claims=access=>({iss:'https://token.actions.githubusercontent.com',aud:access.audience,repository:'duhrrom11/toolya',repository_id:'1456749014',ref:'refs/heads/main',ref_type:'branch',workflow_ref:access.workflow,runner_environment:'github-hosted',event_name:'schedule',sha,workflow_sha:sha,iat:now,nbf:now,exp:now+300,run_id:'1',run_attempt:'1'});
 assert.equal(workflowRun(claims(weeklyAccess),now,weeklyAccess),'1:1');
 assert.equal(workflowRun(claims(weeklyAccess),now),'');
 assert.equal(workflowRun(claims(snapshotAccess),now,weeklyAccess),'');
});

test('weekly search cannot publish and stays switched off by default',()=>{
 const source=readFileSync(new URL('../../supabase/functions/wishlist-discovery/weekly-search.ts',import.meta.url),'utf8');
 assert.doesNotMatch(source,/publish_discovered|visibility/);
 assert.match(readFileSync(new URL('../../.github/workflows/wishlist-weekly-search.yml',import.meta.url),'utf8'),/vars\.WISHLIST_WEEKLY_SEARCH == 'on'/);
});
