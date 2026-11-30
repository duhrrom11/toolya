export function calendarDate(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
let selected=new Date(),view='month',events=[];
const $=id=>document.getElementById(id);
const add=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
const make=(tag,text,cls)=>{const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el};
// Expand projections only for visible dates, without storing or completing predicted events.
export function calendarEventsForDay(items,key){
 const target=Date.parse(key+'T00:00:00Z');
 return items.flatMap(e=>{
  if(e.date===key)return [e];
  if(!Number.isSafeInteger(e.repeatDays)||e.repeatDays<1||e.repeatDays>3650||e.done)return [];
  const start=Date.parse(e.date+'T00:00:00Z'),delta=(target-start)/86400000;
  if(!Number.isFinite(delta)||delta<=0||delta%e.repeatDays!==0)return [];
  return [{...e,id:e.id+':'+key,date:key,due:null,action:null,remove:null}];
 });
}
function paint(){
 const host=$('calendar-grid');if(!host)return;
 const locale=document.documentElement.lang==='en'?'en':'de';
 const fmt=(d,options)=>d.toLocaleDateString(locale==='en'?'en-GB':'de-DE',options);
 const first=new Date(selected.getFullYear(),selected.getMonth(),1);
 const monday=d=>add(d,-((d.getDay()+6)%7));
 const start=view==='month'?monday(first):view==='week'?monday(selected):selected;
 const count=view==='month'?Math.ceil(((first.getDay()+6)%7+new Date(first.getFullYear(),first.getMonth()+1,0).getDate())/7)*7:view==='week'?7:1;
 $('calendar-period').textContent=fmt(selected,view==='month'?{month:'long',year:'numeric'}:{dateStyle:'long'});
 host.replaceChildren();host.dataset.view=view;
 for(let i=0;i<count;i++){
  const d=add(start,i),key=calendarDate(d);
  const cell=make('div','','calendar-day');if(key===calendarDate(new Date()))cell.classList.add('today');
  if(view==='month'&&d.getMonth()!==selected.getMonth())cell.classList.add('outside');
  const btn=make('button',fmt(d,{weekday:'short',day:'numeric'}),'calendar-day-label');btn.type='button';btn.onclick=()=>{selected=d;view='day';paint()};cell.append(btn);
  for(const event of calendarEventsForDay(events,key)){
   const item=make(event.url?'a':'div',event.title,'calendar-event');if(event.url)item.href=event.url;
   if(event.done)item.classList.add('completed');
   item.append(make('small',event.source));cell.append(item);
  }
  host.append(cell);
 }
 for(const b of document.querySelectorAll('[data-calendar-view]'))b.setAttribute('aria-pressed',String(b.dataset.calendarView===view));
 const list=$('calendar-agenda');list.replaceChildren();
 const current=calendarEventsForDay(events,calendarDate(selected)).sort((a,b)=>(a.due||'').localeCompare(b.due||''));
 for(const e of current){
 const item=make('div','','calendar-event agenda-event');if(e.done)item.classList.add('completed');
 const title=make(e.url?'a':'strong',e.title);if(e.url)title.href=e.url;
 item.append(title,make('small',e.source+(e.time?' · '+e.time:e.due?' · '+new Date(e.due).toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'}):'')));
 for(const [label,action] of [[e.done?(locale==='en'?'Reopen':'Wieder öffnen'):(locale==='en'?'Done':'Erledigt'),e.action],[locale==='en'?'Delete':'Entfernen',e.remove]]){
 if(typeof action!=='function')continue;
 const button=make('button',label);button.type='button';button.onclick=async()=>{if(action===e.remove&&!confirm(locale==='en'?'Delete this event?':'Diesen Termin entfernen?'))return;button.disabled=true;try{await action()}finally{button.disabled=false}};item.append(button);
 }
 list.append(item);
 }
 if(!current.length)list.append(make('p',locale==='en'?'No dated events on this day.':'Keine datierten Termine an diesem Tag.','hint'));
}
export function renderCalendar(items){events=items.filter(e=>/^\d{4}-\d{2}-\d{2}$/.test(e.date));paint()}
for(const b of document.querySelectorAll('[data-calendar-view]'))b.onclick=()=>{view=b.dataset.calendarView;paint()};
for(const b of document.querySelectorAll('[data-calendar-move]'))b.onclick=()=>{const n=Number(b.dataset.calendarMove);selected=n===0?new Date():view==='month'?new Date(selected.getFullYear(),selected.getMonth()+n,1):add(selected,n*(view==='week'?7:1));paint()};
document.addEventListener('toolya:dashboard-locale-change',paint);
document.querySelector('a[href="#calendar-create"]')?.addEventListener('click',()=>{const details=$('calendar-create');details.open=true;const input=$('reminder-date');if(!input.value)input.value=calendarDate(selected)+'T09:00';$('reminder-text').focus()});

