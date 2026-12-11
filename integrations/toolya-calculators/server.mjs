import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import {meterInput,carInput,calculateMeter,calculateCar} from './core.mjs';
import {householdInput,reserveInput,calculateHousehold,calculateReserve} from './finance.mjs';
const number=z.number().finite().nonnegative(),nullable=number.nullable();
const meterOutput=z.strictObject({kind:z.enum(['electricity','water','gas']),unit:z.enum(['kWh','m3']),consumption:number,validDays:number,validIntervals:number,excludedIntervals:number,dailyConsumption:number,projectionDays:number,projectedConsumption:number,projectedCostEUR:nullable,costBasis:z.literal('usage_only_constant_daily_rate'),toolUrl:z.literal('https://toolya.app/tools/meters/')});
const carOutput=z.strictObject({distanceKm:number,litresPer100Km:number,fuelCostEUR:nullable,fuelCostEURPer100Km:nullable,tripLitres:nullable,tripFuelCostEUR:nullable,costBasis:z.literal('fuel_only_full_tank_to_full_tank'),toolUrl:z.literal('https://toolya.app/tools/car/')});
const integer=z.number().int(),money=integer.nonnegative(),member=integer.min(1).max(20);
const householdOutput=z.strictObject({currency:z.literal('EUR'),totalExpenseCents:money,netBalances:z.array(z.strictObject({member,balanceCents:integer})).max(20),transfers:z.array(z.strictObject({from:member,to:member,amountCents:money.min(1)})).max(19),roundingPolicy:z.literal('remainder_to_lowest_member_numbers'),toolUrl:z.literal('https://toolya.app/tools/housemates/')});
const reserveOutput=z.strictObject({currency:z.literal('EUR'),remainingCents:money,months:integer.min(1),monthlyCents:money,status:z.enum(['funded','overdue','due_today','planned']),convention:z.literal('inclusive_calendar_months_minimum_one'),toolUrl:z.literal('https://toolya.app/tools/budget/')});
const annotations={readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false};
export function createServer(){
 const server=new McpServer({name:'toolya-everywhere-calculators-draft',version:'0.2.0'});
 for(const [name,title,description,inputSchema,outputSchema,calculate] of [
 ['calculate_meter_consumption','Calculate meter consumption','One meter series only. Dates YYYY-MM-DD; electricity kWh, water/gas m3. Skips intervals ending at a replacement or decreasing reading; rejects duplicate dates. Constant-rate forecast, usage cost only in EUR; gas price is EUR/kWh and requires user-supplied gasKWhPerM3. No account data, fixed charges or tariff lookup.',meterInput,meterOutput,calculateMeter],
 ['calculate_car_fuel_cost','Calculate car fuel consumption and cost','Use successive full-tank odometer readings in km and total litres added between them. Explicit fullTankToFullTank=true required. Optional EUR/litre and trip km; estimated fuel cost only, not ownership cost. No account data.',carInput,carOutput,calculateCar],
 ['calculate_household_settlement','Calculate shared expense settlement','Equal split of expenses only; all amounts are integer EUR cents. Members are numbers 1 through memberCount (2–20); payer required; omit splitWith to share with all. Up to 50 expenses. Remainder cents allocated to lowest included member numbers, then largest debtors/creditors matched. No names, accounts, incomes or payments; transfers are suggestions only.',householdInput,householdOutput,calculateHousehold],
 ['calculate_budget_reserve','Calculate monthly reserve contribution','Positive target and nonnegative saved amount in integer EUR cents. Explicit asOf and due calendar dates YYYY-MM-DD. Existing budget logic counts both current and due months, minimum one, rounds up to full cents. Overdue and due-today balances need attention now; not financial advice or account access.',reserveInput,reserveOutput,calculateReserve]
 ]){
  server.registerTool(name,{title,description,inputSchema,outputSchema,annotations},async args=>{
   try{const result=outputSchema.parse(calculate(args));return {content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result};}
   catch{return {isError:true,content:[{type:'text',text:'Invalid or insufficient calculator inputs. Check the tool input contract.'}]};}
  });
 }
 return server;
}
