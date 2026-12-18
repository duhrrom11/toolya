const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../../docs/ai/prototypes/toolya-next/index.html'),'utf8');
const source=html.match(/function priceImpact\([\s\S]*?\n\}/)[0];
const impact=vm.runInThisContext('('+source+')');
const a={minimum:11700,direct:3700};
const b={minimum:8500,direct:3700};
test('signature test price preserves original economics',()=>{
 assert.deepEqual(impact(a,8500,240,0,8500),{delta:-3200,wage:1200,withinBudget:true});
 assert.deepEqual(impact(b,10000,144,0,8500),{delta:1500,wage:2625,withinBudget:false});
 assert.deepEqual(impact(b,8500,144,0,8500),{delta:0,wage:2000,withinBudget:true});
 assert.deepEqual(a,{minimum:11700,direct:3700});
});
test('reserve and negative net wages are transparent',()=>{
 assert.deepEqual(impact({minimum:8600,direct:3700},8500,144,100,8500),{delta:-100,wage:1958,withinBudget:true});
 assert.equal(impact(a,0,240,0,8500).wage,-925);
});
test('invalid test prices and zero time rejected',()=>{
 for(const n of [-1,1.5,NaN,Infinity,100000000001])assert.throws(()=>impact(a,n,240,0,8500),RangeError);
 assert.throws(()=>impact(a,8500,0,0,8500),RangeError);
});
