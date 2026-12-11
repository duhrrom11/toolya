// Pure money calculations. All amounts are integer EUR cents; no personal identifiers.
import * as z from 'zod/v4';
import {addCents,parseBankDate} from '../../tools/budget/budget-domain.mjs';
import {reserveMonthly} from '../../tools/budget/budget-planning.mjs';
const cents=z.number().int().min(0).max(1000000000);
const member=z.number().int().min(1).max(20);
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>{
 try{return parseBankDate(s,'ISO')===s&&s>='1900-01-01'&&s<='2200-12-31';}catch{return false;}
},'Invalid calendar date');
export const householdInput=z.strictObject({
 memberCount:z.number().int().min(2).max(20),
 expenses:z.array(z.strictObject({payer:member,amountCents:cents,splitWith:z.array(member).min(1).max(20).optional()})).max(50)
});
export const reserveInput=z.strictObject({
 targetCents:cents.min(1),savedCents:cents,asOf:date,due:date
});
export function calculateHousehold(input){
 const x=householdInput.parse(input);
 const members=Array.from({length:x.memberCount},(_,i)=>i+1);
 const balances=new Map(members.map(i=>[i,0]));
 let totalExpenseCents=0;
 for(const e of x.expenses){
  const split=(e.splitWith??members).slice().sort((a,b)=>a-b);
  if(!balances.has(e.payer)||split.some(i=>!balances.has(i))||new Set(split).size!==split.length)throw Error('Unknown or duplicate member');
  totalExpenseCents=addCents(totalExpenseCents,e.amountCents);
  balances.set(e.payer,addCents(balances.get(e.payer),e.amountCents));
  // Existing equal-share/net-balance algorithm, with exact remainder allocation.
  const share=Math.floor(e.amountCents/split.length),remainder=e.amountCents%split.length;
  split.forEach((id,i)=>balances.set(id,addCents(balances.get(id),-share,-(i<remainder?1:0))));
 }
 const order=(a,b)=>b.amountCents-a.amountCents||a.member-b.member;
 const netBalances=members.map(member=>({member,balanceCents:balances.get(member)}));
 const debtors=netBalances.filter(v=>v.balanceCents<0).map(v=>({member:v.member,amountCents:-v.balanceCents})).sort(order);
 const creditors=netBalances.filter(v=>v.balanceCents>0).map(v=>({member:v.member,amountCents:v.balanceCents})).sort(order);
 const transfers=[];
 for(let i=0,j=0;i<debtors.length&&j<creditors.length;){
  const d=debtors[i],c=creditors[j],amountCents=Math.min(d.amountCents,c.amountCents);
  transfers.push({from:d.member,to:c.member,amountCents});d.amountCents-=amountCents;c.amountCents-=amountCents;
  if(!d.amountCents)i++;if(!c.amountCents)j++;
 }
 if(addCents(...netBalances.map(v=>v.balanceCents))!==0||[...debtors,...creditors].some(v=>v.amountCents!==0))throw Error('Unbalanced settlement');
 return {currency:'EUR',totalExpenseCents,netBalances,transfers,roundingPolicy:'remainder_to_lowest_member_numbers',toolUrl:'https://toolya.app/tools/housemates/'};
}
export function calculateReserve(input){
 const x=reserveInput.parse(input);
 const [y,m]=x.asOf.split('-').map(Number),[dy,dm]=x.due.split('-').map(Number);
 const months=Math.max(1,(dy-y)*12+dm-m+1);
 const remainingCents=Math.max(0,addCents(x.targetCents,-x.savedCents));
 // Call the existing pure budget function, never the account/UI/cloud path.
 const monthlyCents=reserveMonthly({id:'mcp-reserve',title:'Reserve',target:x.targetCents,saved:x.savedCents,due:x.due},x.asOf);
 const status=remainingCents===0?'funded':x.due<x.asOf?'overdue':x.due===x.asOf?'due_today':'planned';
 return {currency:'EUR',remainingCents,months,monthlyCents,status,convention:'inclusive_calendar_months_minimum_one',toolUrl:'https://toolya.app/tools/budget/'};
}
