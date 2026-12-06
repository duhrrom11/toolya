import {parseCents,parseBankDate} from './budget-domain.mjs';
// Only infer formats when all nonempty values agree. Equivalent interpretations are safe.
export function inferFormat(values,formats,parse){
 const input=values.filter(v=>String(v).trim());
 if(!input.length)return null;
 const candidates=[];
 for(const format of formats){try{candidates.push({format,values:input.map(v=>parse(v,format))});}catch{}}
 if(!candidates.length)return null;
 return candidates.every(c=>JSON.stringify(c.values)===JSON.stringify(candidates[0].values))?candidates[0].format:null;
}
export const inferAmountFormat=values=>inferFormat(values,['de','en'],parseCents);
export const inferDateFormat=values=>inferFormat(values,['ISO','DMY','MDY'],parseBankDate);
