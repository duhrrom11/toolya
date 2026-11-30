// Server-side owner-only projection. Shared WG memberships are deliberately not
// exported: an external bearer link must not expose another owner's workspace.
import {projectCalendarHistory} from '../../../shared/toolya/connect-calendar-history.mjs';
import {projectDueTasks,validDay} from '../../../shared/toolya/connect-due-sources.mjs';
import {projectWateringTasks} from '../../../shared/toolya/connect-watering.mjs';
import {projectWishOccasions} from '../../../shared/toolya/connect-calendar-wishes.mjs';
import {projectGiftTasks} from '../../../shared/toolya/connect-gift-tasks.mjs';
import {projectWgCalendar} from '../../../shared/toolya/connect-wg-lists.mjs';
import {formatDueTaskDisplay} from '../../../shared/toolya/i18n/connect-due-display.mjs';
import {calendarEventsForDay} from '../../../shared/toolya/calendar-recurrence.mjs';
export const toolKeys=Object.freeze({moving:'umzugskisten-inventar',budget:'haushaltsbuch-kassenbon',meters:'zaehlerstaende-erfassen',parking:'parkplatz-merker-parkschein-timer',baking:'backform-umrechner',plants:'pflanzenpflege-giessplan',car:'autokosten-reifenwechsel','pet-health':'haustier-gesundheitspass',loans:'verliehene-gegenstaende-verwalten'});
export const allowedSources=Object.freeze([...Object.keys(toolKeys),'wishes','wg']);
export function approvedSources(value){return Array.isArray(value)?allowedSources.filter(s=>value.includes(s)):[];}
export function pushSources(value){return approvedSources(value).filter(s=>!['meters','parking','baking'].includes(s));}
const labels={moving:['Umzugskisten','Moving boxes'],budget:['Haushaltsbuch','Household budget'],meters:['Zählerstände','Meter readings'],parking:['Parkplatz-Merker','Parking saver'],baking:['Backform-Rechner','Cake pan calculator'],plants:['Pflanzenpflege','Plant care'],car:['Autokosten','Vehicle costs'],'pet-health':['Tiergesundheit','Pet health'],loans:['Verliehene Dinge','Lent items'],wishes:['Geschenkeplaner','Gift planner'],wg:['WG-Organisator','Housemates']};
const tasks=(rows,source,lang)=>rows.filter(t=>validDay(t.due)).map(t=>({id:t.id,date:t.due,title:formatDueTaskDisplay(t,lang),source:labels[source][lang==='en'?1:0],done:!!t.done,notify:!t.done,time:t.time||null}));
export async function readApprovedEvents(db,uid,selection,lang='de'){
 if(typeof uid!=='string'||!uid)throw Error('owner_required');
 const events=[];
 for(const source of approvedSources(selection)){
  if(Object.hasOwn(toolKeys,source)){
   const tool=toolKeys[source];
   const {data:row,error}=await db.from('user_data').select('user_id,tool,data').eq('user_id',uid).eq('tool',tool).maybeSingle();
   if(error)throw error;if(!row)continue;
   if(row.user_id!==uid||row.tool!==tool)throw Error('owner_mismatch');
   for(const e of projectCalendarHistory(source,row.data)){
    // Historical records and conditional forecasts are not actionable notifications.
    const notify=!e.done&&!e.repeatDays&&(/:(warranty|return|expiry)$/.test(e.id));
    events.push({id:e.id,date:e.date,due:e.due,title:lang==='en'?e.titleEn:e.titleDe,source:lang==='en'?e.sourceEn:e.sourceDe,done:e.done,repeatDays:e.repeatDays,notify});
   }
   if(['loans','car','pet-health'].includes(source))events.push(...tasks(projectDueTasks(source==='pet-health'?'pet':source,row.data,undefined,true),source,lang));
   if(source==='plants')events.push(...projectWateringTasks(row.data).map(t=>({id:'plant:'+t.id,date:t.due,title:(lang==='en'?'Water: ':'Gießen: ')+t.name,source:labels.plants[lang==='en'?1:0],notify:true,done:false})));
  }else if(source==='wishes'){
   const [a,b]=await Promise.all([db.from('wishlist_occasions').select('id,user_id,title,occasion_date,repeats_yearly').eq('user_id',uid).limit(1000),db.from('wishlist_gift_tasks').select('id,user_id,title,due_date,status,archived_at').eq('user_id',uid).is('archived_at',null).limit(1000)]);
   if(a.error||b.error||a.data?.length>=1000||b.data?.length>=1000)throw Error('source_unavailable');
   for(const e of projectWishOccasions(a.data,uid))events.push({id:e.id,date:e.date,title:lang==='en'?e.titleEn:e.titleDe,source:labels.wishes[lang==='en'?1:0],repeatYearly:e.repeatYearly,notify:true,done:false});
   events.push(...tasks(projectGiftTasks(b.data,uid),source,lang));
  }else if(source==='wg'){
   const {data,error}=await db.from('wg_spaces').select('id,owner_id,payload').eq('owner_id',uid).limit(100);
   if(error||data?.length>=100)throw Error('source_unavailable');
   events.push(...tasks((data||[]).filter(r=>r.owner_id===uid).flatMap(projectWgCalendar),source,lang));
  }
 }
 if(events.length>10000)throw Error('too_many_events');
 return events;
}
export function dueConnectedEvents(events,now=new Date()){
 // Date-only reminders are due at 09:00 UTC, not an invented appointment time.
 const day=now.toISOString().slice(0,10),previous=new Date(now.getTime()-86400000).toISOString().slice(0,10);
 return [previous,day].flatMap(date=>calendarEventsForDay(events,date)).filter(e=>e.notify===true&&!e.done).map(e=>({...e,dueAt:e.date+'T'+('09:00')+':00Z'})).filter(e=>Date.parse(e.dueAt)<=now.getTime()&&Date.parse(e.dueAt)>now.getTime()-86400000);
}
export async function connectedDeliveryId(id){
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('toolya-connected:'+id)));
 bytes[6]=(bytes[6]&15)|128;bytes[8]=(bytes[8]&63)|128;
 const hex=Array.from(bytes.slice(0,16),b=>b.toString(16).padStart(2,'0')).join('');
 return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}
