import test from 'node:test';
import assert from 'node:assert/strict';
import {searchProfiles,capacity,waterAdvice,careWarnings,individualCare,harvestPlan,seasonTasks,symptomAdvice} from '../../tools/plants/garden-core.mjs';
test('catalogue search',()=>{assert.equal(searchProfiles('tomato')[0].de,'Tomate');assert.equal(searchProfiles('nonexistent').length,0)});
test('bed capacity validates inputs',()=>{assert.equal(capacity(200,100,50),8);assert.equal(capacity(0,100,50),null);assert.equal(capacity(100,100,0),null)});
test('weather advice distinguishes indoor and outdoor',()=>{assert.equal(waterAdvice({outdoor:true,rain:8,soil:'unknown'}),'rain');assert.equal(waterAdvice({outdoor:false,rain:8,soil:'unknown'}),'check');assert.equal(waterAdvice({outdoor:true,temperature:-2,soil:'unknown'}),'frost');assert.equal(waterAdvice({soil:'wet'}),'wet')});
test('harvest demand',()=>{assert.deepEqual(harvestPlan(2,2,12,30),{demand:48,gap:18,surplus:0});assert.equal(harvestPlan(0,2,12,30),null)});
test('season and symptom results',()=>{assert.ok(seasonTasks(5).some(x=>x.p.de==='Tomate'&&x.sow));assert.ok(symptomAdvice('yellow').includes('watering'));assert.deepEqual(symptomAdvice('unknown'),[])});

test('expanded catalogue and accent-insensitive search',()=>{assert.equal(searchProfiles().length,28);assert.equal(searchProfiles('kurbis')[0].en,'Pumpkin');assert.equal(searchProfiles('potato')[0].de,'Kartoffel');assert.equal(new Set(searchProfiles().map(p=>p.scientific)).size,28);});
test('unknown symptom keys cannot access inherited properties',()=>{for(const key of ['constructor','__proto__','toString'])assert.deepEqual(symptomAdvice(key),[]);});

test('care warnings preserve frost and heat alongside soil advice',()=>{assert.deepEqual(careWarnings({outdoor:true,temperature:-2,maximum:32,soil:'wet'}),['frost','heat','wet']);assert.deepEqual(careWarnings({outdoor:true,temperature:-1,soil:'dry',container:true}),['frost','dry','container']);assert.deepEqual(careWarnings({outdoor:true,rain:8,container:true}),['check','container']);assert.deepEqual(careWarnings({outdoor:false,temperature:-3,maximum:32,rain:10}),['check']);});

import {createCatalogue} from '../../tools/plants/garden-catalogue.mjs';
test('external catalogue lazy loads only one shard, caches and limits results',async()=>{
 const calls=[];const rows=Array.from({length:35},(_,i)=>({id:String(i),name:'Äster '+i,scientific:'Aster '+i,source:'OpenPlantDB',license:'CC0'}));
 const client=createCatalogue(async url=>{calls.push(url.pathname);return {ok:true,json:async()=>url.pathname.endsWith('manifest.json')?{version:1,total:35,keys:['a']}:rows};},new URL('https://example.invalid/search/'));
 assert.deepEqual(await client.search('a'),{matches:[],total:0});assert.equal(calls.length,0);
 const result=await client.search('aster');assert.equal(result.total,35);assert.equal(result.matches.length,30);
 await client.search('Äst');assert.equal(calls.length,2);
 assert.deepEqual(await client.search('zz'),{matches:[],total:0});assert.equal(calls.length,2);
});
test('external catalogue retries after failure and rejects invalid source',async()=>{
 let calls=0;const client=createCatalogue(async url=>{calls++;if(calls===1)return {ok:false};return {ok:true,json:async()=>url.pathname.endsWith('manifest.json')?{version:1,total:1,keys:['a']}:[{id:'a',name:'Aster',scientific:'Aster',source:'constructor',license:'CC0'}]};},new URL('https://example.invalid/search/'));
 await assert.rejects(client.search('as'),/unavailable/);await assert.rejects(client.search('as'),/Invalid catalogue data/);
});

test('species guidance differentiates watering needs and unknown species',()=>{
 assert.equal(individualCare({scientific:'Dracaena trifasciata'}).water,'dryThoroughly');
 assert.equal(individualCare({scientific:'Monstera deliciosa'}).water,'almostDry');
 assert.equal(individualCare({scientific:'Solanum lycopersicum'}).water,'evenMoisture');
 assert.equal(individualCare({scientific:'Epipremnum aureum'}).water,'checkSurface');
 assert.equal(individualCare({scientific:'Unlisted species'}).known,false);
 assert.equal(individualCare({scientific:'Unlisted species',phase:'active',nutrients:'low'}).feed,'unknown');
});
test('feeding is conservative and adverse conditions take precedence',()=>{
 const base={scientific:'Solanum lycopersicum',phase:'active',nutrients:'low'};
 assert.equal(individualCare(base).feed,'high');
 for(const change of [{recentFeed:true},{nutrients:'rich'},{phase:'rest'},{phase:'stressed'},{soil:'wet'},{soil:'dry'},{outdoor:true,temperature:-2},{outdoor:true,maximum:32}])assert.equal(individualCare({...base,...change}).feed,'hold');
 assert.equal(individualCare({...base,nutrients:'unknown'}).feed,'unknown');
 assert.equal(individualCare({...base,soil:'wet'}).water,'avoid');
 assert.equal(individualCare({...base,outdoor:true,temperature:-2,soil:'dry'}).water,'frostCheck');
 assert.ok(individualCare({...base,outdoor:true,rain:8}).warnings.includes('rain'));
});

test('automatic care plans distinguish species, growing conditions and unknown profiles', async () => {
 const {calculateCarePlan} = await import('../../tools/plants/garden-core.mjs');
 const inputs = {species:'Tomate Harzfeuer', light:'half', setting:'indoors', potSize:15, size:'medium'};
 const baseline = calculateCarePlan(inputs);
 assert.ok(baseline.interval > 0 && baseline.waterMl > 0);
 assert.equal(calculateCarePlan({...inputs, species:'Solanum lycopersicum'}).interval,baseline.interval);
 assert.ok(calculateCarePlan({...inputs, species:'Bogenhanf'}).interval > baseline.interval);
 assert.equal(calculateCarePlan({...inputs, growth:'young'}).feedDays,null);
 assert.equal(calculateCarePlan({...inputs, species:'Erbse'}).feedDays,null);
 assert.ok(calculateCarePlan({...inputs, light:'sun', setting:'outdoors'}).interval < baseline.interval);
 assert.ok(calculateCarePlan({...inputs, potSize:30, size:'large'}).waterMl > baseline.waterMl);
 assert.equal(calculateCarePlan({...inputs, species:'Unknown plant'}),null);
 assert.equal(calculateCarePlan({...inputs, potSize:''}),null);
});

test('houseplant presets resolve aliases, indoor bonsai, flowering plants and edible crops',async()=>{
 const {searchCarePlants,resolveCarePlant,calculateCarePlan}=await import('../../tools/plants/garden-core.mjs');
 assert.ok(searchCarePlants().length>=100);
 assert.ok(searchCarePlants('Bonsai').some(p=>p.scientific==='Ficus microcarpa'));
 assert.equal(resolveCarePlant('Sansevieria trifasciata').scientific,'Dracaena trifasciata');
 assert.equal(resolveCarePlant('Monstera deliciosa Thai Constellation').de,'Köstliches Fensterblatt Thai Constellation');
 const plan = (species) => calculateCarePlan({species,potSize:15,light:'half',setting:'indoors',size:'medium'});
 assert.equal(plan('Phalaenopsis').fertilizer,'orchid');
 assert.equal(plan('Ficus Ginseng').fertilizer,'bonsai');
 assert.equal(plan('Basilikum').fertilizer,'vegetable');
 assert.equal(plan('unlisted species'),null);
});
