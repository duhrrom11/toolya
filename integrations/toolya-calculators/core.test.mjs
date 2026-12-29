import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateMeter as meter,calculateCar as car} from './core.mjs';
const m={kind:'electricity',readings:[{date:'2026-01-01',value:100},{date:'2026-01-11',value:150}],priceEURPerBillingUnit:.3};
const c={previousOdometerKm:10000,currentOdometerKm:10500,litres:35,fullTankToFullTank:true,fuelPriceEURPerLitre:1.8,tripKm:200};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
test('electricity, day-weighted forecast, costs, input order not mutated',()=>{
 const x=meter(m);assert.equal(x.consumption,50);assert.equal(x.validDays,10);assert.equal(x.dailyConsumption,5);assert.equal(x.projectedConsumption,1825);near(x.projectedCostEUR,547.5);
 const y={...m,readings:[m.readings[1],m.readings[0],{date:'2026-01-31',value:170}]};const before=JSON.stringify(y);const out=meter(y);assert.equal(out.consumption,70);assert.equal(out.validDays,30);near(out.dailyConsumption,70/30);assert.equal(JSON.stringify(y),before);
});
test('meter exchange and decreasing values excluded; later intervals retained',()=>{
 const x=meter({kind:'water',readings:[{date:'2026-01-01',value:100},{date:'2026-01-02',value:101},{date:'2026-01-03',value:1,isExchange:true},{date:'2026-01-05',value:5},{date:'2026-01-06',value:2},{date:'2026-01-07',value:3}],projectionDays:30});
 assert.equal(x.consumption,6);assert.equal(x.validDays,4);assert.equal(x.validIntervals,3);assert.equal(x.excludedIntervals,2);assert.equal(x.projectedConsumption,45);assert.equal(x.projectedCostEUR,null);assert.equal(x.unit,'m3');
});
test('gas conversion and zero water usage or price; leap day UTC',()=>{
 const x=meter({...m,kind:'gas',gasKWhPerM3:10,projectionDays:30});assert.equal(x.projectedConsumption,150);near(x.projectedCostEUR,450);
 const y=meter({kind:'water',readings:[{date:'2024-02-28',value:9},{date:'2024-03-01',value:9}],priceEURPerBillingUnit:0});assert.equal(y.validDays,2);assert.equal(y.dailyConsumption,0);assert.equal(y.projectedCostEUR,0);
 assert.equal(meter({...m,kind:'gas',priceEURPerBillingUnit:undefined}).projectedCostEUR,null);
});
test('meter invalid and ambiguous inputs fail closed',()=>{
 const bad=[null,{}, {...m,kind:'oil'},{...m,gasKWhPerM3:10},{...m,kind:'gas'},{...m,priceEURPerBillingUnit:-1},{...m,projectionDays:367},{...m,readings:[m.readings[0]]},{...m,readings:Array(101).fill(m.readings[0])},{...m,readings:[m.readings[0],{date:'2026-01-01',value:120}]},{...m,readings:[m.readings[0],{date:'2026-02-30',value:120}]},{...m,readings:[m.readings[0],{date:'2026-01-11',value:1}]},{...m,readings:[m.readings[0],{date:'2026-01-11',value:1,isExchange:true}]},{...m,readings:[m.readings[0],{date:'2026-01-11',value:'150'}]},{...m,readings:[m.readings[0],{date:'2026-01-11',value:Infinity}]},{...m,readings:[m.readings[0],{date:'2026-01-11',value:150,unit:'m3'}]},{...m,accountId:'synthetic'}];
 for(const input of bad)assert.throws(()=>meter(input));
});
test('full tank consumption, fuel and trip costs; optional fields and zero price',()=>{
 const x=car(c);assert.equal(x.distanceKm,500);assert.equal(x.litresPer100Km,7);near(x.fuelCostEUR,63);near(x.fuelCostEURPer100Km,12.6);assert.equal(x.tripLitres,14);near(x.tripFuelCostEUR,25.2);
 const y=car({...c,fuelPriceEURPerLitre:undefined,tripKm:undefined});assert.equal(y.fuelCostEUR,null);assert.equal(y.tripLitres,null);assert.equal(y.tripFuelCostEUR,null);
 const z=car({...c,fuelPriceEURPerLitre:0,tripKm:0});assert.equal(z.fuelCostEUR,0);assert.equal(z.tripFuelCostEUR,0);
});
test('car rejects partial tanks, unsafe numbers and invalid distance',()=>{
 const bad=[null,{}, {...c,fullTankToFullTank:false},{...c,fullTankToFullTank:undefined},{...c,currentOdometerKm:10000},{...c,currentOdometerKm:9999},{...c,currentOdometerKm:10000.1},{...c,litres:0},{...c,litres:-1},{...c,litres:1001},{...c,litres:'35'},{...c,litres:NaN},{...c,fuelPriceEURPerLitre:-1},{...c,tripKm:100001},{...c,vehicleId:'synthetic'}];
 for(const input of bad)assert.throws(()=>car(input));
});

// The published QuickCalc uses the same canonical Zod-backed calculator.
test('standalone QuickCalc matches the current calculation core',async()=>{
 const {execFileSync}=await import('node:child_process');
 const {fileURLToPath}=await import('node:url');
 const root=fileURLToPath(new URL('../../',import.meta.url));
 execFileSync(process.execPath,[fileURLToPath(new URL('../../tests/everywhere/quickcalc-parity.mjs',import.meta.url)),root],{stdio:'inherit'});
});
