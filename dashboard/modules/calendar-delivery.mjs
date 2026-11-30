// Explicit user gestures only. Never persist the private feed token in browser storage.
const $=id=>document.getElementById(id);
const en=()=>document.documentElement.lang==='en';
const msg=(de,english)=>{$('delivery-status').textContent=en()?english:de};
const client=()=>globalThis.toolyaDashboardAuthClient||globalThis.toolyaAuth?.get();
let owner=null,generation=0,busy=false;
function clearLink(){const field=$('ics-link');field.value='';field.hidden=true;$('ics-copy').hidden=true;}
async function identity(){const db=client();if(!db)throw Error('login');const {data,error}=await db.auth.getUser();if(error||!data?.user?.id||data.user.is_anonymous)throw Error('login');return {db,uid:data.user.id};}
async function call(action,extra={},expected){
 const {db,uid}=await identity();if(uid!==expected)throw Error('account_changed');
 const {data:sessionData,error:sessionError}=await db.auth.getSession();
 const token=sessionData?.session?.access_token;
 if(sessionError||!token)throw Error('login');
 const {data:verified,error:verifyError}=await db.auth.getUser(token);
 if(verifyError||verified?.user?.id!==uid||verified.user.is_anonymous)throw Error('account_changed');
 const {data,error}=await db.functions.invoke('dashboard-calendar',{headers:{Authorization:'Bearer '+token},body:{action,...extra}});
 if(error)throw error;
 if((await identity()).uid!==uid)throw Error('account_changed');
 return data;
}
const selectedSources=kind=>Array.from($(kind+'-sources').querySelectorAll('input:checked'),el=>el.value);
function clearSources(){for(const el of document.querySelectorAll('#ics-sources input,#push-sources input'))el.checked=false;}
function reset(){clearSources();++generation;owner=null;clearLink();$('delivery-status').textContent='';}
async function run(fn){
 if(busy)return;
 busy=true;const controls=Array.from($('calendar-delivery').querySelectorAll('button,input'));for(const el of controls)el.disabled=true;const seq=++generation;
 try{
  const {uid}=await identity();if(seq!==generation)return;
  if(owner!==uid){clearLink();owner=uid;}
  await fn(uid,()=>seq===generation&&owner===uid);
 }catch{if(seq===generation)msg('Vorgang nicht bestätigt. Bitte anmelden oder später erneut versuchen.','Action not confirmed. Sign in or try again later.');}
 finally{busy=false;for(const el of controls)el.disabled=false;}
}
function decode(key){if(typeof key!=='string'||! /^[A-Za-z0-9_-]{87}$/.test(key))throw Error('invalid_key');return Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));}
async function registration(){if(!navigator.serviceWorker||!window.PushManager||!window.Notification)throw Error('unsupported');const reg=await navigator.serviceWorker.getRegistration('/');if(!reg?.active)throw Error('worker_unavailable');return reg;}
$('ics-create').onclick=()=>run(async(uid,current)=>{
 if(!confirm(en()?'Create a private link? Any previous link will stop working.':'Privaten Link erstellen? Ein bisheriger Link wird ungültig.'))return;
 const result=await call('rotate',{sources:selectedSources('ics'),locale:en()?'en':'de'},uid);if(!current())return;
 if(!/^[a-f0-9]{64}$/.test(result?.token))throw Error('invalid_response');
 const db=client();const url=new URL('/functions/v1/dashboard-calendar',db.supabaseUrl);
 url.searchParams.set('token',result.token);
 $('ics-link').value=url.href;$('ics-link').hidden=false;$('ics-copy').hidden=false;
 msg('Link erstellt. Kopiere ihn in deine Kalender-App.','Link created. Copy it into your calendar app.');
});
$('ics-copy').onclick=()=>run(async(uid,current)=>{if(!current()||owner!==uid||!$('ics-link').value)return;await navigator.clipboard.writeText($('ics-link').value);if(current())msg('Link kopiert.','Link copied.');});
$('ics-revoke').onclick=()=>run(async(uid,current)=>{if(!confirm(en()?'Revoke your private calendar link?':'Privaten Kalenderlink widerrufen?'))return;await call('revoke',{},uid);if(current()){clearLink();msg('Link widerrufen.','Link revoked.');}});
$('push-enable').onclick=async()=>{
 if(!window.Notification||!window.PushManager){msg('Web-Push wird nicht unterstützt.','Web push is not supported.');return;}
 // Permission must be requested inside the explicit click gesture.
 let permission;try{permission=await Notification.requestPermission();}catch{msg('Benachrichtigungsfreigabe fehlgeschlagen.','Notification permission failed.');return;}
 if(permission!=='granted'){msg('Keine Benachrichtigungsfreigabe.','Notification permission not granted.');return;}
 await run(async(uid,current)=>{
  const reg=await registration(),key=await call('push-key',{},uid);
  let sub=await reg.pushManager.getSubscription(),created=false;
  if(!sub){sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decode(key.publicKey)});created=true;}
  try{await call('push-register',{subscription:sub.toJSON(),sources:selectedSources('push'),locale:en()?'en':'de'},uid);}
  catch(e){if(created)await sub.unsubscribe();throw e;}
  if(current())msg('Push für dieses Gerät aktiviert.','Push enabled for this device.');
 });
};
$('push-disable').onclick=()=>run(async(uid,current)=>{
 const reg=await registration(),sub=await reg.pushManager.getSubscription();
 if(sub){await call('push-revoke',{endpoint:sub.endpoint},uid);await sub.unsubscribe();}
 if(current())msg('Push für dieses Gerät deaktiviert.','Push disabled for this device.');
});
const db=client();db?.auth?.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(owner&&session?.user?.id!==owner))reset();});
window.addEventListener('pagehide',reset);
