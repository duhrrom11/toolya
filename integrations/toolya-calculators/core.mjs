// Pure calculations, adapted from tools/meters/index.html and tools/car/index.html.
// No access to browser, account, storage, network, clock, or external services.
import * as z from 'zod/v4';
const bounded=(max)=>z.number().finite().min(0).max(max);
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>{
 const t=Date.parse(s+'T00:00:00Z');
 return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s&&s>='1900-01-01'&&s<='2200-12-31';
},'Invalid calendar date');
const reading=z.strictObject({date,value:bounded(1e9),isExchange:z.boolean().optional()});
export const meterInput=z.strictObject({
 kind:z.enum(['electricity','water','gas']),
 readings:z.array(reading).min(2).max(100),
 projectionDays:z.number().int().min(1).max(366).optional(),
 priceEURPerBillingUnit:bounded(1000).optional(),
 gasKWhPerM3:z.number().finite().min(0.01).max(100).optional()
});
export const carInput=z.strictObject({
 previousOdometerKm:bounded(1e7),currentOdometerKm:bounded(1e7),
 litres:z.number().finite().positive().max(1000),
 fullTankToFullTank:z.literal(true),
 fuelPriceEURPerLitre:bounded(100).optional(),
 tripKm:bounded(100000).optional()
});
const DAY=86400000;
export function calculateMeter(input){
 const x=meterInput.parse(input);
 if(x.kind!=='gas'&&x.gasKWhPerM3!==undefined)throw Error('Gas factor only for gas');
 if(x.kind==='gas'&&x.priceEURPerBillingUnit!==undefined&&x.gasKWhPerM3===undefined)throw Error('Gas cost needs kWh per m3');
 const list=x.readings.slice().sort((a,b)=>a.date.localeCompare(b.date));
 let consumption=0,validDays=0,validIntervals=0,excludedIntervals=0;
 for(let i=1;i<list.length;i++){
  const days=(Date.parse(list[i].date+'T00:00:00Z')-Date.parse(list[i-1].date+'T00:00:00Z'))/DAY;
  if(days===0)throw Error('Duplicate dates are ambiguous');
  // Same valid-interval rule as the website: skip exchange or decreasing readings.
  if(days>0&&!list[i].isExchange&&list[i].value>=list[i-1].value){
   consumption+=list[i].value-list[i-1].value;
   validDays+=days;validIntervals++;
  }else excludedIntervals++;
 }
 if(!validDays)throw Error('No valid interval');
 const daily=consumption/validDays,projectionDays=x.projectionDays??365,projectedConsumption=daily*projectionDays;
 const billingFactor=x.kind==='gas'?(x.gasKWhPerM3??null):1;
 const projectedCostEUR=x.priceEURPerBillingUnit===undefined?null:projectedConsumption*billingFactor*x.priceEURPerBillingUnit;
 return {kind:x.kind,unit:x.kind==='electricity'?'kWh':'m3',consumption,validDays,validIntervals,excludedIntervals,dailyConsumption:daily,projectionDays,projectedConsumption,projectedCostEUR,costBasis:'usage_only_constant_daily_rate',toolUrl:'https://toolya.app/tools/meters/'};
}
export function calculateCar(input){
 const x=carInput.parse(input),distanceKm=x.currentOdometerKm-x.previousOdometerKm;
 if(distanceKm<1)throw Error('Distance must be at least one km');
 // Original Toolya fuel formula, with explicit full-tank assumption.
 const litresPer100Km=x.litres*100/distanceKm;
 const fuelCostEUR=x.fuelPriceEURPerLitre===undefined?null:x.litres*x.fuelPriceEURPerLitre;
 const fuelCostEURPer100Km=fuelCostEUR===null?null:litresPer100Km*x.fuelPriceEURPerLitre;
 const tripLitres=x.tripKm===undefined?null:x.tripKm*litresPer100Km/100;
 const tripFuelCostEUR=tripLitres===null||x.fuelPriceEURPerLitre===undefined?null:tripLitres*x.fuelPriceEURPerLitre;
 return {distanceKm,litresPer100Km,fuelCostEUR,fuelCostEURPer100Km,tripLitres,tripFuelCostEUR,costBasis:'fuel_only_full_tank_to_full_tank',toolUrl:'https://toolya.app/tools/car/'};
}
