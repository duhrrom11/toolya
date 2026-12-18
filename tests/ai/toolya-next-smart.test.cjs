const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../../docs/ai/prototypes/toolya-next/index.html'),'utf8');
const code=html.split('// SMART PROJECT CORE START')[1].split('// SMART PROJECT CORE END')[0];
const {validateSmartProject,smartTotals}=vm.runInThisContext(code+'\n;({validateSmartProject,smartTotals})');
const p={version:1,kind:'project',name:'Test',from:260,to:260,extraA:1000,extraB:500,ingredients:[{name:'Mehl',pack:10000,price:200,a:6000,b:5000},{name:'Butter',pack:2500,price:300,a:7500,b:5000},{name:'Schokolade',pack:2000,price:400,a:5000,b:3000},{name:'Zucker',pack:10000,price:180,a:3000,b:2500}],tasks:[{name:'Vorbereiten',a:45,b:30},{name:'Backen',a:75,b:65},{name:'Dekorieren',a:120,b:49}]};
test('consumed cost, whole pack purchase and active time are separate',()=>{
 const t=smartTotals(p);assert.equal(t.a.material,3074);assert.equal(t.b.material,1845);assert.equal(t.a.purchase,2480);assert.equal(t.b.purchase,1780);assert.equal(t.a.minutes,240);assert.equal(t.b.minutes,144);
});
test('area scaling rounds conservatively; labor remains user-defined',()=>{
 const t=smartTotals({...p,to:200});assert.equal(t.a.rows[0].grams10,3551);assert.equal(t.a.rows[0].used,72);assert.equal(t.a.rows[0].packs,1);assert.equal(t.a.minutes,240);assert.equal(p.to,260);
});
test('one shared pack price updates both variants, input remains unchanged',()=>{
 const q=structuredClone(p);q.ingredients[0].price=400;const t=smartTotals(q);assert.equal(t.a.material,3194);assert.equal(t.b.material,1945);assert.equal(p.ingredients[0].price,200);
});
test('file schema rejects unknown versions, duplicate names, invalid amounts and times',()=>{
 assert.throws(()=>validateSmartProject({...p,version:2}),RangeError);assert.throws(()=>validateSmartProject({...p,ingredients:[p.ingredients[0],{...p.ingredients[0],name:'mehl'}]}),RangeError);assert.throws(()=>validateSmartProject({...p,ingredients:[{...p.ingredients[0],price:-1}]}),RangeError);assert.throws(()=>validateSmartProject({...p,ingredients:[{...p.ingredients[0],pack:0}]}),RangeError);assert.throws(()=>smartTotals({...p,tasks:[{name:'Null',a:0,b:1}]}),RangeError);assert.throws(()=>smartTotals({...p,from:10,to:2000}),RangeError);
});
test('normalization strips unknown fields and does not mutate imported data',()=>{
 const q={...p,kind:'blocks',future:'ignore',ingredients:p.ingredients.map(r=>({...r,unknown:1}))};const clean=validateSmartProject(q);assert.equal(clean.kind,'blocks');assert.equal(clean.from,260);assert.equal(clean.future,undefined);assert.equal(clean.ingredients[0].unknown,undefined);assert.equal(q.ingredients[0].unknown,1);
});
