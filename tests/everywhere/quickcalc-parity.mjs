// Run only with an isolated checkout of the technical repository and its existing locked dependencies.
// This compares the actual original Zod-backed function to the generated browser candidate.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
if(!process.argv[2])throw Error('Provide the isolated technical repo path');
const originalPath=resolve(process.argv[2],'integrations/toolya-calculators/core.mjs');
const original=readFileSync(originalPath,'utf8');
const blob=createHash('sha1').update('blob '+Buffer.byteLength(original)+'\0').update(original).digest('hex');
assert.equal(blob,'6fa0f0b8b3fc80556fc251aa650c8a357149e323','Source changed: review schema and regenerate');
const pinned=readFileSync(resolve(here,'quickcalc-car-source.txt'),'utf8');
assert.equal(original.slice(original.indexOf('export function calculateCar(input){')),pinned);
const html=readFileSync(resolve(here,'../../everywhere/quickcalc/Toolya-QuickCalc-Fuel-0.1.0.html'),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
assert.ok(script.includes(pinned.replace(/^export /,'')));
// Only the audited calculation + validation prefix, not any browser UI code.
const prefix=script.slice(0,script.indexOf('const strings='));
const candidate=new Function(prefix+'\nreturn calculateCar;')();
const {calculateCar:reference}=await import(pathToFileURL(originalPath).href);
const base={previousOdometerKm:10000,currentOdometerKm:10500,litres:35,fullTankToFullTank:true,fuelPriceEURPerLitre:1.8,tripKm:200};
const valid=[base,{...base,fuelPriceEURPerLitre:undefined,tripKm:undefined},{...base,fuelPriceEURPerLitre:0,tripKm:0},{...base,previousOdometerKm:0,currentOdometerKm:1,litres:1000,fuelPriceEURPerLitre:100,tripKm:100000},{...base,previousOdometerKm:0,currentOdometerKm:1e7,litres:0.0001}];
for(let i=1;i<=500;i++)valid.push({...base,previousOdometerKm:i*1000,currentOdometerKm:i*1000+i+1,litres:(i%99+1)/7,fuelPriceEURPerLitre:i%3===0?undefined:(i%100)/13,tripKm:i%5===0?undefined:i*10});
for(const x of valid)assert.deepEqual(candidate(x),reference(x));
const invalid=[null,{},[],{...base,vehicleId:'synthetic'},{...base,fullTankToFullTank:false},{...base,fullTankToFullTank:undefined},{...base,litres:'35'},{...base,litres:NaN},{...base,litres:Infinity},{...base,litres:0},{...base,litres:1001},{...base,previousOdometerKm:-1},{...base,previousOdometerKm:1e7+1},{...base,currentOdometerKm:1e7+1},{...base,fuelPriceEURPerLitre:null},{...base,fuelPriceEURPerLitre:-1},{...base,fuelPriceEURPerLitre:101},{...base,tripKm:100001},{...base,tripKm:-1},{...base,currentOdometerKm:10000},{...base,currentOdometerKm:9999},{...base,currentOdometerKm:10000.1},{...base,litres:-1}];
for(const x of invalid){assert.throws(()=>reference(x));assert.throws(()=>candidate(x));}
console.log('Exact original Zod-backed parity: '+valid.length+' valid and '+invalid.length+' invalid cases.');
