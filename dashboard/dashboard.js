import { renderCalendar, calendarDate } from './calendar.mjs';
import {readEstateCalendar,ESTATE_CALENDAR_PREFIX} from '../shared/toolya/connect-calendar-estate.mjs';
import { readCalendarHistory } from '../shared/toolya/connect-calendar-history.mjs';
let calendarHistory=[],historyOwner=null,historyGeneration=0,historyLoading=false,historyPartial=false,historyRead=0;
async function loadCalendarHistory(force=false){
 if(status!=='cloud'||!cloud.userId||historyLoading)return;
 const uid=cloud.userId;
 if(!force&&historyOwner===uid&&Date.now()-historyRead<45000)return;
 const generation=++historyGeneration;historyLoading=true;
 try{
  const result=await readCalendarHistory(globalThis.toolyaDashboardAuthClient,uid);
  if(generation!==historyGeneration||status!=='cloud'||cloud.userId!==uid)return;
  calendarHistory=result.events;historyOwner=uid;historyPartial=result.partial;historyRead=Date.now();
 }catch{if(generation===historyGeneration){calendarHistory=[];historyOwner=null;historyPartial=true;}}
 finally{if(generation===historyGeneration){historyLoading=false;renderItems();}}
}
function clearCalendarHistory(){++historyGeneration;calendarHistory=[];historyOwner=null;historyLoading=false;historyPartial=false;historyRead=0;}
import { dashboardText,dashboardDateLocale,dashboardLocale } from '../shared/toolya/i18n/dashboard-copy.mjs';
import { formatDueTaskDisplay } from '../shared/toolya/i18n/connect-due-display.mjs';
const tx=value=>dashboardText(value,dashboardLocale());
import { createDashboardCloud } from './modules/cloud-sync.mjs';
import { createUnifiedShopping } from './modules/unified-shopping.mjs';
import { createWateringConnect, todayLocal } from '../shared/toolya/connect-watering.mjs';

const tools = [
  ['wishlist','Amazon-Wunschlisten finden','wishes','wishlist.webp'],['kassenbon','Haushaltsbuch','budget','budget.webp'],
  ['kisten','Umzugskisten','moving','moving.webp'],['pflanzen','Pflanzenpflege','plants','plants.webp'],
  ['wg-kasse','WG-Organisator','housemates','wg-organisator.webp'],['notizen','Digitaler Nachlass','estate','digitaler-nachlass.webp'],
  ['kfz','Autokosten','car','autokosten.webp'],['haustier','Tiergesundheit','pet-health','tiergesundheit.webp'],
  ['parken','Parkplatz-Merker','parking','parkplatz-merker.webp'],['verleih','Verliehene Dinge','loans','verliehene-dinge.webp'],
  ['energie','Zählerstände','meters','zaehlerstaende.webp'],['backform','Backform-Rechner','baking','backform-rechner.webp']
].map(([id,name,route,img]) => ({id,name,url:'../tools/'+route+(route==='wishes'?'/public.html':'/'),img:'../assets/toolya/home/'+img}));
const byId = new Map(tools.map(t=>[t.id,t]));
const keys = {favorites:'hub_favorites',recent:'toolya_recent_tools_v1',tasks:'toolya_dashboard_tasks_v1',reminders:'toolya_dashboard_reminders_v1'};
const $ = id => document.getElementById(id);
const MAX_ITEMS = 150;
let pending = false;
let status = 'loading';
function read(key) {
  try { const value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; }
  catch { return []; }
}
function show(msg) { $('notice').textContent = tx(msg); $('notice').hidden = false; }
function save(key, items) {
  try { localStorage.setItem(key, JSON.stringify(items)); return true; }
  catch { show(tx('Lokales Speichern nicht möglich. Bitte überprüfe deinen Browser-Speicher.')); return false; }
}
function element(tag,text,cls) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}
function validLocal(key) {
  return read(key).filter(x=>x && typeof x.id === 'string' && x.id.length <= 170 &&
    typeof x.text === 'string' && x.text.length >= 1 && x.text.length <= 160).slice(0,MAX_ITEMS);
}
function activeItems(kind) {
  if (status === 'cloud') return cloud.snapshot(kind);
  // Local records are import-only after verified login.
  return []; // Fail closed: unknown auth must not reveal another session's browser records.
}
function listTools(id,items,empty) {
  const host=$(id);host.replaceChildren();
  if(!items.length){host.append(element('p',empty,'empty'));return}
  for(const t of items){
    const a=element('a',undefined,'tool-item');a.href=t.url;
    const img=document.createElement('img');img.src=t.img;img.alt='';img.loading='lazy';img.onerror=()=>img.remove();
    const content=element('span',tx(t.name));content.append(element('small',tx('Tool öffnen')));
    a.append(img,content);a.addEventListener('click',()=>recordRecent(t.id));host.append(a);
  }
}
function recordRecent(id) {
  const items=read(keys.recent).filter(x=>typeof x==='string'&&x!==id&&byId.has(x));
  items.unshift(id);save(keys.recent,items.slice(0,5));
}
function renderTools() {
  const fav=[...new Set(status==='cloud'?read(keys.favorites):[])].map(id=>byId.get(id)).filter(Boolean).slice(0,5);
  const recent=[...new Set(status==='cloud'?read(keys.recent):[])].map(id=>byId.get(id)).filter(Boolean).slice(0,5);
  $('fav-count').textContent=fav.length;$('recent-count').textContent=recent.length;
  listTools('favorites',fav,tx('Du hast noch keine Favoriten. Markiere deine Lieblings-Tools auf der Startseite mit einem Stern.'));
  listTools('recent',recent,tx('Noch keine letzten Tools gespeichert. Öffne ein Tool über die Startseite oder hier im Dashboard.'));
}
function newId(){return globalThis.crypto?.randomUUID?.()||String(Date.now())+'-'+Math.random().toString(36).slice(2)}
function refreshFocus(host,id) {
  const field=[...host.querySelectorAll('input[type=checkbox]')].find(input=>input.dataset.entryId===id);
  field?.focus();
}
async function mutation(kind, action, item, completed=false) {
  if(pending || status!=='cloud') return false;
  pending=true;renderControls();
  const key=keys[kind];
  try {
    if(status==='cloud') {
      if(action==='create') await cloud.create(kind,item);
      else await cloud.change(kind,item.id,completed,action==='delete');
    } else {
      const items=validLocal(key);
      if(action==='create') {
        if(items.length>=MAX_ITEMS)throw Error('Maximal '+MAX_ITEMS+' '+(kind==='tasks'?'Aufgaben':'Erinnerungen')+' möglich. Entferne zuerst einen Eintrag.');
        items.push(item);
      } else if(action==='delete') {
        if(!save(key,items.filter(x=>x.id!==item.id)))return false;
        renderItems();return true;
      } else {
        const target=items.find(x=>x.id===item.id);
        if(!target)throw Error(tx('Eintrag wurde nicht gefunden.'));
        target.done=completed;
      }
      if(!save(key,items))return false;
    }
    renderItems();
    return true;
  } catch(error) {
    show(error?.message || tx('Speichern fehlgeschlagen. Es wurden keine lokalen Daten gelöscht.'));
    if(status==='cloud') await cloud.refresh();
    renderItems();
    return false;
  } finally { pending=false;renderControls(); }
}
function renderControls() {
  const disabled=pending || !['local','cloud'].includes(status);
  for(const item of document.querySelectorAll('#task-form input,#task-form button,#reminder-form input,#reminder-form button,#tasks input,#tasks button,#reminders input,#reminders button')) item.disabled=disabled;
  $('import-local').disabled=disabled || status!=='cloud';
  $('sync-retry').disabled=pending;
}
async function removeWithFocus(kind,item) {
  const host=$(kind==='tasks'?'tasks':'reminders');
  const buttons=[...host.querySelectorAll('button[data-entry-id]')];
  const index=buttons.findIndex(button=>button.dataset.entryId===item.id);
  const restore=host.contains(document.activeElement);
  const ok=await mutation(kind,'delete',item);
  if(ok && restore) {
    const remaining=[...host.querySelectorAll('button[data-entry-id]')];
    (remaining[Math.min(index,remaining.length-1)] || $(kind==='tasks'?'task-text':'reminder-text')).focus();
  }
}
// Connected tool tasks remain source-owned; shopping is no longer exposed here.
let connectedShopping=null, connectedTasks=[], connectedOwner=null;
let connectedBusy=false, connectedLoading=false, connectedGeneration=0, connectedLastRead=0;
function resetUnified(){
 ++connectedGeneration;connectedShopping=null;connectedTasks=[];connectedOwner=null;connectedLastRead=0;connectedLoading=false;renderItems();
}
async function loadUnified(force=false){
 if(status!=='cloud'||!cloud.userId||connectedBusy||connectedLoading)return;
 const uid=cloud.userId;
 if(!force&&connectedOwner===uid&&Date.now()-connectedLastRead<45000)return;
 const generation=++connectedGeneration;connectedLoading=true;
 try{
  const source=connectedShopping||createUnifiedShopping(globalThis.toolyaDashboardAuthClient,{tasksOnly:true});
  const state=await source.load();
  if(generation!==connectedGeneration||status!=='cloud'||cloud.userId!==uid||state.userId!==uid)return;
  connectedShopping=source;connectedOwner=uid;connectedTasks=state.tasks;connectedLastRead=Date.now();
 }catch{if(generation===connectedGeneration){connectedShopping=null;connectedOwner=null;connectedTasks=[];}}
 finally{if(generation===connectedGeneration){connectedLoading=false;renderItems();}}
}
async function changeConnected(item,done){
 if(status!=='cloud'||!connectedShopping||connectedBusy||item.kind!=='task')return;
 const uid=cloud.userId;connectedBusy=true;renderItems();
 try{
  const result=await connectedShopping.setDone(item,done);
  if(status!=='cloud'||cloud.userId!==uid||result.userId!==uid)return;
  connectedTasks=result.tasks;connectedLastRead=Date.now();
 }catch(error){show(error?.message||'Änderung nicht bestätigt.');connectedBusy=false;await loadUnified(true);}
 finally{connectedBusy=false;renderItems();}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&status==='cloud')void loadUnified(true);});
setInterval(()=>{if(!document.hidden&&status==='cloud'){void loadUnified();void loadCalendarHistory();}},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&status==='cloud')void loadCalendarHistory(true);});

function renderItems() {
  const tasks=activeItems('tasks');
  const reminders=activeItems('reminders').filter(x=>typeof x.due==='string'&&!Number.isNaN(Date.parse(x.due))).sort((a,b)=>a.due.localeCompare(b.due));
  const waterTasks=upcomingWateringTasks();
  const calendarTasks=status==='cloud'&&connectedOwner===cloud.userId?connectedTasks:[];
  const extraTasks=calendarTasks.filter(t=>!t.done&&!t.calendarOnly);
  $('task-count').textContent=tasks.filter(t=>!t.done).length+waterTasks.length+extraTasks.length;
  $('reminder-count').textContent=reminders.filter(r=>!r.done).length;
  const taskHost=$('tasks');taskHost.replaceChildren();
  if(!tasks.length&&!waterTasks.length&&!extraTasks.length)taskHost.append(element('li',tx('Noch keine Aufgaben angelegt.'),'empty'));
  for(const t of tasks) {
    const li=element('li',undefined,t.done?'done':'');
    const cb=document.createElement('input');cb.type='checkbox';cb.checked=!!t.done;
    cb.setAttribute('aria-label','Aufgabe '+t.text+' erledigt');cb.dataset.entryId=t.id;
    cb.onchange=async()=>{const ok=await mutation('tasks','toggle',t,cb.checked);if(ok)refreshFocus($('tasks'),t.id)};
    const txt=element('span',t.text);
    const del=element('button',tx('Entfernen'));del.type='button';
    del.setAttribute('aria-label','Aufgabe entfernen: '+t.text);del.dataset.entryId=t.id;
    del.onclick=()=>removeWithFocus('tasks',t);
    li.append(cb,txt,del);taskHost.append(li);
  }
  for(const item of waterTasks) {
    const li=element('li',undefined,'water-connect-item'+(item.overdue?' overdue':''));
    const txt=element('span','💧 '+item.name);
    txt.append(element('small',tx('Gießplan · ')+new Date(item.due+'T12:00:00Z').toLocaleDateString(dashboardDateLocale(),{dateStyle:'medium'})+
      (item.overdue?tx(' · überfällig'):''),'date'));
    const button=element('button',tx('Gegossen'));button.type='button';
    button.setAttribute('aria-label',item.name+' heute gegossen');
    button.disabled=wateringBusy;
    button.onclick=()=>completeWatering(item);
    li.append(txt,button);taskHost.append(li);
  }
  for(const item of extraTasks) {
    const li=element('li',undefined,'connect-task');
    const title=formatDueTaskDisplay(item,dashboardLocale());
    if(!item.readonly) {
      const cb=document.createElement('input');cb.type='checkbox';cb.checked=false;cb.disabled=connectedBusy;
      cb.setAttribute('aria-label',dashboardLocale()==='en'
        ? 'Mark '+tx(item.origin)+' · '+title+' as completed'
        : item.origin+' · '+title+' erledigt');
      cb.onchange=()=>changeConnected(item,cb.checked);
      li.append(cb);
    } else {
      const marker=element('span','📅','connect-task-marker');
      marker.setAttribute('aria-hidden','true');li.append(marker);
    }
    const span=element('span',title);
    const due=item.due&&/^\d{4}-\d{2}-\d{2}$/.test(item.due)?
      ' · '+new Date(item.due+'T12:00:00Z').toLocaleDateString(dashboardDateLocale(),{dateStyle:'medium'}):'';
    span.append(element('small',tx(item.origin)+(item.assignee?' · '+item.assignee:'')+due,'date'));
    const link=element('a',tx('Tool öffnen'));link.href=item.url;
    li.append(span,link);taskHost.append(li);
  }
  const remindHost=$('reminders');remindHost.replaceChildren();
  if(!reminders.length)remindHost.append(element('li',tx('Noch keine Erinnerungen angelegt.'),'empty'));
  for(const r of reminders) {
    const overdue=!r.done&&Date.parse(r.due)<=Date.now();
    const li=element('li',undefined,(r.done?'done ':'')+(overdue?'overdue':''));
    const cb=document.createElement('input');cb.type='checkbox';cb.checked=!!r.done;
    cb.setAttribute('aria-label','Erinnerung '+r.text+' erledigt');cb.dataset.entryId=r.id;
    cb.onchange=async()=>{const ok=await mutation('reminders','toggle',r,cb.checked);if(ok)refreshFocus($('reminders'),r.id)};
    const txt=element('span',r.text);
    txt.append(element('small',new Date(r.due).toLocaleString(dashboardDateLocale(),{dateStyle:'medium',timeStyle:'short'})+(overdue?tx(' · Fällig'):''),'date'));
    const del=element('button',tx('Entfernen'));del.type='button';del.dataset.entryId=r.id;
    del.setAttribute('aria-label','Erinnerung entfernen: '+r.text);
    del.onclick=()=>removeWithFocus('reminders',r);
    li.append(cb,txt,del);remindHost.append(li);
  }
  renderControls();
  const history=status==='cloud'&&cloud.userId?[...(historyOwner===cloud.userId?calendarHistory:[]),...readEstateCalendar(localStorage,cloud.userId)]:[];
  $('calendar-source-status').textContent=tx(historyPartial?'Einige Kalenderquellen sind nicht verfügbar.':'');
  renderCalendar([
    ...history.map(e=>({...e,title:dashboardLocale()==='en'?e.titleEn:e.titleDe,source:dashboardLocale()==='en'?e.sourceEn:e.sourceDe})),
    ...reminders.map(r=>({id:'own:'+r.id,date:calendarDate(new Date(r.due)),due:r.due,title:r.text,source:'Toolya',done:r.done,action:()=>mutation('reminders','toggle',r,!r.done),remove:()=>mutation('reminders','delete',r)})),
    ...waterTasks.map(t=>({id:'plant:'+t.id,date:t.due,title:t.name,source:tx('Pflanzenpflege'),done:!!t.done,url:'../tools/plants/',action:t.done?null:()=>completeWatering(t)})),
    ...calendarTasks.filter(t=>t.due&&/^\d{4}-\d{2}-\d{2}$/.test(t.due)).map(t=>({id:t.id,date:t.due,title:formatDueTaskDisplay(t,dashboardLocale()),source:tx(t.origin),time:t.time,done:t.done,url:t.url,action:t.readonly?null:()=>changeConnected(t,!t.done)}))
  ]);
}
// Watering tasks are projections of the authoritative plants snapshot, not duplicate todos.
let watering=null, wateringTasks=[], wateringUserId=null, wateringBusy=false, wateringLoadGeneration=0;
let wateringLastRead=0;
function clearWatering(message='Zum Synchronisieren bitte mit deinem Toolya-Konto anmelden.') {
  wateringLoadGeneration++;
  watering=null;wateringTasks=[];wateringUserId=null;wateringLastRead=0;
  $('watering-connect-status').textContent=message;
  $('watering-connect-form').hidden=true;
  renderItems();
}
async function completeWatering(item) {
  if(wateringBusy||status!=='cloud'||!watering)return;
  wateringBusy=true;++wateringLoadGeneration;renderItems();
  let failed=false;
  try {
    const data=await watering.complete(item.id);
    if(status!=='cloud'||wateringUserId!==data.userId)return;
    wateringTasks=data.tasks;void loadCalendarHistory(true);
    $('watering-connect-status').textContent='Gießvorgang im Pflanzen-Tool gespeichert.';
  } catch(error) {
    $('watering-connect-status').textContent='Gießvorgang nicht bestätigt: '+(error?.message||'Bitte Gießplan neu laden.');
    failed=true;
  } finally {wateringBusy=false;if(failed)await loadWatering(true);else renderWatering();}
}
function upcomingWateringTasks() {
  if(status!=='cloud'||!watering||wateringUserId!==cloud.userId)return [];
  const today=todayLocal();
  return wateringTasks;
}
function renderWatering() {
  renderItems();
  const select=$('watering-connect-plant'),current=select.value;
  select.replaceChildren();
  for(const item of wateringTasks){
    const option=document.createElement('option');
    option.value=item.id;option.textContent=item.name;
    select.append(option);
  }
  if(wateringTasks.some(x=>x.id===current))select.value=current;
  $('watering-connect-form').hidden=wateringTasks.length===0;
  $('watering-connect-form').querySelector('button').disabled=wateringBusy;
}
async function loadWatering(force=false) {
  if(status!=='cloud'||!cloud.userId)return;
  if(wateringBusy)return;
  const uid=cloud.userId;
  if(!force && uid===wateringUserId && Date.now()-wateringLastRead<45000)return;
  const generation=++wateringLoadGeneration;
  $('watering-connect-status').textContent='Gießplan wird geladen …';
  try{
    // Account settings already owns the live Supabase client used by the dashboard.
    const client=globalThis.toolyaDashboardAuthClient;
    if(!client)throw Error('Toolya-Konto nicht verfügbar.');
    const connector=createWateringConnect(client);
    const snapshot=await connector.read();
    if(generation!==wateringLoadGeneration||status!=='cloud'||cloud.userId!==uid||snapshot.userId!==uid)return;
    watering=connector;wateringUserId=uid;wateringTasks=snapshot.tasks;wateringLastRead=Date.now();
    $('watering-connect-status').textContent=snapshot.exists?
      'Gießaufgaben aus Toolya Cloud · '+wateringTasks.length+' Pflanzen':
      'Noch kein Gießplan vorhanden. Lege zuerst eine Pflanze an.';
    renderWatering();
  }catch(error){
    if(generation!==wateringLoadGeneration)return;
    watering=null;wateringTasks=[];wateringUserId=null;
    $('watering-connect-form').hidden=true;
    renderItems();
    $('watering-connect-status').textContent='Gießplan nicht verfügbar: '+(error?.message||'Bitte später erneut öffnen.');
  }
}
$('watering-connect-form').addEventListener('submit',async event=>{
  event.preventDefault();
  if(wateringBusy||status!=='cloud'||!watering)return;
  const id=$('watering-connect-plant').value, date=$('watering-connect-date').value;
  if(!id||!date)return;
  wateringBusy=true;++wateringLoadGeneration;renderWatering();
  let failed=false;
  try{
    const result=await watering.schedule(id,date);
    if(status!=='cloud'||wateringUserId!==result.userId)return;
    wateringTasks=result.tasks;void loadCalendarHistory(true);
    $('watering-connect-status').textContent='Gießaufgabe im Pflanzen-Tool eingeplant.';
  }catch(error){
    $('watering-connect-status').textContent='Planung nicht gespeichert: '+(error?.message||'Bitte erneut laden.');
    failed=true;
  }finally{wateringBusy=false;if(failed)await loadWatering(true);else renderWatering();}
});
$('watering-connect-date').min=todayLocal();
$('watering-connect-date').value=todayLocal();

const cloud=createDashboardCloud(({status:next,message,userId})=>{
  status=next;
  if(next==='cloud'){void loadWatering();void loadUnified();void loadCalendarHistory();}
  else {clearCalendarHistory();resetUnified();}
  if(next!=='cloud')clearWatering(next==='local'?'Für Gießaufgaben bitte anmelden.':'Gießplan bis zur bestätigten Anmeldung gesperrt.');
  document.documentElement.dataset.dashboardSync=next;
  $('sync-status').textContent=next==='cloud'?'☁ Kalender synchronisiert':next==='local'?'Bitte anmelden':next==='loading'?'Cloud wird geladen …':'Cloud nicht erreichbar';
  $('sync-detail').textContent=message||(next==='local'?'Melde dich an, um Aufgaben und Erinnerungen zu nutzen.':'');
  $('sync-retry').hidden=next!=='error';
  $('import-local').hidden=next!=='cloud'||!(validLocal(keys.tasks).length||validLocal(keys.reminders).length);
  $('import-local').dataset.userId=userId||'';
  renderItems();renderTools();
});

$('task-form').addEventListener('submit',async e=>{
  e.preventDefault();const input=$('task-text'),text=input.value.trim();if(!text)return;
  if(await mutation('tasks','create',{id:newId(),text,done:false}))input.value='';
  input.focus();
});
$('reminder-form').addEventListener('submit',async e=>{
  e.preventDefault();
  const text=$('reminder-text').value.trim(),due=$('reminder-date').value;
  if(!text||!due||Number.isNaN(Date.parse(due)))return;
  if(await mutation('reminders','create',{id:newId(),text,due:new Date(due).toISOString(),done:false})){
    $('reminder-text').value='';$('reminder-date').value='';
  }
});
$('import-local').addEventListener('click',async()=>{
  if(status!=='cloud'||pending)return;
  const local={tasks:validLocal(keys.tasks),reminders:validLocal(keys.reminders)};
  if(!local.tasks.length&&!local.reminders.length)return;
  const count=local.tasks.length+local.reminders.length;
  if(!confirm(count+' lokale Einträge sicher in dieses angemeldete Toolya-Konto übernehmen?\n\nBereits synchronisierte Einträge werden nicht überschrieben. Alle lokalen Einträge bleiben erhalten.'))return;
  pending=true;renderControls();
  try {
    await cloud.importLocal(local);
    await cloud.refresh(); // guarded by pending in UI, but cloud import has completed
    show('Übernahme abgeschlossen. Lokale Browser-Einträge wurden nicht gelöscht. Wiederholte Übernahmen erzeugen keine Duplikate.');
  } catch(error) {
    show(error?.message||'Übernahme fehlgeschlagen. Browserdaten bleiben erhalten.');
    await cloud.refresh();
  } finally {pending=false;renderControls();}
});
$('sync-retry').addEventListener('click',()=>{void cloud.start();});
window.addEventListener('storage',e=>{
  if(e.key?.startsWith(ESTATE_CALENDAR_PREFIX)&&status==='cloud')renderItems();
  if(Object.values(keys).includes(e.key)||e.key===null){
    renderTools();
    if(status==='local')renderItems();
    if(status==='cloud')$('import-local').hidden=!(validLocal(keys.tasks).length||validLocal(keys.reminders).length);
  }
});
document.addEventListener('toolya:dashboard-locale-change',()=>{renderTools();renderItems();});
window.addEventListener('pageshow', event => {
  if (event.persisted) renderTools();
});
renderTools();renderItems();cloud.start();
