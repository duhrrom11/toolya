import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {applyWishLocale} from '../../shared/toolya/i18n/wishes-dom.mjs';

test('wish list labels follow locale without translating private values or skipping their option labels',async()=>{
 const {document,window}=parseHTML('<html><body><h3 id="note">Note</h3><select id="destination"><option value="private">Nur für mich</option></select></body></html>');
 const previous=globalThis.document,oldLocale=globalThis.__toolyaWishesLocale;
 globalThis.document=document;
 globalThis.__toolyaWishesLocale='en';
 try{
  const {bindDisplay,ui}=await import('../../tools/wishes/display-format.mjs');
  const note=document.querySelector('#note'),destination=document.querySelector('#destination');
  // Simulate a user-entered title/note that looks exactly like translated UI copy.
  const userText='Keine Notiz vorhanden.';
  bindDisplay(note,()=>userText);
  bindDisplay(destination,()=>ui('Zielliste für ')+userText,'aria-label',{protectSubtree:false});
  applyWishLocale(document,'en');
  assert.equal(note.textContent,userText);
  assert.equal(destination.getAttribute('aria-label'),'Destination list for '+userText);
  assert.equal(destination.querySelector('option').textContent,'Only me');
  assert.equal(destination.querySelector('option').value,'private');
  assert.equal(ui('Wunsch in dieser Liste'),'wish in this list');
  globalThis.__toolyaWishesLocale='de';
  document.dispatchEvent(new window.Event('toolya:wishes-locale-change'));
  applyWishLocale(document,'de');
  assert.equal(note.textContent,userText);
  assert.equal(destination.getAttribute('aria-label'),'Zielliste für '+userText);
  assert.equal(destination.querySelector('option').textContent,'Nur für mich');
  assert.equal(destination.querySelector('option').value,'private');
 }finally{
  if(previous===undefined)delete globalThis.document;else globalThis.document=previous;
  if(oldLocale===undefined)delete globalThis.__toolyaWishesLocale;else globalThis.__toolyaWishesLocale=oldLocale;
 }
});
