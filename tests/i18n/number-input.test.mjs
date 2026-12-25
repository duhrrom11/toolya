import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../../shared/toolya/number-input.js',import.meta.url),'utf8');
const load=(locale='de')=>{const alerts=[],window={__toolyaUILocale:locale,alert:m=>alerts.push(m)};window.window=window;vm.runInNewContext(source,window);return{api:window.toolyaNumberInput,alerts};};
const value=(locale,raw,options)=>{const r=load(locale).api.parse(raw,options);return r.state==='ok'?r.value:r.state;};
for(const locale of ['de','en'])test(`${locale}: clear DE and EN amounts keep their value`,()=>{
 for(const [raw,expected] of [['42,80',42.8],['42.80',42.8],['7,5',7.5],['1.234,56',1234.56],['1,234.56',1234.56],['1 234,56',1234.56],['1.234.567',1234567],['1500',1500],['0,07',.07],['0.380',.38],['42,80 €',42.8],['€ 42.80',42.8],['85400 km',85400]])assert.equal(value(locale,raw),expected,raw);
});
test('ambiguous thousands are never guessed',()=>{
 for(const locale of ['de','en'])for(const raw of ['1.500','1,500','85.400','999,999','42,805'])assert.equal(value(locale,raw),'ambiguous',raw);
});
test('three-decimal readings accept the decimal sign of the chosen language only',()=>{
 assert.equal(value('de','123,456',{decimals:3}),123.456);assert.equal(value('de','123.456',{decimals:3}),'ambiguous');
 assert.equal(value('en','123.456',{decimals:3}),123.456);assert.equal(value('en','123,456',{decimals:3}),'ambiguous');
 for(const locale of ['de','en'])assert.equal(value(locale,'45230.125',{decimals:3}),45230.125);
});
test('invalid text, signs and precision are rejected',()=>{
 for(const raw of ['abc','1e3','12.34.56','1.23,45','42,8051','--5','5,','Infinity','NaN','99999999999999999999','1.2345,6'])assert.equal(value('de',raw),'invalid',raw);
 assert.equal(value('de','-5'),'invalid');assert.equal(value('de','-5,50',{negative:true}),-5.5);assert.equal(value('de','  '),'empty');
});
test('stored values survive editing in both languages',()=>{
 for(const locale of ['de','en']){const {api,alerts}=load(locale);for(const stored of [0,.07,42.8,1234.56,1500,1.23456,123.456])assert.equal(api.check(api.format(stored),{original:stored}),stored);assert.equal(alerts.length,0);}
});
test('messages offer both concrete readings in the chosen language',()=>{
 const de=load('de');assert.equal(de.api.check('1.500'),undefined);assert.match(de.alerts[0],/„1\.500“ ist nicht eindeutig\. Schreibe 1500 oder 1,50\./);
 const en=load('en');assert.equal(en.api.check('1,500'),undefined);assert.match(en.alerts[0],/“1,500” is not clear\. Enter 1500 or 1\.50\./);
 assert.equal(de.api.check('',{empty:0}),0);assert.ok(Number.isNaN(de.api.check(null)));assert.equal(de.alerts.length,1);
});
test('every tool using the reader loads the shared script before its page code',()=>{
 for(const tool of ['budget','housemates','car','parking','pet-health','loans','moving','meters']){const html=fs.readFileSync(new URL(`../../tools/${tool}/index.html`,import.meta.url),'utf8');
  assert.ok(html.indexOf('shared/toolya/number-input.js')>0&&html.indexOf('shared/toolya/number-input.js')<html.indexOf('toolyaNumberInput.'),tool);
  assert.doesNotMatch(html,/<input[^>]*type="number"[^>]*step="0\.0/,tool);assert.doesNotMatch(html,/parseFloat\([^;\n]*replace\('?,/,tool);}
});
test('odometer groups are always thousands',()=>{
 for(const locale of ['de','en'])for(const [raw,expected] of [['85.400',85400],['85,400',85400],['125.000 km',125000],['85400',85400],['85400,5',85400.5]])assert.equal(value(locale,raw,{decimals:1,grouped:true}),expected,raw);
});
test('gift planner amounts use the shared reader in the wishes language',()=>{
 const file=name=>fs.readFileSync(new URL('../../tools/wishes/'+name,import.meta.url),'utf8'),html=file('planner.html'),planner=file('gift-planner.mjs');
 for(const id of ['budgetAmount','planned','actual'])assert.match(html,new RegExp('<input id="'+id+'" type="text" inputmode="decimal"'));
 assert.ok(html.indexOf('shared/toolya/number-input.js')>0);
 const line=planner.match(/^const number=.*;$/m)[0],notice=planner.match(/^const amountNotice=.*;$/m)[0];
 for(const [locale,raw,expected] of [['de','42,80',42.8],['de','1.234,56',1234.56],['de','1.500',null],['en','42.80',42.8],['en','1,234.56',1234.56],['en','1,500',null],['de','-1',null],['de','0',0]]){
  const window={__toolyaWishesLocale:locale};vm.runInNewContext(source,{window});
  const context={toolyaNumberInput:window.toolyaNumberInput,reader:window.toolyaNumberInput,$:()=>({value:raw})};context.globalThis=context;
  const api=vm.runInNewContext(line+notice+'({number,amountNotice})',context);
  assert.equal(api.number('planned'),expected,locale+raw);
  if(expected===null&&raw!=='-1')assert.match(api.amountNotice('planned','x'),locale==='de'?/nicht eindeutig\. Schreibe 1500 oder 1,50/:/not clear\. Enter 1500 or 1\.50/);
 }
});
test('whole grams and millilitres read three digits as thousands, other units as decimals',()=>{
 const api=load('de').api;
 for(const [raw,unit,expected] of [['1.500','g',1500],['1,500','ml',1500],['1.500','G',1500],['1,500','kg',1.5],['1.500','l',1.5],['0,125','g',.125],['12,5','g',12.5],['250','g',250],['1.500','',1.5],['2','TL',2]])assert.equal(api.quantity(raw,unit),expected,raw+unit);
 assert.ok(Number.isNaN(api.quantity('','g')));
});
