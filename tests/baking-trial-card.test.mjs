import test from 'node:test';
import assert from 'node:assert/strict';
import {trialPlan,trialCard,panGeometry} from '../tools/baking/trial-card.mjs';
const a={pan:'20 cm round',minutes:37,temperature:170};
const b={pan:'22 cm square',minutes:42,temperature:180};
test('several differences require choosing just one variable and keep the first trial baseline',()=>{
 assert.equal(trialPlan(a,b,'second','').mode,'choose');
 assert.deepEqual(trialPlan(a,b,'second','minutes').next,{...a,minutes:42});
 assert.deepEqual(trialPlan(a,b,'first','temperature').next,{...a,temperature:180});
 assert.equal(trialPlan(a,b,'none','pan').mode,'isolate');
});
test('one known difference can be repeated or used as a control without mutating notes',()=>{
 const next={...a,pan:'20 CM ROUND',minutes:41};
 assert.equal(trialPlan(a,next,'second','').mode,'repeat-preferred');
 assert.deepEqual(trialPlan(a,next,'second','').next,{...a,minutes:41});
 assert.deepEqual(trialPlan(a,next,'none','').next,a);
 assert.deepEqual(trialPlan(a,a,'none','').changed,[]);
 assert.equal(a.minutes,37);
});
test('invalid inputs are rejected and generated print cards escape user text',()=>{
 for(const bad of [{...a,pan:''},{...a,minutes:-1},{...a,temperature:NaN}]){
  assert.throws(()=>trialPlan(a,bad,'none',''));
 }
 assert.throws(()=>trialCard('Recipe',trialPlan(a,b,'second','')));
 const html=trialCard('<em>Recipe</em>',trialPlan(a,b,'none','minutes'),true);
 assert.match(html,/&lt;em&gt;Recipe&lt;\/em&gt;/);
 assert.doesNotMatch(html,/<em>Recipe|https?:|<script/);
 assert.match(html,/Bake time \(min\)<\/dt><dd>42/);
});
test('Fahrenheit values stay explicit, and the card prints the chosen comparison criterion',()=>{
 const first={...a,temperature:350}, second={...b,temperature:375};
 const plan=trialPlan(first,second,'none','temperature','°F','color');
 const html=trialCard('Cake',plan,true);
 assert.match(html,/Oven setting \(°F\)<\/dt><dd>375/);
 assert.match(html,/Baseline from trial 1: Oven setting \(°F\): 350/);
 assert.match(html,/What to observe: Browning/);
 assert.throws(()=>trialPlan({...first,temperature:53},second,'none','temperature','°F','color'));
});

const round=(width,height=4,layers=1)=>({shape:'round',width,height,layers});
test('pan geometry compares diameter, fill height and equal-size layers without changing the trial',()=>{
 const geometry=panGeometry(round(20),round(24));
 assert.ok(Math.abs(geometry.ratio-1.44)<1e-12);
 assert.ok(Math.abs(panGeometry(round(20),round(24,8,2)).ratio-5.76)<1e-12);
 assert.equal(panGeometry({shape:'rectangle',width:20,length:10,height:4,layers:2},{shape:'rectangle',width:10,length:20,height:4,layers:1}).ratio,.5);
 assert.ok(Math.abs(panGeometry(round('7.8740'),round('9.4488'),'in').ratio-1.44)<1e-4);
 const plan=trialPlan(a,b,'none','minutes');
 const html=trialCard('Cake',plan,true,geometry);
 assert.match(html,/Geometric quantity factor: × 1.44/);
 assert.match(html,/No automatic conversion to grams or baking time/);
 assert.match(html,/<dd>42<\/dd>/);
 assert.doesNotMatch(trialCard('Cake',plan,true),/Geometric quantity factor/);
 assert.match(trialCard('Kuchen',plan,false,geometry),/Geometrischer Mengenfaktor: × 1,44/);
});
test('invalid geometry is rejected rather than estimated',()=>{
 for(const bad of [{...round(20),shape:'other'},round(0),round(-1),round(20,0),round(20,4,0),round(20,4,13),round(20,4,1.5),{...round(20),shape:'rectangle',length:''},round('NaN')]){
  assert.throws(()=>panGeometry(round(20),bad));
 }
 assert.throws(()=>panGeometry(round(20),round(24),'kg'));
});
