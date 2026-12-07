import {db} from './toolya-client.mjs';
const $=id=>document.getElementById(id);
let user=null,items=[],editing=null,filter='all',mutationBusy=false,editorRevision=0;
const draft=()=>JSON.stringify(['title','person','date','repeat','remind','notes'].map(id=>id==='repeat'?$(id).checked:$(id).value));
const today=()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())};
const parse=s=>{const [y,m,d]=s.split('-').map(Number);return {y,m,d}};
const validDay=(y,m,d)=>new Date(Date.UTC(y,m-1,d)).getUTCMonth()===m-1;
function occurrence(item){
 const {y,m,d}=parse(item.occasion_date);const base=Date.UTC(y,m-1,d);
 if(!item.repeats_yearly)return base;
 const now=new Date(today());let year=now.getUTCFullYear();
 function forYear(yr){return Date.UTC(yr,m-1,m===2&&d===29&&!validDay(yr,2,29)?28:d)}
 let next=forYear(year);if(next<today())next=forYear(++year);
 return next;
}
const daysUntil=item=>Math.round((occurrence(item)-today())/86400000);
const language=()=>globalThis.__toolyaWishesLocale==='en'?'en':'de';
const ui=(de,en)=>language()==='en'?en:de;
const dateNodes=new WeakMap();
const format=timestamp=>new Intl.DateTimeFormat(ui('de-DE','en-GB'),{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(timestamp));
const reminder=item=>{const days=daysUntil(item);return days>=0&&days<=item.reminder_days};
function reset(){editorRevision++;editing=null;$('form').reset();$('repeat').checked=true;$('remind').value='14';$('formTitle').textContent='➕ Anlass hinzufügen';$('save').textContent='Anlass speichern';$('cancel').hidden=true}
function render(){
 const active=items.map(item=>({...item,next:occurrence(item),days:daysUntil(item)})).filter(item=>item.days>=0).sort((a,b)=>a.next-b.next||a.title.localeCompare(b.title,'de'));
 $('countAll').textContent=items.length;
 $('countSoon').textContent=active.filter(x=>x.days<=30).length;
 $('countDue').textContent=active.filter(reminder).length;
 document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
 const rows=active.filter(x=>filter==='all'||(filter==='soon'?x.days<=30:reminder(x)));
 const root=$('events');root.replaceChildren();
 if(!rows.length){const p=document.createElement('p');p.className='empty';p.setAttribute('data-wish-owned-copy','');p.textContent=filter==='due'?'Aktuell keine anstehenden Erinnerungen.':filter==='soon'?'In den nächsten 30 Tagen stehen keine Anlässe an.':'Noch keine kommenden Anlässe. Lege deinen ersten Termin an.';root.append(p)}
 for(const item of rows){
  const card=document.createElement('article');card.className='event';
  const main=document.createElement('div'),badge=document.createElement('span');badge.className='badge';badge.setAttribute('data-wish-owned-copy','');badge.textContent=reminder(item)?'🔔 Erinnerung aktiv':item.repeats_yearly?'🔁 Jährlich':'📅 Einmalig';
  const title=document.createElement('h3');title.setAttribute('data-user-content','');title.textContent=item.title+(item.person_name?' · '+item.person_name:'');
  const time=document.createElement('time');time.dateTime=new Date(item.next).toISOString().slice(0,10);const paint=()=>{time.textContent=format(item.next)+' · '+(item.days===0?ui('Heute','Today'):item.days===1?ui('Morgen','Tomorrow'):ui('in '+item.days+' Tagen','in '+item.days+' days'))};dateNodes.set(time,paint);paint();
  main.append(badge,title,time);
  if(item.notes){const p=document.createElement('p');p.textContent=item.notes;main.append(p)}
  const controls=document.createElement('div'),edit=document.createElement('button'),remove=document.createElement('button');
  edit.type='button';edit.textContent='✏️ Bearbeiten';edit.addEventListener('click',()=>{if(!card.isConnected)return;editorRevision++;editing=item.id;$('title').value=item.title;$('person').value=item.person_name||'';$('date').value=item.occasion_date;$('repeat').checked=item.repeats_yearly;$('remind').value=String(item.reminder_days);$('notes').value=item.notes||'';$('formTitle').textContent='✏️ Anlass bearbeiten';$('save').textContent='Änderungen speichern';$('cancel').hidden=false;$('form').scrollIntoView({behavior:'smooth',block:'start'});$('title').focus()});
  remove.type='button';remove.textContent='🗑️ Löschen';remove.addEventListener('click',async()=>{if(mutationBusy||!user||!card.isConnected)return;if(!confirm('Diesen Anlass dauerhaft löschen?'))return;const owner=user.id,revision=editorRevision,submittedDraft=draft();mutationBusy=true;remove.disabled=true;
   try{const {data,error}=await db.from('wishlist_occasions').delete().eq('id',item.id).eq('user_id',owner).select('id');if(error||!data?.some(row=>row.id===item.id))throw error||Error('not confirmed');if(user?.id!==owner)return;items=items.filter(x=>x.id!==item.id);if(editing===item.id&&editorRevision===revision&&draft()===submittedDraft)reset();render();$('status').textContent='Anlass gelöscht.'}
   catch{if(user?.id===owner)$('status').textContent='Löschen fehlgeschlagen.'}
   finally{mutationBusy=false;remove.disabled=false}
  });
  controls.append(edit,remove);card.append(main,controls);root.append(card);
 }
}
async function load(){
 const {data,error}=await db.auth.getUser();user=data?.user;
 if(error||!user){$('login').hidden=false;$('status').textContent='Bitte anmelden.';return}
 $('content').hidden=false;
 const {data:rows,error:loadError}=await db.from('wishlist_occasions').select('id,title,person_name,occasion_date,repeats_yearly,reminder_days,notes').eq('user_id',user.id).order('occasion_date',{ascending:true}).limit(1000);
 if(loadError)throw loadError;items=rows||[];render();$('status').textContent=items.length===1000?'Die ersten 1000 Anlässe wurden geladen.':'Deine privaten Anlässe sind aktuell.';
}
$('form').addEventListener('submit',async event=>{
 event.preventDefault();if(!user||mutationBusy)return;
 const title=$('title').value.trim(),date=$('date').value;
 if(!title||!date){$('status').textContent='Bitte Titel und Datum angeben.';return}
 const payload={title,person_name:$('person').value.trim()||null,occasion_date:date,repeats_yearly:$('repeat').checked,reminder_days:Number($('remind').value),notes:$('notes').value.trim()||null,updated_at:new Date().toISOString()};
 const owner=user.id,submittedId=editing,revision=editorRevision,submittedDraft=draft();mutationBusy=true;$('save').disabled=true;
 try{
  const result=submittedId?await db.from('wishlist_occasions').update(payload).eq('id',submittedId).eq('user_id',owner).select('id,title,person_name,occasion_date,repeats_yearly,reminder_days,notes').single():await db.from('wishlist_occasions').insert({...payload,user_id:owner}).select('id,title,person_name,occasion_date,repeats_yearly,reminder_days,notes').single();
  if(result.error||!result.data?.id)throw result.error||Error('not confirmed');if(user?.id!==owner)return;
  items=items.filter(x=>x.id!==result.data.id);items.push(result.data);if(editorRevision===revision&&draft()===submittedDraft)reset();render();$('status').textContent='Anlass dauerhaft gespeichert.';
 }catch{if(user?.id===owner)$('status').textContent='Speichern fehlgeschlagen. Bitte Angaben prüfen.'}
 finally{mutationBusy=false;$('save').disabled=false}
});
$('cancel').addEventListener('click',reset);
document.querySelectorAll('[data-filter]').forEach(button=>button.addEventListener('click',()=>{filter=button.dataset.filter;render()}));
document.addEventListener('toolya:wishes-locale-change',()=>{for(const node of $('events').querySelectorAll('time'))dateNodes.get(node)?.()});
load().catch(()=>{$('status').textContent='Anlässe konnten nicht geladen werden. Bitte später erneut versuchen.'});
