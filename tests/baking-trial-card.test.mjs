import test from 'node:test';
import assert from 'node:assert/strict';
import {trialPlan,trialCard} from '../tools/baking/trial-card.mjs';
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
