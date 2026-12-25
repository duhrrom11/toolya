import {numberInputFor} from './number-input-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';
import {applyToolInterfaceLocale} from '../../shared/toolya/i18n/interface.mjs';

const html=readFileSync(new URL('../../tools/baking/index.html',import.meta.url),'utf8');
function extract(start,end){
 const a=html.indexOf(start),b=html.indexOf(end,a+1);
 assert.ok(a>=0&&b>a,start);
 return html.slice(a,b);
}
const source=extract('function formatBakingDisplayNumber(','function updateSlices(')+'\n'+
 extract('function escapeRecipeHtml(','function displaySavedRecipeDate(')+'\n'+
 extract('function renderRecipePreview(','function calculateRecipe(');

test('calculator presentation formats decimals in DE and EN without changing machine factor',()=>{
 const window={__toolyaUILocale:'de'};window.toolyaNumberInput=numberInputFor({window});
 const {formatBakingDisplayNumber}=runInNewContext(source+'\n({formatBakingDisplayNumber})',{window});
 assert.equal(formatBakingDisplayNumber(1234.5,1),'1.234,5');
 assert.equal(formatBakingDisplayNumber(1200,1,0),'1.200');
 window.__toolyaUILocale='en';
 assert.equal(formatBakingDisplayNumber(1234.5,1),'1,234.5');
 assert.equal(formatBakingDisplayNumber(1200,1,0),'1,200');
});

test('recipe preview re-renders localized quantities without changing private ingredients or HTML safety',()=>{
 const {document}=parseHTML('<html><body>'+
  '<input id="recipe-name" value="Omas <geheime> Torte">'+
  '<textarea id="recipe-input">1000.5 g Omas Spezialmehl\n1500 g <img onerror=alert(1)> Kakao\n1 Ei Omas Eigelb</textarea>'+
  '<select id="unit-system"><option value="metric">Metric</option></select>'+
  '<span id="res-factor"></span><div id="print-card"></div></body></html>');
 const factor=document.querySelector('#res-factor');
 Object.defineProperty(factor,'innerText',{configurable:true,value:'0.75'});
 const window={__toolyaUILocale:'de'};window.toolyaNumberInput=numberInputFor({window});
 const {renderRecipePreview}=runInNewContext(source+'\n({renderRecipePreview})',{document,window});
 const name=document.querySelector('#recipe-name'),recipe=document.querySelector('#recipe-input');
 const raw=recipe.value,privateName=name.value;
 renderRecipePreview();
 assert.match(document.querySelector('#print-card').textContent,/750,4g Omas Spezialmehl/);
 assert.match(document.querySelector('#print-card').textContent,/1\.125g/);
 assert.match(document.querySelector('#print-card').textContent,/1 Ei Omas Eigelb/);
 assert.equal(document.querySelector('#print-card img'),null,'source ingredient markup must be escaped');
 window.__toolyaUILocale='en';
 renderRecipePreview();
 assert.match(document.querySelector('#print-card').textContent,/750.4g Omas Spezialmehl/);
 assert.match(document.querySelector('#print-card').textContent,/1,125g/);
 assert.match(document.querySelector('#print-card').textContent,/1 egg Omas Eigelb/);
 assert.match(document.querySelector('#print-card').textContent,/Factor ×0.75/);
 window.__toolyaUILocale='de';
 renderRecipePreview();
 assert.match(document.querySelector('#print-card').textContent,/Faktor ×0,75/);
 assert.equal(recipe.value,raw);
 assert.equal(name.value,privateName);
 assert.equal(factor.innerText,'0.75');
});

test('only a newly saved unnamed recipe gets a localized default title; the original text is untouched',()=>{
 const sourceSave=extract('function calculateRecipe(','let bakingCloudReady');
 const window={__toolyaUILocale:'en'};
 const fields={
  'recipe-name':{value:''},
  'recipe-input':{value:'Private Zutaten: 300 g Mehl'},
  'res-factor':{innerText:'1.25'}
 };
 const records=[];
 const document={getElementById:id=>fields[id]};
 const {calculateRecipe}=runInNewContext(sourceSave+'\n({calculateRecipe})',{
  window,document,calculateAll(){},renderRecipePreview(){},
  saveRecipeToStorage(...args){records.push(args)}
 });
 calculateRecipe();
 assert.deepEqual(records[0],['Untitled recipe','Private Zutaten: 300 g Mehl',1.25]);
 window.__toolyaUILocale='de';
 calculateRecipe();
 assert.deepEqual(records[1],['Unbenanntes Rezept','Private Zutaten: 300 g Mehl',1.25]);
 fields['recipe-name'].value='Omas privater Kuchen';
 window.__toolyaUILocale='en';
 calculateRecipe();
 assert.deepEqual(records[2],['Omas privater Kuchen','Private Zutaten: 300 g Mehl',1.25]);
 assert.equal(fields['recipe-input'].value,'Private Zutaten: 300 g Mehl');
});

test('baking display-only scaling labels round-trip without changing machine factor or recipe input',()=>{
 assert.match(html,/data-tool-en="Recipe quantity">Rezeptmenge<\/span>/);
 assert.match(html,/data-tool-en="Factor">Faktor<\/span>/);
 assert.match(html,/document\.getElementById\('factor-display'\)\.innerText = '× ' \+ formatBakingDisplayNumber\(factor, 2\)/);
 assert.match(html,/res\.innerText = formatBakingDisplayNumber\(g, 1, 0\) \+ ' g'/);
 const {document}=parseHTML('<html><body><main id="main-content">'+
  '<div><span data-tool-en="Recipe quantity">Rezeptmenge</span>: <span id="factor-display">× 1.00</span></div>'+
  '<span data-tool-en="Factor">Faktor</span>'+
  '<input id="recipe-input" value="Omas geheime Zutaten"></main></body></html>');
 const labels=[...document.querySelectorAll('[data-tool-en]')];
 const scale=document.querySelector('#factor-display');
 const recipe=document.querySelector('#recipe-input');
 for(const [locale,expected] of [['en',['Recipe quantity','Factor']],['de',['Rezeptmenge','Faktor']]]){
  applyToolInterfaceLocale(document,'baking',locale);
  assert.deepEqual(labels.map(el=>el.textContent),expected);
  assert.equal(document.querySelector('#factor-display'),scale);
  assert.equal(scale.textContent,'× 1.00');
  assert.equal(recipe.value,'Omas geheime Zutaten');
 }
});


test('recognized recipe units translate regardless of capitalization without rewriting source',()=>{
 const {document}=parseHTML('<html><body><input id="recipe-name" value="Privates Rezept"><textarea id="recipe-input"></textarea><select id="unit-system"><option value="metric">Metric</option><option value="imperial">Imperial</option></select><span id="res-factor"></span><div id="print-card"></div></body></html>');
 const recipe=document.querySelector('#recipe-input');
 const original='2 tl Omas Vanille\n3 eL Private Mischung\n4 STÜCK Apfel\n2 pck Backpulver\n250 G Spezialmehl\n1 Ei Eigelb';
 recipe.value=original;
 const factor=document.querySelector('#res-factor');
 Object.defineProperty(factor,'innerText',{configurable:true,value:'1.00'});
 const units=document.querySelector('#unit-system');
 let system='metric';
 Object.defineProperty(units,'value',{get:()=>system});
 const window={__toolyaUILocale:'de'};window.toolyaNumberInput=numberInputFor({window});
 const {renderRecipePreview}=runInNewContext(source+'\n({renderRecipePreview})',{document,window});
 const preview=()=>{renderRecipePreview();return document.querySelector('#print-card').textContent;};
 assert.match(preview(),/2tl Omas Vanille/);
 window.__toolyaUILocale='en';
 const english=preview();
 for(const expected of ['2 tsp Omas Vanille','3 tbsp Private Mischung','4 pcs Apfel','2 packets Backpulver','250G Spezialmehl','1 egg Eigelb'])assert.ok(english.includes(expected),expected);
 system='imperial';
 assert.match(preview(),/8\.82 oz Spezialmehl/);
 window.__toolyaUILocale='de';
 assert.match(preview(),/8,82 oz Spezialmehl/);
 system='metric';
 assert.match(preview(),/2tl Omas Vanille/);
 assert.equal(recipe.value,original);
 assert.equal(document.querySelector('#recipe-name').value,'Privates Rezept');
 assert.equal(factor.innerText,'1.00');
});


test('sugar substitute display uses locale-specific number grouping without changing amounts or choices',()=>{
 const fields={
  'sugar-input':{value:'2500.5'},
  'sugar-type':{value:'erythrit'},
  'sugar-result':{innerText:''},
  'sugar-tip':{innerText:''}
 };
 const window={__toolyaUILocale:'de'};window.toolyaNumberInput=numberInputFor({window});
 const {calculateSugar}=runInNewContext(extract('function formatBakingDisplayNumber(','function updateSlices(')+'\n'+extract('function calculateSugar(','function checkClimate(')+'\n({calculateSugar})',{
  window,document:{getElementById:id=>fields[id]}
 });
 for(const [type,de,en] of [
  ['erythrit','3.501 g (grober Richtwert)','3,501 g (rough estimate)'],
  ['honey','2.000 g (Flüssigkeit im Teig um 20 ml reduzieren)','2,000 g (reduce batter liquid by 20 ml)'],
  ['xylit','2.500,5 g','2,500.5 g'],
  ['stevia','12,5 TL Konzentrat','12.5 tsp concentrate']
 ]){
  fields['sugar-type'].value=type;
  for(const [locale,expected] of [['de',de],['en',en],['de',de]]){
   window.__toolyaUILocale=locale;calculateSugar();
   assert.equal(fields['sugar-result'].innerText,expected);
   assert.ok(fields['sugar-tip'].innerText);
   assert.equal(fields['sugar-input'].value,'2500.5');
   assert.equal(fields['sugar-type'].value,type);
  }
 }
});
