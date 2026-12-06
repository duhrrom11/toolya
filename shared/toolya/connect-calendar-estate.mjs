// Opt-in metadata only, on this device. No vault fields, keys or alarm status.
export const ESTATE_CALENDAR_PREFIX='toolya-estate-calendar-v1:';
const account=uid=>typeof uid==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(uid);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
export function readEstateCalendar(storage,uid){
 if(!account(uid))return [];
 try{
  const v=JSON.parse(storage.getItem(ESTATE_CALENDAR_PREFIX+uid)||'null');
  if(!v||v.version!==1||v.enabled!==true||!day(v.reviewDate))return [];
  return [{id:'estate:review',date:v.reviewDate,titleDe:'Vorsorgeangaben überprüfen',titleEn:'Review estate details',sourceDe:'Digitaler Nachlass',sourceEn:'Digital estate',done:false,url:'/tools/estate/'}];
 }catch{return [];}
}
