import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';

const source=readFileSync(new URL('../../tools/baking/backstudio.js',import.meta.url),'utf8');

test('Backstudio shopping locale refresh preserves controls, private titles, links and stored state',()=>{
 const start=source.indexOf('const shoppingLocaleRows=new WeakMap();');
 const end=source.indexOf('function exportShopping(){',start);
 assert.ok(start>=0&&end>start);
 const {document}=parseHTML('<html><body><div id="bs-shopping-items"></div></body></html>');
 const data={shopping:[{id:'a',title:'Private <Mehl>',query:'Mehl & Backen',done:false},{id:'b',title:'Omas Zucker',query:'Zucker',done:true}]};
 const before=JSON.stringify(data);
 let saves=0;
 const window={__toolyaUILocale:'de'};
 const ctx={document,window,data,el:id=>document.getElementById(id),
  ui:(de,en)=>window.__toolyaUILocale==='en'?en:de,
  make:(tag,where,content)=>{const n=document.createElement(tag);if(content!==undefined)n.textContent=content;where.append(n);return n},
  amazon:q=>'https://www.amazon.de/s?k='+encodeURIComponent(q)+'&tag=duhrrom-21',
  save:()=>saves++
 };
 const {renderShopping,refreshShoppingLocale}=runInNewContext(source.slice(start,end)+'\n({renderShopping,refreshShoppingLocale})',ctx);
 renderShopping();
 const root=document.getElementById('bs-shopping-items');
 const rows=[...root.children],checks=rows.map(row=>row.querySelector('input')),links=rows.map(row=>row.querySelector('a')),buttons=rows.map(row=>row.querySelector('button'));
 const urls=links.map(a=>a.getAttribute('href'));
 for(const [locale,completed,remove,ad,title] of [
  ['en',' completed',' remove','🔎 Amazon · Ad','Advertisement – Amazon affiliate link'],
  ['de',' erledigt',' entfernen','🔎 Amazon · Anzeige','Anzeige – Amazon-Partnerlink mit Partner-ID'],
  ['en',' completed',' remove','🔎 Amazon · Ad','Advertisement – Amazon affiliate link']
 ]){
  window.__toolyaUILocale=locale;refreshShoppingLocale();
  assert.equal(root.children.length,2);
  for(let n=0;n<rows.length;n++){
   assert.equal(root.children[n],rows[n]);
   assert.equal(rows[n].querySelector('input'),checks[n]);
   assert.equal(rows[n].querySelector('a'),links[n]);
   assert.equal(rows[n].querySelector('button'),buttons[n]);
   assert.equal(checks[n].getAttribute('aria-label'),data.shopping[n].title+completed);
   assert.equal(buttons[n].getAttribute('aria-label'),data.shopping[n].title+remove);
   assert.equal(links[n].textContent,ad);assert.equal(links[n].title,title);
   assert.equal(links[n].getAttribute('href'),urls[n]);
   assert.equal(links[n].rel,'noopener noreferrer sponsored');
   assert.equal(rows[n].querySelector('span').textContent,data.shopping[n].title);
   assert.equal(checks[n].checked,data.shopping[n].done);
  }
  assert.equal(root.querySelector('mehl'),null);
  assert.equal(JSON.stringify(data),before);assert.equal(saves,0);
 }
 checks[0].checked=true;checks[0].onchange();
 assert.equal(data.shopping[0].done,true);assert.equal(saves,1);
 root.querySelector('button').onclick();
 assert.equal(data.shopping.length,1);assert.equal(saves,2);
 root.querySelector('button').onclick();
 const empty=root.firstChild;assert.equal(empty.textContent,'Your shopping list is empty.');
 window.__toolyaUILocale='de';refreshShoppingLocale();
 assert.equal(root.firstChild,empty);assert.equal(empty.textContent,'Deine Einkaufsliste ist leer.');assert.equal(saves,3);
 const listener=source.slice(source.indexOf("document.addEventListener('toolya:locale-change'"));
 assert.match(listener,/refreshShoppingLocale\(\)/);
 assert.doesNotMatch(listener,/renderShopping\(\)/);
});
