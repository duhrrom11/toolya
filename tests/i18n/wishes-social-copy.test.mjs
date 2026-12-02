import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {wishesText} from '../../shared/toolya/i18n/wishes-copy.mjs';
import {applyWishLocale} from '../../shared/toolya/i18n/wishes-dom.mjs';
import {collectionCoverLabel} from '../../tools/wishes/collection-social.mjs';

test('collection reaction buttons translate reversibly without changing state',()=>{
 const {document}=parseHTML('<html><body><div class="collection-reactions"><button aria-label="Sammlung liken" aria-pressed="false">🤍 2 Likes</button><button aria-label="Sammlung merken" aria-pressed="false">🔖 Merken</button><button aria-label="Like entfernen" aria-pressed="true">❤️ 3 Likes</button><button aria-label="Aus Merkliste entfernen" aria-pressed="true">🔖 Gemerkt</button></div></body></html>');
 const buttons=[...document.querySelectorAll('button')];
 const snapshot=()=>buttons.map(b=>[b.textContent,b.getAttribute('aria-label'),b.getAttribute('aria-pressed')]);
 const before=snapshot();
 applyWishLocale(document,'en');
 assert.deepEqual(snapshot(),[['🤍 2 Likes','Like collection','false'],['🔖 Bookmark','Bookmark collection','false'],['❤️ 3 Likes','Remove like','true'],['🔖 Saved','Remove from bookmarks','true']]);
 applyWishLocale(document,'de');
 assert.deepEqual(snapshot(),before);
});

test('collection cover image labels translate only fixed fragments, never the saved title',()=>{
 for(const title of ['Sammlung','Speichern','Private Wunschwelt: Geburtstag']){
  assert.equal(collectionCoverLabel(title,'en'),'Collection cover image: '+title);
  assert.equal(collectionCoverLabel(title,'de'),'Titelbild der Sammlung: '+title);
 }
 assert.equal(collectionCoverLabel('','en'),'Collection cover image: Collection');
 assert.equal(collectionCoverLabel('','de'),'Titelbild der Sammlung: Sammlung');
 for(const file of ['bookmarks','discover']){
  const source=readFileSync(new URL('../../tools/wishes/'+file+'.mjs',import.meta.url),'utf8');
  assert.match(source,/bindCollectionCoverLabel\(img,item\.title\)/);
  assert.match(source,/img\.src=u(?:rl)?\.href/);
  assert.match(source,/title\.setAttribute\('data-user-content',''\)/);
 }
 const helper=readFileSync(new URL('../../tools/wishes/collection-social.mjs',import.meta.url),'utf8');
 assert.match(helper,/new WeakMap\(\)/);
 assert.match(helper,/toolya:wishes-locale-change/);
 assert.equal(wishesText('🔖 Bookmark','de'),'🔖 Merken');
});

test('social pages localize visible labels and screen reader attributes reversibly',()=>{
 const page=name=>readFileSync(new URL('../../tools/wishes/'+name+'.html',import.meta.url),'utf8');
 const cases=[
  ['bookmarks','.hero > span','textContent','🌈 SOCIAL SHOPPING · KOSTENLOS ENTDECKEN','🌈 SOCIAL SHOPPING · EXPLORE FOR FREE'],
  ['discover','.hero > span','textContent','🌈 SOCIAL SHOPPING · KOSTENLOS ENTDECKEN','🌈 SOCIAL SHOPPING · EXPLORE FOR FREE'],
  ['bookmarks','#search','placeholder','Thema, Sammlung oder Profil','Topic, collection or profile'],
  ['discover','#search','placeholder','Thema, Sammlung oder Profil','Topic, collection or profile'],
  ['bookmarks','#topics','aria-label','Themenfilter','Topic filter'],
  ['discover','#topics','aria-label','Themenfilter','Topic filter'],
  ['collection','#reactions','aria-label','Sammlung liken und merken','Like and bookmark collection'],
  ['profile','#profileStats','aria-label','Öffentliche Profilstatistiken','Public profile statistics'],
  ['profile','nav.actions','aria-label','Profilaktionen','Profile actions'],
  ['profile','#profileStats > div:nth-child(1) span','textContent','Follower','Followers'],
  ['profile','#profileStats > div:nth-child(2) span','textContent','Folgt','Following'],
  ['profile','#profileStats > div:nth-child(3) span','textContent','Wunschwelten','Collections']
 ];
 for(const [name,selector,field,de,en] of cases){
  const {document}=parseHTML(page(name));
  const el=document.querySelector(selector);
  assert.ok(el,name+' '+selector);
  const read=()=>field==='textContent'?el.textContent:el.getAttribute(field);
  assert.equal(read(),de);
  applyWishLocale(document,'en');assert.equal(read(),en,name+' '+selector);
  applyWishLocale(document,'de');assert.equal(read(),de);
 }
 assert.equal(wishesText('Sammlung wird geladen …','en'),'Loading collection…');
 assert.equal(wishesText('Loading collection…','de'),'Sammlung wird geladen …');
});

test('gift planning, dashboard and report copy is actually selected for localization',()=>{
 const page=name=>parseHTML(readFileSync(new URL('../../tools/wishes/'+name+'.html',import.meta.url),'utf8')).document;
 const cases=[
  ['assistant','✅ Checklisten anlegen','✅ Create checklists'],
  ['assistant','Zur Anmeldung','Go to sign-in'],
  ['cockpit','Aufgaben','Tasks'],
  ['cockpit','Zur Anmeldung','Go to sign-in'],
  ['dashboard','Eigene Reservierungen','My reservations'],
  ['dashboard','Anlassbudgets','Occasion budgets'],
  ['dashboard','Verschenkt','Given'],
  ['planner','Anlassbudgets','Occasion budgets'],
  ['planner','Geplant','Planned'],
  ['planner','Ausgegeben','Spent'],
  ['planner','Verschenkt','Given'],
  ['report','Zeitpunkt','Time'],
  ['report','Aufgabe','Task'],
  ['report','Ereignis','Event'],
  ['report','Änderung','Change'],
  ['social','Follower','Followers'],
  ['social','Likes erhalten','Likes received'],
  ['feed','🌈 SOCIAL SHOPPING · KOSTENLOS ENTDECKEN','🌈 SOCIAL SHOPPING · EXPLORE FOR FREE'],
  ['occasions','🎁 Geschenkplanung & Budget','🎁 Gift planning and budget']
 ];
 for(const [name,de,en] of cases){
  const document=page(name);
  const el=[...document.querySelectorAll('[data-wish-copy]')].find(node=>node.textContent.trim()===de);
  assert.ok(el,name+' '+de);
  applyWishLocale(document,'en');assert.equal(el.textContent.trim(),en,name+' '+de);
  applyWishLocale(document,'de');assert.equal(el.textContent.trim(),de);
 }
 for(const [name,selector,attr,de,en] of [
  ['feed','.feed-tabs','aria-label','Feed auswählen','Choose feed'],
  ['planner','#actual','placeholder','Noch nicht gekauft','Not purchased yet'],
  ['planner','#productQuery','placeholder','Produkt oder Geschenkidee','Product or gift idea']
 ]){
  const document=page(name),el=document.querySelector(selector);
  assert.equal(el.getAttribute(attr),de);
  applyWishLocale(document,'en');assert.equal(el.getAttribute(attr),en);
  applyWishLocale(document,'de');assert.equal(el.getAttribute(attr),de);
 }
});
