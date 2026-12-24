import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resizeRecipeLines } from '../../shared/toolya/i18n/recipe-resize.mjs';

test('whole recipe scaling preserves names, units and order in both locales',()=>{
 assert.equal(resizeRecipeLines('200 g Mehl\n150 ml Milch\n2 Eier',1.16,'de-DE'),'232 g Mehl\n174 ml Milch\n2,32 Eier');
 assert.equal(resizeRecipeLines('250 g flour\n100 ml milk\n2 eggs',0.64,'en-GB'),'160 g flour\n64 ml milk\n1.28 eggs');
 assert.equal(resizeRecipeLines('0 g salt\n1,5 tsp yeast\n\n2.5 g sugar',2,'en-GB'),'0 g salt\n3 tsp yeast\n5 g sugar');
});
test('malformed lines fail atomically with the original line number',()=>{
 for(const bad of ['1/2 cup flour','1 1/2 cups flour','-2 g flour','1-2 eggs','1e3 g flour','1 000 g flour','200','1000001 g flour','2 <img>']){
  assert.throws(()=>resizeRecipeLines('200 g flour\n\n'+bad,2),{name:'RangeError',message:'3'});
 }
 assert.throws(()=>resizeRecipeLines('2 eggs',0),RangeError);
 assert.throws(()=>resizeRecipeLines('x'.repeat(8001),2),RangeError);
});
test('small quantities stay nonzero and literal ingredient text is returned',()=>{
 assert.equal(resizeRecipeLines('0.00001 g salt',0.1,'en-GB'),'0.000001 g salt');
 assert.equal(resizeRecipeLines('2 g <script>test</script>',2,'en-GB'),'4 g <script>test</script>');
});
test('both guide pages expose labeled masked optional inputs and localized results',()=>{
 for(const path of ['backform-rechner/index.html','en/cake-pan-calculator/index.html']){
  const html=readFileSync(new URL('../../'+path,import.meta.url),'utf8');
  assert.match(html,/label for="recipe-batch-(?:de|en)"/);
  assert.match(html,/<textarea[^>]+data-recipe-batch[^>]+data-clarity-mask="true"[^>]+aria-describedby=/);
  assert.match(html,/data-recipe-result aria-live="polite"/);
  assert.match(html,/recipe-resize\.mjs/);
 }
 const js=readFileSync(new URL('../../shared/toolya/i18n/recipe-resize.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(js,/\b(?:fetch|localStorage|sessionStorage|XMLHttpRequest|sendBeacon|innerHTML)\b/);
});
test('public recipe scaling keeps whole grams and millilitres written with a thousands sign',()=>{
 assert.equal(resizeRecipeLines('1.500 g Mehl\n1,500 ml Milk\n1,500 kg Mehl\n0,125 g Safran',2,'de'),'3000 g Mehl\n3000 ml Milk\n3 kg Mehl\n0,25 g Safran');
});
