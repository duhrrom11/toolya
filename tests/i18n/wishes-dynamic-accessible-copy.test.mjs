import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {applyWishLocale} from '../../shared/toolya/i18n/wishes-dom.mjs';
const source=readFileSync(new URL('../../shared/toolya/i18n/wishes-entry.mjs',import.meta.url),'utf8');
test('Wishes observer subscribes to dynamic accessible copy only',()=>{
 const start=source.indexOf('observer.observe(document.body,');
 const end=source.indexOf(';',start);
 assert.ok(start>=0&&end>start);
 let options;
 new Function('observer','document',source.slice(start,end))({observe(_,value){options=value}},{body:{}});
 assert.equal(options.attributes,true);
 assert.deepEqual(options.attributeFilter,['aria-label','title','placeholder']);
 assert.equal(options.subtree,true);
});
test('attribute-only updates translate without altering values or user content',()=>{
 const {document}=parseHTML('<html><body><button aria-label="Sammlung liken">🤍 2 Likes</button><input placeholder="Thema, Sammlung oder Profil" value="Speichern"><h3 data-user-content title="Speichern">Speichern</h3></body></html>');
 const button=document.querySelector('button'),input=document.querySelector('input'),heading=document.querySelector('h3');
 applyWishLocale(document,'en');assert.equal(button.getAttribute('aria-label'),'Like collection');
 button.setAttribute('aria-label','Like entfernen');applyWishLocale(document,'en');
 assert.equal(button.getAttribute('aria-label'),'Remove like');assert.equal(button.textContent,'🤍 2 Likes');
 assert.equal(input.value,'Speichern');assert.equal(heading.title,'Speichern');assert.equal(heading.textContent,'Speichern');
 applyWishLocale(document,'de');assert.equal(button.getAttribute('aria-label'),'Like entfernen');assert.equal(input.value,'Speichern');
});
