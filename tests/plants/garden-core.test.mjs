import test from 'node:test';
import assert from 'node:assert/strict';
import {searchProfiles,capacity,waterAdvice,careWarnings,harvestPlan,seasonTasks,symptomAdvice} from '../../tools/plants/garden-core.mjs';
test('catalogue search',()=>{assert.equal(searchProfiles('tomato')[0].de,'Tomate');assert.equal(searchProfiles('nonexistent').length,0)});
test('bed capacity validates inputs',()=>{assert.equal(capacity(200,100,50),8);assert.equal(capacity(0,100,50),null);assert.equal(capacity(100,100,0),null)});
test('weather advice distinguishes indoor and outdoor',()=>{assert.equal(waterAdvice({outdoor:true,rain:8,soil:'unknown'}),'rain');assert.equal(waterAdvice({outdoor:false,rain:8,soil:'unknown'}),'check');assert.equal(waterAdvice({outdoor:true,temperature:-2,soil:'unknown'}),'frost');assert.equal(waterAdvice({soil:'wet'}),'wet')});
test('harvest demand',()=>{assert.deepEqual(harvestPlan(2,2,12,30),{demand:48,gap:18,surplus:0});assert.equal(harvestPlan(0,2,12,30),null)});
test('season and symptom results',()=>{assert.ok(seasonTasks(5).some(x=>x.p.de==='Tomate'&&x.sow));assert.ok(symptomAdvice('yellow').includes('watering'));assert.deepEqual(symptomAdvice('unknown'),[])});

test('expanded catalogue and accent-insensitive search',()=>{assert.equal(searchProfiles().length,28);assert.equal(searchProfiles('kurbis')[0].en,'Pumpkin');assert.equal(searchProfiles('potato')[0].de,'Kartoffel');assert.equal(new Set(searchProfiles().map(p=>p.scientific)).size,28);});
test('unknown symptom keys cannot access inherited properties',()=>{for(const key of ['constructor','__proto__','toString'])assert.deepEqual(symptomAdvice(key),[]);});

test('care warnings preserve frost and heat alongside soil advice',()=>{assert.deepEqual(careWarnings({outdoor:true,temperature:-2,maximum:32,soil:'wet'}),['frost','heat','wet']);assert.deepEqual(careWarnings({outdoor:true,temperature:-1,soil:'dry',container:true}),['frost','dry','container']);assert.deepEqual(careWarnings({outdoor:true,rain:8,container:true}),['check','container']);assert.deepEqual(careWarnings({outdoor:false,temperature:-3,maximum:32,rain:10}),['check']);});
