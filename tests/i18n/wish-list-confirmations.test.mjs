import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

test('wish list confirmation copy is bilingual and carries through the original names and counts',async()=>{
 const source=await readFile(new URL('../../tools/wishes/lists-dashboard.mjs',import.meta.url),'utf8');
 const selector=source.match(/^const listPrompt=.*;$/m)?.[0];
 assert.ok(selector);
 const expressions=Array.from(source.matchAll(/(?:window\.)?confirm\((listPrompt\(.+?\))\)\)return;/g),m=>m[1]);
 assert.equal(expressions.length,5,'archive, duplicate, delete, bulk move, and single move');
 const sample={
  list:{title:'Geschenke & „Notizen“'},
  originalIds:['a','b'],
  targets:['w'],
  skipped:1,
  source:{title:'Familie — privat'},
  target:{title:'Anlass speichern'}
 };
 const render=locale=>expressions.map(expr=>runInNewContext(selector+'\n'+expr,{...sample,language:()=>locale}));
 const de=render('de'),en=render('en');
 assert.equal(de[0],'Liste „Geschenke & „Notizen““ archivieren? Die Wünsche bleiben erhalten.');
 assert.equal(en[0],'Archive the list “Geschenke & „Notizen“”? The wishes will be kept.');
 assert.equal(en[1],'Duplicate the list “Geschenke & „Notizen“” with 2 assignments? The wishes themselves will not be copied.');
 assert.match(en[2],/^Delete the list .+ The wishes themselves will be kept\.$/);
 assert.equal(en[3],'Move 1 wish from “Familie — privat” to “Anlass speichern”? Skipping 1 selected wish that is not assigned to the source list. The wishes will be kept. Stopping takes effect before the next wish. If an error occurs, a wish may remain in both lists.');
 assert.equal(en[4],'Move the wish from “Familie — privat” to “Anlass speichern”? The wish will be kept; the move takes place in two steps.');
 for(const [i,msg] of de.entries())assert.notEqual(msg,en[i]);
});

test('share confirmation and export footer keep the privacy and verification warnings in English',async()=>{
 const source=await readFile(new URL('../../tools/wishes/lists-dashboard.mjs',import.meta.url),'utf8');
 const selector=source.match(/^const listPrompt=.*;$/m)?.[0];
 const prompt=source.match(/const promptText=(listPrompt\([\s\S]*?\));/)?.[1];
 const footer=source.match(/(listPrompt\('Geteilt als Textkopie[^'\n]+'\s*,\s*'[^'\n]+?'\))/)?.[1];
 assert.ok(prompt&&footer);
 const render=(expr,locale)=>runInNewContext(selector+'\n'+expr,{language:()=>locale});
 assert.match(render(prompt,'en'),/Recipients can read the copied information even if the collection is private/);
 assert.match(render(prompt,'de'),/Auch bei privaten Listen können Empfänger die kopierten Informationen lesen/);
 assert.equal(render(footer,'en'),'Shared as a text copy from Toolya Wishes. Prices and availability have not been verified.');
});

test('current public Amazon directory shows its no-results message in English',async()=>{
 const {wishesText}=await import('../../shared/toolya/i18n/wishes-copy.mjs');
 const de="Keine passende öffentliche Amazon-Wunschliste im Verzeichnis gefunden. Prüfe die Schreibweise oder entferne Filter. Nicht alle öffentlichen Amazon-Listen sind bereits erfasst.";
 assert.ok((await readFile(new URL('../../tools/wishes/public-amazon.mjs',import.meta.url),'utf8')).includes(de));
 assert.equal(wishesText(de,'en'),"No matching public Amazon wish list was found in the directory. Check the spelling or remove filters. The directory does not include every public Amazon wish list.");
 assert.equal(wishesText(de,'de'),de);
});
