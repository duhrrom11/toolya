import {addCents,decimalCents,parseBankDate} from './budget-domain.mjs';
import {isIncome,signedBookingCents,validateRelations} from './budget-relations.mjs';
export const DEFAULT_ACCOUNT='default';
export function validateAccounts(accounts=[]){
 if(!Array.isArray(accounts)||accounts.length>100)throw Error('accounts');
 const ids=new Set(),names=new Set();
 for(const a of accounts){
  if(!a||typeof a.id!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(a.id)||a.id===DEFAULT_ACCOUNT||ids.has(a.id)||typeof a.name!=='string'||!a.name.trim()||a.name.length>120||names.has(a.name.trim().toLowerCase())||!Number.isSafeInteger(a.openingCents))throw Error('account');
  ids.add(a.id);names.add(a.name.trim().toLowerCase());
 }
 return accounts;
}
export function accountBalances(accounts,entries){
 validateAccounts(accounts);
 const result=[{id:DEFAULT_ACCOUNT,name:null,openingCents:0},...accounts].map(a=>({...a,balanceCents:a.openingCents}));
 const map=new Map(result.map(a=>[a.id,a]));
 let invalid=0;
 for(const r of entries){
  try{const a=map.get(r.accountId||DEFAULT_ACCOUNT);if(!a)throw Error('unknown account');const cents=signedBookingCents(r);a.balanceCents=addCents(a.balanceCents,isIncome(r)?cents:-cents);}catch{invalid++;}
 }
 return {accounts:result,totalCents:addCents(...result.map(a=>a.balanceCents)),invalid};
}
export function createTransfer(accounts,entries,{from,to,cents,date},now=Date.now()){
 validateAccounts(accounts);parseBankDate(date,'ISO');
 const ids=new Map([[DEFAULT_ACCOUNT,'Standardkonto'],...accounts.map(a=>[a.id,a.name])]);
 if(from===to||!ids.has(from)||!ids.has(to)||!Number.isSafeInteger(cents)||cents<=0)throw Error('transfer');
 const used=new Set(entries.map(r=>r.id));let a=now;while(used.has(a))a++;let b=a+1;while(used.has(b))b++;
 const price=Number(decimalCents(cents));if(signedBookingCents({price})!==cents)throw Error('amount');
 const base={date,title:'Umbuchung',price,store:'',paymentMethod:'Überweisung',warrantyMonths:0,returnDays:0,lifespan:5,isTax:false,isFixkosten:false,photos:[],lineItems:[]};
 return validateRelations([...entries,{...base,id:a,transferId:b,accountId:from,accountLabel:from,entryType:'ausgabe',category:'Sonstiges'},{...base,id:b,transferId:a,accountId:to,accountLabel:to,entryType:'einnahme',category:'Einnahme'}]);
}
