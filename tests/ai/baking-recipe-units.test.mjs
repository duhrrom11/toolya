import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../../tools/baking/index.html',import.meta.url),'utf8');
test('recipe preview separates mass from volume and distinguishes US and UK measures without saving',()=>{
 const start=source.indexOf('function renderRecipePreview()');
 const end=source.indexOf('function calculateRecipe()',start);
 assert.ok(start>=0&&end>start);
 const raw='28.349523125 g flour\n236.5882365 ml milk\n1 fl oz (UK) water\n1 lb sugar';
 const elements={'recipe-input':{value:raw},'res-factor':{innerText:'1'},'recipe-name':{value:'Cake'},'unit-system':{value:'imperial'},'print-card':{}};
 const ctx={document:{getElementById:id=>elements[id]},window:{__toolyaUILocale:'en'},escapeRecipeHtml:s=>s,formatBakingDisplayNumber:(v,d)=>Number(v).toFixed(d)};
 const render=runInNewContext(source.slice(start,end)+';renderRecipePreview',ctx);
 render();assert.match(elements['print-card'].innerHTML,/1\.00 oz<\/span> flour/);assert.match(elements['print-card'].innerHTML,/1\.00 cups \(US\)<\/span> milk/);
 elements['unit-system'].value='uk';render();assert.match(elements['print-card'].innerHTML,/1\.00 fl oz \(UK\)<\/span> water/);
 elements['unit-system'].value='metric';render();assert.match(elements['print-card'].innerHTML,/453\.59 g<\/span> sugar/);
 assert.equal(elements['recipe-input'].value,raw);
 assert.match(source,/id="unit-system" onchange="renderRecipePreview\(\)"/);
});
