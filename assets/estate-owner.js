(function(){
 'use strict';
 const C=EstateCrypto, STORE='digital_estate_vault';
 const API='https://yheogmeaosuigyaxkwth.supabase.co', PUB='sb_publishable_PK20oOPzG3AB-bd95Ji9Tg_C-MIUgyv';
 const db=window.toolyaAuth?window.toolyaAuth.get(API,PUB):supabase.createClient(API,PUB);
 const $=id=>document.getElementById(id);
 const language=()=>{const active=window.__toolyaEstateLocale;if(active==='en'||active==='de')return active;try{return (new URLSearchParams(location.search).get('lang')||localStorage.getItem('toolya-locale-v1'))==='en'?'en':'de'}catch{return 'de'}};
 const ui=(de,en)=>language()==='en'?en:de;
 const dateLocale=()=>ui('de-DE','en-GB');
 let lastStatus=null;
 let user=null,key=null,payload=null,config=null,record=null,stamp=null,version=0,mailReady=false,busy=false,ownRaw=null,editId=null,idle=null;
 function message(text,error=false){$('message').hidden=false;$('message').textContent=text;$('message').classList.toggle('error',error);}
 const errors={vault_mismatch:'Der Gerätetresor und die Online-Sicherung gehören zu unterschiedlichen Tresoren. Beide Stände bleiben unverändert. Bitte nutze ein anderes Browserprofil.',conflict:'Der Tresor wurde auf einem anderen Gerät geändert. Nutze zunächst das Gerät mit dem aktuellen Stand. Deine Änderungen hier bleiben verschlüsselt erhalten.',login_required:'Bitte melde dich erneut an.',backup_required:'Bitte sichere zuerst deinen Tresor online.',rate_limited:'Zu viele Versuche. Bitte warte eine Minute.',notification_unavailable:'Die Alarm-E-Mail ist noch nicht eingerichtet. Es wurde kein Alarm gestartet.',reauthenticate:'Bitte bestätige dein Konto-Passwort erneut.',signout_failed:'Abmeldung fehlgeschlagen. Bitte versuche es erneut.'};
 function errorText(e){return errors[e.message] || (e.message?.startsWith('Bitte ')||e.message?.startsWith('Deine ')||e.message?.startsWith('Dieser ')||e.message?.startsWith('Die ')||e.message?.startsWith('Vorhandene ')||e.message?.startsWith('Kein ') ? e.message : 'Das hat nicht geklappt. Prüfe deine Verbindung und deine Passwörter. Vorhandene Daten bleiben erhalten.');}
 async function run(fn){if(busy)return;busy=true;document.querySelectorAll('button').forEach(b=>{if(!b.closest('dialog'))b.disabled=true;});try{await fn();}catch(e){message(errorText(e),true);window.toolyaNotice?.('error',errorText(e),'concerned');}finally{busy=false;document.querySelectorAll('button').forEach(b=>b.disabled=false);}}
 function node(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;}
 function button(text,fn,cls='secondary'){const b=node('button',text,cls);b.setAttribute('data-estate-copy','');b.type='button';b.onclick=()=>run(fn);return b;}
 async function access(action,data={}){const {data:s}=await (globalThis.toolyaAuth?.forClient(db) || db.auth).getSession();const response=await fetch(API+'/functions/v1/estate-emergency',{method:'POST',headers:{'Content-Type':'application/json',apikey:PUB,...(s.session?.access_token?{Authorization:'Bearer '+s.session.access_token}:{})},body:JSON.stringify({action,...data}),cache:'no-store'});const result=await response.json();if(!response.ok||result.error)throw Error(result.error||'unavailable');return result;}
 function confirmAction(title,text,password=false){const dialog=$('confirm-dialog');$('confirm-title').textContent=title;$('confirm-text').textContent=text;$('confirm-password-label').hidden=!password;$('confirm-password').value='';dialog.returnValue='cancel';dialog.showModal();if(password)$('confirm-password').focus();return new Promise(resolve=>dialog.addEventListener('close',()=>{const value=dialog.returnValue==='ok'?(password?$('confirm-password').value:true):false;$('confirm-password').value='';resolve(value);},{once:true}));}
 // Ohne Konto: Unterlagen lassen sich probeweise anlegen. Sie bleiben im
 // Arbeitsspeicher dieses Tabs und werden weder abgelegt noch übertragen.
 let trial=false,draft=null;
 const draftFilled=()=>!!(payload?.entries.length||payload?.funeralWishes);
 function startTrial(){
  if(key||!window.toolyaTrial)return;
  trial=true;key=C.random();payload=draft||{entries:[],trusteeKeys:{}};draft=null;record={};
  config=normalizeConfig({vaultId:'',ownerName:'',ownerEmail:'',alarmPersons:[],trustees:[],lastCheckIn:null});
  window.toolyaTrial.start({account:saveTrial});
  $('login-panel').hidden=true;$('owner-app').hidden=false;render();tab('documents');window.toolyaTrial.hold('nachlass',draftFilled());
  message('Du probierst den Tresor ohne Konto aus. Deine Einträge sind noch nicht gespeichert.');
 }
 function saveTrial(){
  if(!trial)return;
  draft=payload;trial=false;key=null;payload=null;config=null;record=null;
  $('owner-app').hidden=true;$('login-panel').hidden=false;$('email').focus();
  message('Melde dich an oder erstelle einen neuen Tresor. Deine Einträge übernehmen wir. Lass diesen Tab bis dahin geöffnet.');
 }
 function takeDraft(target){
  if(!draft)return;
  for(const entry of draft.entries)if(!target.entries.some(x=>String(x.id)===String(entry.id)))target.entries.push(entry);
  if(!target.funeralWishes&&draft.funeralWishes)target.funeralWishes=draft.funeralWishes;
 }
 function tab(name){
  if(trial&&name!=='documents'){message('Dafür brauchst du ein kostenloses Konto. Deine Einträge übernehmen wir beim Anmelden.');return;}
  document.querySelectorAll('.tab').forEach(el=>el.hidden=el.id!==name);document.querySelectorAll('[data-tab]').forEach(el=>el.setAttribute('aria-current',String(el.dataset.tab===name)));}
 document.querySelectorAll('[data-tab]').forEach(el=>el.onclick=()=>{tab(el.dataset.tab);if(!trial&&el.dataset.tab==='alarm')run(refreshStatus);});
 function resetIdle(){clearTimeout(idle);if(key&&!trial)idle=setTimeout(()=>lock('Der Tresor wurde nach zehn Minuten ohne Eingabe geschlossen.'),600000);}
 ['pointerdown','keydown'].forEach(e=>document.addEventListener(e,resetIdle,{passive:true}));
 function lock(text='Dein Tresor ist geschlossen.'){key=null;payload=null;config=null;record=null;clearTimeout(idle);$('owner-app').hidden=true;$('login-panel').hidden=false;$('lock').hidden=true;$('entries').replaceChildren();$('people-list').replaceChildren();$('print-choices').replaceChildren();$('entry-form').reset();$('entry-form').hidden=true;$('person-form').reset();$('owner-name').value='';$('new-vault-password').value='';$('password').value='';$('vault-password').value='';$('confirm-password').value='';message(text);}
 $('lock').onclick=()=>lock();
 const trialButton=$('estate-trial');if(trialButton)trialButton.onclick=()=>run(async()=>startTrial());
 $('logout').onclick=()=>run(async()=>{lock();let error;try{({error}=await (globalThis.toolyaAuth?.forClient(db) || db.auth).signOut());}catch{error=true;}if(error)throw Error('signout_failed');user=null;$('logout').hidden=true;$('account-label').textContent='';});
 window.addEventListener('storage',e=>{if(e.key===STORE&&key&&e.newValue!==ownRaw)lock('Der Tresor wurde in einem anderen Fenster geändert. Bitte melde dich erneut an.');});
 (globalThis.toolyaAuth?.forClient(db) || db.auth).onAuthStateChange((event,session)=>{if(user&&(!session||session.user.id!==user.id))lock('Das Konto wurde gewechselt. Bitte öffne deinen Tresor erneut.');});
 function localWrite(value){if(!key||!user||value?.version!==2||value.ownerId!==user.id||!value.encryptedData?.ciphertext||!value.encryptedConfig?.ciphertext||!value.recoveryKey?.ciphertext)throw Error('login_required');const raw=JSON.stringify(value);EstateCloudGuard.assertLocalSnapshot(ownRaw,localStorage.getItem(STORE));localStorage.setItem(STORE,raw);ownRaw=raw;record=value;}
 async function authenticated(){return EstateCloudGuard.requireOwner(db,user?.id);}
 function validatePayload(p){if(!p||!Array.isArray(p.entries)||p.entries.length>10000)throw Error('invalid_vault');return p;}
 function normalizeConfig(c){const cfg={...c};delete cfg.masterKeyHex;delete cfg.encryptedData;delete cfg.recoveryKey;delete cfg.recovery_key;cfg.alarmPersons=Array.isArray(cfg.alarmPersons)?cfg.alarmPersons:[];cfg.checkInIntervalDays=[30,60,90].includes(Number(cfg.checkInIntervalDays))?Number(cfg.checkInIntervalDays):30;cfg.remindersEnabled=cfg.remindersEnabled===true;return cfg;}
 async function openOwner(account,password,vaultPassword){
  message('Dein Tresor wird geöffnet …');
  user=account;await authenticated();
  const {data:remote,error}=await db.from('vault_cloud_snapshots').select('vault_id,encrypted_data,encrypted_config,recovery_key,updated_at').eq('owner_user_id',user.id).maybeSingle();
  if(error)throw Error('Deine Online-Sicherung konnte gerade nicht geladen werden. Prüfe deine Verbindung und öffne deinen Tresor erneut.');
  ownRaw=localStorage.getItem(STORE);let local=ownRaw?JSON.parse(ownRaw):null;
  if(local?.version===2&&local.ownerId!==user.id)throw Error('Dieser Gerätetresor gehört zu einem anderen Konto. Bitte verwende das passende Konto oder ein anderes Browserprofil.');
  EstateCloudGuard.assertRestoreCompatible(local,remote);
  let workingKey,workingPayload,workingConfig,recovery,restore=false;
  if(local?.version===2){
   workingKey=await C.unwrap(local.recoveryKey,vaultPassword);workingPayload=validatePayload(await C.decrypt(local.encryptedData,workingKey));workingConfig=normalizeConfig(await C.decrypt(local.encryptedConfig,workingKey));recovery=local.recoveryKey;stamp=local.cloudStamp||null;
   // Prefer a newer authenticated cloud copy only after checking its decryptability.
   if(remote&&remote.vault_id===local.vaultId&&remote.updated_at!==stamp&&!local.pending){
    workingPayload=validatePayload(await C.decrypt(remote.encrypted_data,workingKey));workingConfig=normalizeConfig(await C.decrypt(remote.encrypted_config,workingKey));stamp=remote.updated_at;restore=true;
   }
  }else if(local){
   if(!/^[a-f0-9]{64}$/i.test(local.masterKeyHex||'')||!local.vaultId)throw Error('Vorhandene Gerätedaten sind unvollständig. Sie wurden nicht verändert.');
   if(local.ownerEmail&&local.ownerEmail.toLowerCase()!==user.email.toLowerCase()&&remote?.vault_id!==local.vaultId)throw Error('Dieser Gerätetresor nennt eine andere E-Mail-Adresse. Bitte melde dich mit dem dazugehörigen Konto an.');
   if(remote&&remote.vault_id!==local.vaultId)throw Error('Dieser Gerätetresor und deine Online-Sicherung sind unterschiedlich. Bitte öffne die Online-Sicherung in einem anderen Browserprofil. Beide Stände bleiben erhalten.');
   workingKey=local.masterKeyHex;workingPayload=validatePayload(await C.decrypt(local.encryptedData,workingKey));workingConfig=normalizeConfig(local);stamp=remote?.updated_at||null;
   if(remote&&(JSON.stringify(remote.encrypted_data)!==JSON.stringify(local.encryptedData)||remote.encrypted_config)){
    const cloud=validatePayload(await C.decrypt(remote.encrypted_data,workingKey));
    const cloudConfig=remote.encrypted_config?normalizeConfig(await C.decrypt(remote.encrypted_config,workingKey)):workingConfig;
    EstateCloudGuard.assertLegacyMergeSafe(workingPayload,workingConfig,cloud,cloudConfig);
    // Preserve conflicting entry revisions instead of silently choosing one.
    for(const e of cloud.entries){const existing=workingPayload.entries.find(x=>String(x.id)===String(e.id));if(!existing)workingPayload.entries.push(e);else if(JSON.stringify(existing)!==JSON.stringify(e))workingPayload.entries.push({...e,id:crypto.randomUUID(),title:(e.title||'Unterlage')+' (Online-Stand)'});}
    if(remote.encrypted_config){for(const p of cloudConfig.alarmPersons){if(!workingConfig.alarmPersons.some(x=>String(x.id)===String(p.id)))workingConfig.alarmPersons.push(p);}}
    for(const [id,k]of Object.entries(cloud.trusteeKeys||{})){if(!workingPayload.trusteeKeys?.[id]){workingPayload.trusteeKeys||={};workingPayload.trusteeKeys[id]=k;}}
   }
   if(!await confirmAction('Bestehenden Tresor schützen','Deine Unterlagen und Kontakte bleiben erhalten. Der bisher ungeschützt auf diesem Gerät gespeicherte Hauptschlüssel wird jetzt mit deinem Tresorpasswort geschützt. Bewahre dieses Passwort gut auf.'))return;
   recovery=await C.wrap(workingKey,vaultPassword);
  }else if(remote){
   // Recover only an authenticated, decryptable cloud vault; keep all existing browser data intact.
   const restored=await EstateCloudGuard.restoreCloudSnapshot({
    client:db,ownerId:user.id,password:vaultPassword,cryptoApi:C,validatePayload
   });
   if(!restored||restored.remote.vault_id!==remote.vault_id||
      restored.stamp!==remote.updated_at)throw Error('conflict');
   workingKey=restored.key;workingPayload=restored.payload;
   workingConfig=normalizeConfig(restored.config);
   recovery=restored.recovery;stamp=restored.stamp;restore=true;
  }else{
   workingKey=C.random();workingPayload={entries:[],trusteeKeys:{}};workingConfig={vaultId:'v_'+C.random().slice(0,32),ownerName:'',ownerEmail:user.email,alarmPersons:[],trustees:[],checkInIntervalDays:30,lastCheckIn:new Date().toISOString(),remindersEnabled:false};recovery=await C.wrap(workingKey,vaultPassword);stamp=null;
  }
  if(workingConfig.alarmPersons.length>10)throw Error('Deine bisherigen Kontakte bleiben erhalten. Bitte reduziere die Kontaktliste zuerst im bisherigen Stand auf zehn Personen.');
  takeDraft(workingPayload);
  key=workingKey;payload=workingPayload;config=workingConfig;payload.trusteeKeys||={};
  // Missing keys may be created, but an existing issued key must never be silently rotated.
  for(const p of config.alarmPersons){p.id=String(p.id||('p_'+C.random().slice(0,32)));const existing=payload.trusteeKeys[p.id];if(existing!==undefined&&!(typeof existing==='string'&&/^[a-f0-9]{64}$/i.test(existing)))throw Error('conflict');if(existing===undefined)payload.trusteeKeys[p.id]=C.random();}
  config.ownerEmail=user.email;config.vaultId=local?.vaultId||remote?.vault_id||config.vaultId;
  const encryptedData=await C.encrypt(payload,key),encryptedConfig=await C.encrypt(config,key);
  // Check the replacement before atomically replacing the legacy plaintext-key record.
  validatePayload(await C.decrypt(encryptedData,key));await C.unwrap(recovery,vaultPassword);await authenticated();
  localWrite({version:2,ownerId:user.id,vaultId:config.vaultId,recoveryKey:recovery,encryptedData,encryptedConfig,cloudStamp:stamp,pending:!restore||!!draft,releaseVersion:local?.releaseVersion||0});
  $('login-panel').hidden=true;$('owner-app').hidden=false;$('lock').hidden=false;$('logout').hidden=false;$('account-label').textContent=user.email;
  $('password').value='';$('vault-password').value='';render();resetIdle();
  await refreshStatus();await sync();draft=null;window.toolyaTrial?.stop();const reviewDays=[90,180,365].includes(Number(config.reviewDays))?Number(config.reviewDays):180;const reviewDue=!config.lastReviewed||Date.now()-new Date(config.lastReviewed).getTime()>=reviewDays*86400000;message(reviewDue?'Dein Tresor ist geöffnet und online gesichert. Bitte überprüfe deine Unterlagen und Vertrauenspersonen unter „Lebenszeichen“.':'Dein Tresor ist geöffnet und online gesichert.');
  if(location.hash==='#lebenszeichen')tab('alarm');
 }
 // Only the account password that was sent is cleared; the separate vault password and newer input stay.
 async function accountRequest(sent,request){try{return await request(globalThis.toolyaAuth?.forClient(db) || db.auth);}finally{if($('password').value===sent)$('password').value='';}}
 $('login-form').onsubmit=e=>{e.preventDefault();run(async()=>{const email=$('email').value.trim(),password=$('password').value,vp=$('vault-password').value||password;const {data,error}=await accountRequest(password,auth=>auth.signInWithPassword({email,password}));if(error||!data.user)throw Error('Bitte prüfe deine E-Mail-Adresse und dein Konto-Passwort.');await openOwner(data.user,password,vp);});};
 $('register').onclick=()=>run(async()=>{const email=$('email').value.trim(),password=$('password').value;if(!$('login-form').reportValidity())return;if(password.length<8)throw Error('Bitte verwende für ein neues Konto mindestens acht Zeichen.');const {data,error}=await accountRequest(password,auth=>auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}}));if(error)throw error;if(data.session&&data.user)await openOwner(data.user,password,$('vault-password').value||password);else message(draft?'Bitte bestätige die E-Mail von Toolya. Melde dich danach hier in diesem Tab an, dann übernehmen wir deine Einträge.':'Bitte bestätige die E-Mail von Toolya. Melde dich danach hier an.');});
 async function persist(){if(!key)throw Error('login_required');if(trial){window.toolyaTrial.hold('nachlass',draftFilled());render();return;}await authenticated();const encryptedData=await C.encrypt(payload,key),encryptedConfig=await C.encrypt(config,key);if(JSON.stringify(encryptedData).length>1000000)throw Error('Deine Unterlagen sind zu groß für diesen Tresor. Bitte kürze den letzten Eintrag.');localWrite({...record,encryptedData,encryptedConfig,pending:true});$('backup-state').textContent='Auf diesem Gerät verschlüsselt gespeichert. Die Online-Sicherung steht noch aus.';render();await sync();}
 async function sync(){
  await authenticated();if(!record||!key)throw Error('login_required');
  // Validate recipient IDs and key uniqueness before any cloud snapshot is written.
  await C.readReplica([],config.alarmPersons,payload.trusteeKeys);
  const snapshot=ownRaw;
  const confirmedStamp=await EstateCloudGuard.saveEncryptedSnapshot({
   client:db,ownerId:user.id,vaultId:config.vaultId,expectedStamp:stamp,
   encryptedData:record.encryptedData,encryptedConfig:record.encryptedConfig,recoveryKey:record.recoveryKey
  });
  EstateCloudGuard.assertLocalSnapshot(snapshot,localStorage.getItem(STORE));
  await authenticated();
  // Never mark the local recovery copy as synchronized until the remote ciphertext is readable.
  await EstateCloudGuard.verifyEncryptedBackup({
   client:db,ownerId:user.id,vaultId:config.vaultId,expectedStamp:confirmedStamp,
   key,cryptoApi:C,validatePayload,
   expectedEncryptedData:record.encryptedData,expectedEncryptedConfig:record.encryptedConfig,
   expectedRecoveryKey:record.recoveryKey
  });
  // A second tab may have changed the local encrypted snapshot during remote verification.
  EstateCloudGuard.assertLocalSnapshot(snapshot,localStorage.getItem(STORE));
  stamp=confirmedStamp;localWrite({...record,cloudStamp:stamp,pending:false});
  try{
   const replica=await C.readReplica([...payload.entries,...(payload.funeralWishes?[{id:'funeral-wishes',title:'Meine Bestattungswünsche',category:'Posthum',content:payload.funeralWishes}]:[])],config.alarmPersons,payload.trusteeKeys);
   replica.guardians=replica.guardians.map(g=>({...g,email:config.alarmPersons.find(p=>p.id===g.id).contact}));
   const out=await access('publish',{...replica,vaultId:config.vaultId,version,reminderDays:config.checkInIntervalDays,remindersEnabled:config.remindersEnabled===true});version=out.version;
   localWrite({...record,releaseVersion:version,releasePending:false});$('backup-state').textContent='Online gesichert. Der Lesezugang ist auf dem aktuellen Stand.';
  }catch(e){localWrite({...record,releasePending:true});throw Error(e.message==='conflict'?'conflict':'Deine Unterlagen sind online gesichert. Der Lesezugang und Schlüsseländerungen wurden noch nicht bestätigt. Wähle „Jetzt online sichern“ erneut.');}
 }
 async function refreshStatus(){const s=await access('status');version=s.version;mailReady=s.notifications;lastStatus=s;paintStatus(s);}
 function paintStatus(s){const text={normal:'Kein Notfallalarm. Es sind zwei persönliche Schlüssel erforderlich.',notifying:'Ein Notfall wurde gemeldet. Die Alarm-E-Mail wird noch zugestellt. Es gibt noch keine Ein-Personen-Freigabe.',countdown:'Ein Notfall wurde gemeldet. Ohne Entwarnung ist der Zugang mit einem Schlüssel ab '+new Date(s.deadline).toLocaleString(dateLocale())+' möglich.',released:'Die 24 Stunden sind abgelaufen. Eine Vertrauensperson kann deine Unterlagen mit ihrem Schlüssel lesen.'};$('alarm-state').textContent=text[s.status]||text.normal;$('checkin-state').textContent=s.lastCheckIn?'Letztes Lebenszeichen: '+new Date(s.lastCheckIn).toLocaleDateString(dateLocale()):'';$('mail-status').textContent=mailReady?'Die E-Mail-Benachrichtigung ist eingerichtet.':'Der E-Mail-Versand ist noch nicht eingerichtet. Der 24-Stunden-Notfallalarm und Erinnerungsmails bleiben deshalb gesperrt. Der Zugang mit zwei Schlüsseln funktioniert.';}
 function eventLog(label){payload.events||=[];payload.events.unshift({at:new Date().toISOString(),label});payload.events=payload.events.slice(0,100);}
 function renderExtras(){
  $('funeral-wishes').value=payload.funeralWishes||'';
  paintHistory();
  const days=[90,180,365].includes(config.reviewDays)?config.reviewDays:180;$('review-days').value=String(days);
  paintReview();
 }
 function paintHistory(){const history=$('estate-history');history.replaceChildren();
  for(const e of (payload.events||[]).slice(0,30))history.append(node('p',new Date(e.at).toLocaleString(dateLocale())+' – '+e.label));
  if(!payload.events?.length)history.append(node('p',ui('Noch keine Einträge.','No entries yet.')));
 }
 function paintReview(){const days=[90,180,365].includes(config.reviewDays)?config.reviewDays:180;
  const due=config.lastReviewed?new Date(new Date(config.lastReviewed).getTime()+days*86400000):null;
  $('review-state').textContent=due?'Nächste Überprüfung: '+due.toLocaleDateString(dateLocale())+(due<Date.now()?' (fällig)':''):'Noch keine Überprüfung bestätigt.';
 }
 document.addEventListener('toolya:estate-locale-change',()=>{if(!key||!payload||!config)return;paintHistory();paintReview();if(lastStatus)paintStatus(lastStatus);});
 function render(){renderExtras();
  const list=$('entries');list.replaceChildren();if(!payload.entries.length)list.append(node('p','Hier ist Platz für deine erste Unterlage.'));
  for(const entry of payload.entries){const article=node('article',undefined,'entry');article.append(node('h3',entry.title||'Unterlage'),node('span',entry.category||'Sonstiges','badge'));if(entry.partner)article.append(node('p',entry.partner));if(entry.attachment)article.append(button('Anhang herunterladen',async()=>{const data=Uint8Array.from(atob(entry.attachment.data),c=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));const a=document.createElement('a');a.href=url;a.download=entry.attachment.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}));const details=node('details');const summary=node('summary','Unterlage ansehen');summary.setAttribute('data-estate-copy','');details.append(summary,node('pre',entry.content||''));article.append(details);const actions=node('div',undefined,'row actions');actions.append(button('Bearbeiten',()=>editEntry(entry)),button('Löschen',async()=>{if(!await confirmAction('Unterlage löschen?',entry.title||'Diese Unterlage'))return;payload.entries=payload.entries.filter(x=>x!==entry);eventLog('Unterlage gelöscht: '+entry.title);await persist();message(trial?'Unterlage gelöscht.':'Unterlage gelöscht und online gesichert.');},'danger'));article.append(actions);list.append(article);}
  renderPeople();$('owner-name').value=config.ownerName||'';$('reminders').checked=config.remindersEnabled===true;$('reminder-days').value=String(config.checkInIntervalDays);
 }
 function editEntry(entry=null){editId=entry?.id??null;$('entry-id').value=entry?.id??'';$('entry-title').value=entry?.title||'';$('entry-content').value=entry?.content||'';$('entry-category').value=entry?.category||'Finanzen';if(!$('entry-category').value)$('entry-category').value='Sonstiges';$('entry-partner').value=entry?.partner||'';$('entry-file').value='';$('entry-file').dispatchEvent(new Event('toolya:file-selection-reset'));$('entry-remove-file').dataset.remove='false';$('entry-file-status').textContent=entry?.attachment?'Anhang: '+entry.attachment.name:'Kein Anhang';$('entry-heading').textContent=entry?'Eintrag bearbeiten':'Eintrag hinzufügen';$('entry-form').hidden=false;$('entry-title').focus();}
 $('entry-remove-file').onclick=()=>{$('entry-remove-file').dataset.remove='true';$('entry-file-status').textContent='Anhang wird beim Speichern entfernt.';};$('new-entry').onclick=()=>editEntry();$('cancel-entry').onclick=()=>{$('entry-form').hidden=true;editId=null;};
 $('entry-form').onsubmit=e=>{e.preventDefault();run(async()=>{const previous=structuredClone(payload);const item={...(payload.entries.find(x=>x.id===editId)||{}),id:editId??crypto.randomUUID(),title:$('entry-title').value.trim(),content:$('entry-content').value.trim(),category:$('entry-category').value,partner:$('entry-partner').value.trim(),};const file=$('entry-file').files[0];if(file){if(file.size>250000)throw Error('Bitte eine Datei bis 250 KB auswählen.');const bytes=new Uint8Array(await file.arrayBuffer());let binary='';for(const b of bytes)binary+=String.fromCharCode(b);item.attachment={name:file.name.slice(0,180),data:btoa(binary)};}else if($('entry-remove-file').dataset.remove==='true')delete item.attachment;if(!item.title||(!item.content&&!item.attachment))return;eventLog('Unterlage gespeichert: '+item.title);const index=payload.entries.findIndex(x=>x.id===editId);if(index>=0)payload.entries[index]=item;else payload.entries.unshift(item);try{await persist();$('entry-form').hidden=true;message(trial?'Übernommen, aber noch nicht dauerhaft gespeichert.':'Eintrag gespeichert.');if(!trial)window.toolyaNotice?.('success','Eintrag verschlüsselt gespeichert.','grateful');}catch(e){if(!record.pending)payload=previous;throw e;}});};
 const portal=new URL('./heirs.html',location.href).href;
 const keyMessage=p=>language()==='en'?'Hello '+p.name+',\n\nYou are my trusted person on Toolya. Thank you for being there for me.\n\nYour personal key: '+payload.trusteeKeys[p.id]+'\n\nYour vault page: '+portal+'\n\nKeep this key safe. On the vault page, you can open my documents together with a second trusted person. After an emergency alert and 24 hours without a check-in from me, one key is sufficient. You can only read the documents.\n\nAnyone holding two keys can bypass the two-person rule. Do not share your key.':'Hallo '+p.name+',\n\ndu bist meine Vertrauensperson bei Toolya. Danke, dass du für mich da bist.\n\nDein persönlicher Schlüssel: '+payload.trusteeKeys[p.id]+'\n\nDeine Tresorseite: '+portal+'\n\nBewahre diesen Schlüssel gut auf. Auf der Tresorseite öffnest du meine Unterlagen gemeinsam mit einer zweiten Vertrauensperson. Nach einem Notfallalarm und 24 Stunden ohne mein Lebenszeichen genügt ein Schlüssel. Du kannst die Unterlagen nur lesen.\n\nWer zwei Schlüssel besitzt, kann die Zwei-Personen-Regel umgehen. Teile deinen Schlüssel deshalb nicht weiter.';
 async function sendKey(p,via){if(record.releasePending||record.pending){await sync();}const text=keyMessage(p);const a=document.createElement('a');a.rel='noopener noreferrer';if(via==='email')a.href='mailto:'+encodeURIComponent(p.contact)+'?subject='+encodeURIComponent(ui('Dein persönlicher Toolya-Schlüssel','Your personal Toolya key'))+'&body='+encodeURIComponent(text);else {a.href='https://wa.me/'+(/^\s*(?:\+|00)/.test(p.phone||'')?p.phone.replace(/^\s*00/,'').replace(/[^0-9]/g,''):'')+'?text='+encodeURIComponent(text);a.target='_blank';}a.click();p.handoff='Vorbereitet – selbst versenden';await persist();message('Nachricht vorbereitet. Bitte sende sie in deiner E-Mail- oder WhatsApp-App selbst ab.');}
 function handoffLabel(p){const el=node('p',p.handoff||'Schlüssel noch nicht übergeben','notice');el.setAttribute('data-estate-copy','');return el;}
 function renderPeople(){const list=$('people-list');list.replaceChildren();$('print-choices').replaceChildren();if(!config.alarmPersons.length)list.append(node('p','Noch keine Vertrauenspersonen.'));
  for(const p of config.alarmPersons){const card=node('article',undefined,'person');card.append(node('h3',p.name),node('p',p.contact+(p.phone?' · '+p.phone:'')),handoffLabel(p));const actions=node('div',undefined,'row actions');actions.append(button('✉ Schlüssel per E-Mail',()=>sendKey(p,'email')),button('Schlüssel per WhatsApp',()=>sendKey(p,'whatsapp')),button('Schlüssel drucken',()=>printPeople([p])),button('Bearbeiten',()=>editPerson(p)),button('Übergabe bestätigen',async()=>{p.handoff='Übergeben';eventLog('Schlüsselübergabe vermerkt: '+p.name);await persist();message('Schlüsselübergabe bestätigt.');}),button('Schlüssel erneuern',async()=>{if(!await confirmAction('Schlüssel erneuern?','Der bisherige Schlüssel von '+p.name+' wird nach der Online-Bestätigung ungültig. Gib danach den neuen Schlüssel weiter.'))return;payload.trusteeKeys[p.id]=C.random();p.handoff='Neuer Schlüssel – noch nicht übergeben';await persist();message('Alter Schlüssel widerrufen. Bitte den neuen Schlüssel weitergeben.');}),button('Person entfernen',async()=>{if(!await confirmAction('Vertrauensperson entfernen?',p.name+' kann danach keine neuen Zugriffe mehr beginnen. Bereits gespeicherte Kopien bleiben erhalten.'))return;config.alarmPersons=config.alarmPersons.filter(x=>x.id!==p.id);delete payload.trusteeKeys[p.id];await persist();message('Person entfernt und Schlüssel online widerrufen.');},'danger'));card.append(actions);list.append(card);const label=node('label',undefined,'check-choice'),input=document.createElement('input');input.type='checkbox';input.value=p.id;input.checked=true;input.className='print-choice';label.setAttribute('data-user-content','');label.append(input,document.createTextNode(p.name));$('print-choices').append(label);}
 }
 function editPerson(p){$('person-id').value=p.id;$('person-name').value=p.name;$('person-email').value=p.contact;$('person-phone').value=p.phone||'';$('person-heading').textContent='Vertrauensperson bearbeiten';$('save-person').textContent='Änderungen speichern';$('cancel-person').hidden=false;$('person-name').focus();}
 function resetPerson(){$('person-form').reset();$('person-id').value='';$('person-heading').textContent='Vertrauensperson hinzufügen';$('save-person').textContent='Vertrauensperson hinzufügen';$('cancel-person').hidden=true;}
 $('cancel-person').onclick=resetPerson;
 $('person-form').onsubmit=e=>{e.preventDefault();run(async()=>{const id=$('person-id').value;const name=$('person-name').value.trim(),contact=$('person-email').value.trim().toLowerCase(),phone=$('person-phone').value.trim();if(!id&&config.alarmPersons.length>=10)throw Error('Bitte entferne zuerst eine Person. Du kannst höchstens zehn Vertrauenspersonen anlegen.');if(config.alarmPersons.some(p=>p.id!==id&&p.contact.toLowerCase()===contact))throw Error('Diese E-Mail-Adresse gehört bereits zu einer Vertrauensperson.');if(id){const p=config.alarmPersons.find(x=>x.id===id);if(!p)throw Error('conflict');Object.assign(p,{name,contact,phone});}else{const person={id:'p_'+C.random().slice(0,32),name,contact,phone,handoff:'Schlüssel noch nicht übergeben'};config.alarmPersons.push(person);payload.trusteeKeys[person.id]=C.random();}await persist();resetPerson();message('Vertrauensperson gespeichert. Ihr persönlicher Schlüssel ist bereit.');});};
 if(navigator.contacts?.select){$('pick-contact').hidden=false;$('pick-contact').onclick=async()=>{try{const props=await navigator.contacts.getProperties();const result=await navigator.contacts.select(['name','email','tel'].filter(x=>props.includes(x)),{multiple:false});const p=result[0];if(p){$('person-name').value=p.name?.[0]||'';$('person-email').value=p.email?.[0]||'';$('person-phone').value=p.tel?.[0]||'';}}catch{message('Du kannst die Kontaktdaten auch von Hand eingeben.');}};}
 async function printPeople(people){if(!people.length)throw Error('Bitte wähle mindestens eine Vertrauensperson aus.');if(record.pending||record.releasePending)throw Error('Bitte sichere die Schlüssel zuerst online.');const printLanguage=language(),printUrl=new URL('./print-key.html',location.href);printUrl.searchParams.set('lang',printLanguage);const copy=(de,en)=>printLanguage==='en'?en:de;const win=window.open(printUrl.href,'_blank');if(!win)throw Error('Bitte erlaube das Druckfenster und versuche es erneut.');
  const ready=new Promise((resolve,reject)=>{const timeout=setTimeout(()=>{window.removeEventListener('message',onReady);reject(Error('Bitte erlaube die Druckseite und versuche es erneut.'));},20000);function onReady(event){if(event.origin===location.origin&&event.source===win&&event.data?.type==='estate-print-ready'){clearTimeout(timeout);window.removeEventListener('message',onReady);resolve();}}window.addEventListener('message',onReady);});
  await ready;const doc=win.document;win.opener=null;doc.documentElement.lang=printLanguage;doc.title=copy('Toolya – persönliche Schlüssel','Toolya – personal keys');doc.getElementById('print-again').textContent=copy('Drucken / Als PDF speichern','Print / Save as PDF');

  for(const p of people){const page=doc.createElement('section');page.className='page';const add=(tag,text)=>{const e=doc.createElement(tag);e.textContent=text;page.append(e);return e;};add('h1',copy('Dein persönlicher Toolya-Schlüssel','Your personal Toolya key'));add('h2',copy('Nur für ','For ')+p.name);add('p',copy('Von ','From ')+(config.ownerName||copy('deiner Vertrauensperson','your trusted person')));add('code',payload.trusteeKeys[p.id].match(/.{1,4}/g).join(' '));const image=doc.createElement('img');image.alt=copy('QR-Code zur Tresorseite','QR code for the vault page');image.src=await EstateQR.toDataURL(portal,{width:320,margin:2,errorCorrectionLevel:'M'});page.append(image);add('p',portal).className='url';add('p',copy('1. Öffne die Tresorseite.\n2. Gib deinen Schlüssel ein.\n3. Öffne gemeinsam mit einer zweiten Person.','1. Open the vault page.\n2. Enter your key.\n3. Open it together with a second person.')).className='steps';add('p',copy('Nach Notfallalarm und 24 Stunden ohne Entwarnung genügt ein Schlüssel. Du kannst nur lesen.','After an emergency alert and 24 hours without a check-in, one key is sufficient. You have read-only access.'));add('p',copy('Gut aufbewahren. Gib deinen Schlüssel nicht weiter.','Keep this key safe. Do not share it.'));doc.getElementById('print-pages').append(page);}
  await Promise.all(Array.from(doc.images,img=>img.decode()));doc.body.dataset.printReady='true';win.focus();win.print();message('Schlüsselblätter vorbereitet. Du kannst im Druckfenster „Als PDF speichern“ wählen.');
 }
 $('print-selected').onclick=()=>run(async()=>{const ids=new Set(Array.from(document.querySelectorAll('.print-choice:checked'),i=>i.value));await printPeople(config.alarmPersons.filter(p=>ids.has(p.id)));});
 $('check-in').onclick=()=>run(async()=>{const password=await confirmAction('❤️ Ich lebe noch','Bitte bestätige dein Konto-Passwort. Damit beendest du einen laufenden Alarm und die Ein-Personen-Freigabe.',true);if(!password)return;const {data,error}=await (globalThis.toolyaAuth?.forClient(db) || db.auth).signInWithPassword({email:user.email,password});if(error||data.user?.id!==user.id)throw Error('Bitte prüfe dein Konto-Passwort.');await access('cancel');config.lastCheckIn=new Date().toISOString();eventLog('Lebenszeichen bestätigt');await persist();await refreshStatus();message('Dein Lebenszeichen ist angekommen. Für neue Zugriffe sind zwei Schlüssel erforderlich.');});
 $('save-reminders').onclick=()=>run(async()=>{if($('reminders').checked&&!mailReady)throw Error('Die E-Mail-Erinnerung braucht noch den eingerichteten E-Mail-Versand.');config.remindersEnabled=$('reminders').checked;config.checkInIntervalDays=Number($('reminder-days').value);await persist();message('Erinnerung gespeichert.');});
 $('save-funeral').onclick=()=>run(async()=>{payload.funeralWishes=$('funeral-wishes').value.trim();eventLog('Bestattungswünsche aktualisiert');await persist();message(trial?'Übernommen, aber noch nicht dauerhaft gespeichert.':'Bestattungswünsche verschlüsselt gespeichert.');});
 const estateCalendarKey=()=> 'toolya-estate-calendar-v1:'+user.id;
 async function publishReviewDate(){
  if(!key||!user||!config)throw Error('login_required');
  const owner=user.id,openedKey=key;
  await authenticated();
  if(!key||key!==openedKey||user?.id!==owner)throw Error('login_required');
  const days=[90,180,365].includes(config.reviewDays)?config.reviewDays:180;
  const due=new Date(Date.parse(config.lastReviewed||'')+days*86400000);
  if(!Number.isFinite(due.getTime()))throw Error(ui('Bitte bestätige zuerst eine Überprüfung.','Confirm a review first.'));
  localStorage.setItem(estateCalendarKey(),JSON.stringify({version:1,enabled:true,reviewDate:[due.getFullYear(),String(due.getMonth()+1).padStart(2,'0'),String(due.getDate()).padStart(2,'0')].join('-')}));
  message(ui('Überprüfungstermin auf diesem Gerät freigegeben.','Review date shared on this device.'));
 }
 $('estate-calendar-share').onclick=()=>run(async()=>{
  if(!key||!user)throw Error('login_required');
  if(!await confirmAction(ui('Termin freigeben?','Share review date?'),ui('Nur das Datum wird außerhalb des verschlüsselten Tresors in diesem Browser gespeichert und im angemeldeten Dashboard angezeigt.','Only the date is stored outside the encrypted vault in this browser and shown in your signed-in dashboard.')))return;
  await publishReviewDate();
 });
 $('estate-calendar-revoke').onclick=()=>run(async()=>{
  if(!key||!user)throw Error('login_required');
  const owner=user.id;await authenticated();
  if(!key||user?.id!==owner)throw Error('login_required');
  localStorage.removeItem(estateCalendarKey());
  message(ui('Kalenderfreigabe auf diesem Gerät widerrufen.','Calendar sharing revoked on this device.'));
 });
 $('save-review').onclick=()=>run(async()=>{config.reviewDays=Number($('review-days').value);eventLog('Überprüfungsintervall geändert');await persist();message('Intervall gespeichert.');});
 $('review-done').onclick=()=>run(async()=>{config.lastReviewed=new Date().toISOString();eventLog('Angaben überprüft');await persist();message('Überprüfung vermerkt.');});
 $('save-owner').onclick=()=>run(async()=>{config.ownerName=$('owner-name').value.trim();await persist();message('Dein Name ist gespeichert.');});
 $('backup').onclick=()=>run(async()=>{await refreshStatus();await sync();message('Online-Sicherung und Lesezugang sind auf dem aktuellen Stand.');});
 $('verify-backup').onclick=()=>run(async()=>{await authenticated();const {data,error}=await db.from('vault_cloud_snapshots').select('vault_id,encrypted_data,encrypted_config,recovery_key').eq('owner_user_id',user.id).single();if(error||data.vault_id!==config.vaultId)throw Error('unavailable');const decoded=validatePayload(await C.decrypt(data.encrypted_data,key));await C.decrypt(data.encrypted_config,key);message('Sicherung erfolgreich entschlüsselt: '+decoded.entries.length+' Unterlagen. Deine jetzigen Daten wurden nicht verändert.');});
 $('change-vault-password').onclick=()=>run(async()=>{const password=$('new-vault-password').value;if(password.length<12)throw Error('Bitte verwende mindestens zwölf Zeichen.');const recovery=await C.wrap(key,password);if(await C.unwrap(recovery,password)!==key)throw Error('unavailable');localWrite({...record,recoveryKey:recovery,pending:true});await sync();$('new-vault-password').value='';message('Das neue Tresorpasswort ist gespeichert. Nutze es künftig zum Öffnen und auf neuen Geräten.');});
 $('import-old').onclick=()=>run(async()=>{const file=$('import-backup').files[0];if(!file||file.size>1500000)throw Error('Bitte wähle eine passende verschlüsselte Sicherung aus.');const raw=JSON.parse(await file.text());const cfg=raw.vaultConfig||raw.config||raw;const enc=cfg.encryptedData||raw.encryptedData;if(!enc)throw Error('Die Sicherungsdatei enthält keine unterstützten Tresordaten.');let oldKey=cfg.masterKeyHex||key;if(raw.recoveryKey)oldKey=await C.unwrap(raw.recoveryKey,await confirmAction('Sicherung öffnen','Gib das Passwort der Sicherung ein.',true));const restored=validatePayload(await C.decrypt(enc,oldKey));if(!await confirmAction('Sicherung zusammenführen?',restored.entries.length+' Unterlagen werden zusätzlich übernommen. Deine jetzigen Unterlagen bleiben erhalten.'))return;for(const e of restored.entries){if(!payload.entries.some(x=>JSON.stringify(x)===JSON.stringify(e)))payload.entries.push({...e,id:crypto.randomUUID()});}const restoredConfig=cfg.encryptedConfig?await C.decrypt(cfg.encryptedConfig,oldKey):cfg;for(const p of restoredConfig.alarmPersons||[]){if(!config.alarmPersons.some(x=>x.contact===p.contact)){if(config.alarmPersons.length>=10)throw Error('Bitte reduziere zuerst deine Vertrauenspersonen auf weniger als zehn.');const id='p_'+C.random().slice(0,32);config.alarmPersons.push({...p,id});payload.trusteeKeys[id]=C.random();}}await persist();message('Vorhandene Sicherung übernommen und online gesichert.');});
 (globalThis.toolyaAuth?.forClient(db) || db.auth).getUser().then(({data})=>{if(data.user){$('email').value=data.user.email;$('account-label').textContent=data.user.email;$('logout').hidden=false;}});
})();
