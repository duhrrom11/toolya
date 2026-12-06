// Pure date recurrence, shared by calendar rendering and regression tests.
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
export function calendarEventsForDay(items,key){
 if(!day(key))return [];
 const target=Date.parse(key+'T00:00:00Z');
 return items.flatMap(e=>{
  if(!day(e.date))return [];
  if(e.date===key)return [e];
  if(e.done||key<e.date)return [];
  let matches=false;
  if(e.repeatYearly===true){
   let suffix=e.date.slice(4);
   if(suffix==='-02-29'&&!day(key.slice(0,4)+suffix))suffix='-02-28';
   matches=key.slice(4)===suffix;
  }else if(Number.isSafeInteger(e.repeatDays)&&e.repeatDays>=1&&e.repeatDays<=3650){
   matches=((target-Date.parse(e.date+'T00:00:00Z'))/86400000)%e.repeatDays===0;
  }
  return matches?[{...e,id:e.id+':'+key,date:key,due:null,action:null,remove:null}]:[];
 });
}
