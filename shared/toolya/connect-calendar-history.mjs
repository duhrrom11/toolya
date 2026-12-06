// Calendar-only read projections. Source records remain authoritative.
import {readWishOccasions} from './connect-calendar-wishes.mjs';
import {createCloudRepository} from './cloud-repository.mjs';
import {validDay,addDays} from './connect-due-sources.mjs';
import {validateBudgetSnapshot,validateMetersSnapshot,validateParkingSnapshot,validateBakingSnapshot,validatePlantsSnapshot,validateCarSnapshot,validatePetHealthSnapshot,validateLoansSnapshot,validateMovingSnapshot} from './cloud-controller.mjs';
const sources={
 moving:['umzugskisten-inventar','Umzugskisten','Moving boxes',validateMovingSnapshot],
 budget:['haushaltsbuch-kassenbon','Haushaltsbuch','Household budget',validateBudgetSnapshot],
 meters:['zaehlerstaende-erfassen','Zählerstände','Meter readings',validateMetersSnapshot],
 parking:['parkplatz-merker-parkschein-timer','Parkplatz-Merker','Parking saver',validateParkingSnapshot],
 baking:['backform-umrechner','Backform-Rechner','Cake pan calculator',validateBakingSnapshot],
 plants:['pflanzenpflege-giessplan','Pflanzenpflege','Plant care',validatePlantsSnapshot],
 car:['autokosten-reifenwechsel','Autokosten','Vehicle costs',validateCarSnapshot],
 'pet-health':['haustier-gesundheitspass','Tiergesundheit','Pet health',validatePetHealthSnapshot],
 loans:['verliehene-gegenstaende-verwalten','Verliehene Dinge','Lent items',validateLoansSnapshot]
};
const text=v=>typeof v==='string'?v.trim().slice(0,160):'';
const id=v=>Number.isSafeInteger(v)&&v>=0||typeof v==='string'&&/^[\w-]{1,100}$/.test(v);
const list=v=>Array.isArray(v)?v:[];
export function storedDay(v){
 if(validDay(v))return v;
 const m=typeof v==='string'&&/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(v);
 if(!m)return null;
 const day=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
 return validDay(day)?day:null;
}
export function addMonths(day,n){
 if(!validDay(day)||!Number.isSafeInteger(n)||n<=0||n>1200)return null;
 const d=new Date(day+'T00:00:00Z'),original=d.getUTCDate();
 d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);
 const last=new Date(d);last.setUTCMonth(last.getUTCMonth()+1,0);
 d.setUTCDate(Math.min(original,last.getUTCDate()));return d.toISOString().slice(0,10);
}
const localDay=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const types=Object.assign(Object.create(null),{'TÜV / HU':'Vehicle inspection',Inspektion:'Service',Versicherung:'Insurance','Kfz-Steuer':'Vehicle tax',Impfung:'Vaccination',Entwurmung:'Deworming',Reparatur:'Repair',Tankfüllung:'Refuelling',Tierarzt:'Vet visit',Gewicht:'Weight',Medikament:'Medication',Sonstiges:'Other'});
export function projectCalendarHistory(source,snapshot){
 const config=sources[source];if(!config)throw Error('Unknown source');
 config[3](snapshot);const result=new Map();
 function put(key,date,de,en,name='',done=false,due=null,repeatDays=null){
  if(!validDay(date))return;
  const event={id:'history:'+source+':'+key,date,titleDe:[de,text(name)].filter(Boolean).join(' · '),titleEn:[en,text(name)].filter(Boolean).join(' · '),sourceDe:config[1],sourceEn:config[2],done,url:'/tools/'+source+'/'};
  if(due)event.due=due;
  if(Number.isSafeInteger(repeatDays)&&repeatDays>0&&repeatDays<=3650)event.repeatDays=repeatDays;
  result.set(event.id,event);
 }
 const records=(field)=>list(snapshot[field]).filter(r=>r&&id(r.id));
 const positive=v=>Number.isSafeInteger(Number(v))&&Number(v)>0&&Number(v)<=36500;
 if(source==='budget')for(const r of records('entries')){
  const date=storedDay(r.date);put(r.id+':entry',date,'Buchung','Transaction',r.title,true);
  if(r.entryType==='einnahme'||r.entryType==='transfer')continue;
  if(positive(r.warrantyMonths))put(r.id+':warranty',addMonths(date,Number(r.warrantyMonths)),'Garantiefrist','Warranty expiry',r.title);
  if(date&&positive(r.returnDays))put(r.id+':return',addDays(date,Number(r.returnDays)),'Rückgabefrist','Return deadline',r.title);
 }
 if(source==='moving')for(const r of records('boxes'))put(r.id+':expiry',storedDay(r.expiry),'Garantie / Ablauf','Warranty / expiry',r.name);
 if(source==='meters')for(const r of records('readings'))put(r.id,storedDay(r.date),'Ablesung','Meter reading',r.name||r.type,true);
 if(source==='parking')for(const r of records('sessions')){
  if(!Number.isFinite(r.timestamp))continue;const d=new Date(r.timestamp);
  if(Number.isFinite(d.getTime()))put(r.id,localDay(d),'Parkvorgang','Parking session',r.desc,true,d.toISOString());
 }
 if(source==='baking')for(const r of list(snapshot.recipes)){
  if(!r||!text(r.name))continue;const day=storedDay(r.date);if(day)put(encodeURIComponent(text(r.name)).slice(0,180)+':'+day,day,'Rezept gespeichert','Recipe saved',r.name,true);
 }
 if(source==='loans')for(const r of records('items'))put(r.id,storedDay(r.date),'Ausleihe','Loan started',r.title,true);
 if(source==='plants')for(const r of records('plants')){
  for(const date of new Set([...list(r.waterHistory),r.lastWatered]))put(r.id+':water:'+date,storedDay(date),'Gegossen','Watered',r.name,true);
  const waterAnchor=r.lastWatered||(r.carePlan&&r.planStarted);
  if(storedDay(waterAnchor)){
   const interval=Number(r.interval),days=Number.isFinite(interval)&&interval>0?Math.min(3650,Math.floor(interval)):7;
   const next=storedDay(r.connectDue)||addDays(storedDay(waterAnchor),days);
   if(days>0&&next)put(r.id+':water-forecast',addDays(next,days),'Gießen (Vorschau)','Watering (forecast)',r.name,false,null,days);
  }
  put(r.id+':fed',storedDay(r.lastFertilized),'Gedüngt','Fed',r.name,true);
  const anchor=storedDay(r.lastFertilized||r.planStarted);
  if(anchor&&positive(r.carePlan?.feedDays))put(r.id+':feed',addDays(anchor,Number(r.carePlan.feedDays)),'Düngen bei Wachstum','Feed if growing',r.name,false,null,Number(r.carePlan.feedDays));
 }
 if(source==='car'||source==='pet-health'){
  const names=new Map(records(source==='car'?'cars':'pets').map(r=>[String(r.id),text(r.name)]));
  for(const r of records('events')){
   if(source==='car'&&['TÜV / HU','Inspektion','Versicherung','Kfz-Steuer'].includes(r.type))continue;
   const name=[names.get(String(source==='car'?r.carId:r.petId)),text(r.title)].filter(Boolean).join(' · ');
   put(r.id,storedDay(r.date),text(r.type)||'Eintrag',types[r.type]||text(r.type)||'Entry',name);
   if(source==='pet-health'&&r.type!=='Impfung')put(r.id+':expiry',storedDay(r.expiryDate),'Gültig bis','Valid until',name);
  }
 }
 return [...result.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
}
export async function readCalendarHistory(client,uid){
 const checked=async()=>{const {data,error}=await client.auth.getUser();if(error||!data?.user?.id||data.user.is_anonymous||data.user.id!==uid)throw Error('Account changed');};
 await checked();
 const results=await Promise.allSettled([...Object.entries(sources).map(async([source,config])=>{
  const row=await createCloudRepository(client,config[0]).read();
  return {events:row.exists?projectCalendarHistory(source,row.data):[],partial:false};
 }),readWishOccasions(client,uid)]);
 await checked();
 return {events:results.flatMap(r=>r.status==='fulfilled'?r.value.events:[]),partial:results.some(r=>r.status==='rejected'||r.value?.partial)};
}
