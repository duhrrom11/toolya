import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import {meterInput,carInput,calculateMeter,calculateCar} from './core.mjs';
const number=z.number().finite().nonnegative(),nullable=number.nullable();
const meterOutput=z.strictObject({kind:z.enum(['electricity','water','gas']),unit:z.enum(['kWh','m3']),consumption:number,validDays:number,validIntervals:number,excludedIntervals:number,dailyConsumption:number,projectionDays:number,projectedConsumption:number,projectedCostEUR:nullable,costBasis:z.literal('usage_only_constant_daily_rate'),toolUrl:z.literal('https://toolya.app/tools/meters/')});
const carOutput=z.strictObject({distanceKm:number,litresPer100Km:number,fuelCostEUR:nullable,fuelCostEURPer100Km:nullable,tripLitres:nullable,tripFuelCostEUR:nullable,costBasis:z.literal('fuel_only_full_tank_to_full_tank'),toolUrl:z.literal('https://toolya.app/tools/car/')});
const annotations={readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false};
export function createServer(){
 const server=new McpServer({name:'toolya-everywhere-calculators-draft',version:'0.1.0'});
 for(const [name,title,description,inputSchema,outputSchema,calculate] of [
 ['calculate_meter_consumption','Calculate meter consumption','One meter series only. Dates YYYY-MM-DD; electricity kWh, water/gas m3. Skips intervals ending at a replacement or decreasing reading; rejects duplicate dates. Constant-rate forecast, usage cost only in EUR; gas price is EUR/kWh and requires user-supplied gasKWhPerM3. No account data, fixed charges or tariff lookup.',meterInput,meterOutput,calculateMeter],
 ['calculate_car_fuel_cost','Calculate car fuel consumption and cost','Use successive full-tank odometer readings in km and total litres added between them. Explicit fullTankToFullTank=true required. Optional EUR/litre and trip km; estimated fuel cost only, not ownership cost. No account data.',carInput,carOutput,calculateCar]
 ]){
  server.registerTool(name,{title,description,inputSchema,outputSchema,annotations},async args=>{
   try{const result=outputSchema.parse(calculate(args));return {content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result};}
   catch{return {isError:true,content:[{type:'text',text:'Invalid or insufficient calculator inputs. Check the tool input contract.'}]};}
  });
 }
 return server;
}
