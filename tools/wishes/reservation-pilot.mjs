// Isolated UI candidate: no live route, credentials, network, URL or storage access.
// The host must inject a verified, account-bound adapter and invalidate it on every
// auth transition. Only the server may authorize membership, invitations and claims.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const controls = /[\u0000-\u001f\u007f-\u009f]/u;
const record = (v, keys) => v && typeof v === 'object' && !Array.isArray(v)
  && Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v,k));
export function giftCode(value) {
  return typeof value === 'string' && uuid.test(value.trim()) ? value.trim().toLowerCase() : null;
}
function label(value) {
  return typeof value === 'string' && value.trim() === value && !controls.test(value)
    && [...value].length >= 1 && [...value].length <= 120;
}
export function giftLabels(value) {
  if (typeof value !== 'string' || value.length > 8000) return null;
  const rows = value.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  if (!rows.length || rows.length > 30 || rows.some(x => !label(x))
    || new Set(rows.map(x => x.replace(/\s+/gu,' ').toLowerCase())).size !== rows.length) return null;
  return rows;
}
export function giftStatus(value) {
  if (!record(value,['open','items']) || typeof value.open !== 'boolean'
    || !Array.isArray(value.items) || value.items.length < 1 || value.items.length > 30) return null;
  const items = [];
  for (const row of value.items) {
    if (!record(row,['id','label','state']) || !giftCode(row.id) || !label(row.label)
      || !['free','yours','taken'].includes(row.state)) return null;
    items.push({id:giftCode(row.id),label:row.label,state:row.state});
  }
  if (new Set(items.map(x => x.id)).size !== items.length) return null;
  return {open:value.open,items};
}
export function giftRooms(value) {
  if (!Array.isArray(value) || value.length>50) return null;
  const rooms=[];
  for(const row of value) {
    if(!record(row,['id','label','open','organizer']) || !giftCode(row.id) || !label(row.label)
      || typeof row.open!=='boolean' || typeof row.organizer!=='boolean') return null;
    rooms.push({id:giftCode(row.id),label:row.label,open:row.open,organizer:row.organizer});
  }
  return new Set(rooms.map(x=>x.id)).size===rooms.length?rooms:null;
}
export function giftLists(entries) {
  if (!Array.isArray(entries) || entries.length>100) return null;
  const result=[];
  for(const row of entries){
    if(!record(row,['id','label'])||!giftCode(row.id)||!label(row.label)
       ||result.some(x=>x.id===giftCode(row.id)))return null;
    result.push({id:giftCode(row.id),label:row.label});
  }
  return result;
}
export function giftPrivacyRooms(entries) {
  if(!Array.isArray(entries)||entries.length>50)return null;
  const result=[];
  for(const row of entries){
    if(!record(row,['id','organizer'])||!giftCode(row.id)||typeof row.organizer!=='boolean'
       ||result.some(x=>x.id===giftCode(row.id)))return null;
    result.push({id:giftCode(row.id),organizer:row.organizer});
  }
  return result;
}

// rpc(name, parameters) must return {data, error}; it is scoped to the supplied
// verified account, never the currently selected account at request completion.
// No retry of an ambiguous write. Refresh via an explicit open/refresh action.
export function createGiftGroupPilot(onChange = () => {}) {
  let session = null, generation = 0, busy = false, room = null, status = null, invitation = null, message = '', groups = null, organizer = null, privacy = null;
  const snapshot = () => ({
    signedIn:!!session,busy,canCreate:!!session?.canCreate,canSearch:!!session?.canSearch,lists:session?.lists.map(x=>({...x})) || [],
    room,organizer,privacy:privacy&&privacy.map(x=>({...x})),groups:groups&&groups.map(x=>({...x})),status:status && {open:status.open,items:status.items.map(x=>({...x}))},invitation,message
  });
  const publish = () => onChange(snapshot());
  function setSession(next,reason) {
    generation++; busy=false; room=null; status=null; invitation=null; message=''; groups=null; organizer=null; privacy=null;
    session = next?.verified === true && giftCode(next.accountId) && typeof next.rpc === 'function'
      ? {rpc:next.rpc,canCreate:next.canCreate===true,canSearch:next.canCreate===true||next.canSearch===true,lists:giftLists(next.lists)||[]} : null;
    if(session&&reason==='rateLimited')message=reason;
    if(!session&&['sessionEnded','sessionUnconfirmed'].includes(reason))message=reason;
    publish();
  }
  function invalid(key) {
    if (!session || busy) return;
    invitation=null; message=key; publish();
  }
  async function run(work) {
    if (!session || busy) return;
    const token = generation, adapter=session.rpc;
    const current = () => token===generation;
    busy=true; invitation=null; groups=null; privacy=null; message=''; publish();
    const rpc = async (name,args) => {
      if (!current()) throw new Error('stale');
      const reply=await adapter(name,args);
      if (!current()) throw new Error('stale');
      if (!reply || !Object.hasOwn(reply,'data') || reply.error) throw new Error(reply?.reason==='rateLimited'?'rateLimited':'unconfirmed');
      return reply.data;
    };
    try { await work(rpc,current); }
    catch (error) {
      if (current()) {
        // A confirmed refusal is not an optimistic mutation or entitlement loss.
        if(error.message==='rateLimited') message='rateLimited';
        else {status=null;invitation=null;groups=null;privacy=null;message='unconfirmed';}
      }
    } finally {
      if (current()) {busy=false;publish();}
    }
  }
  async function readRoom(rpc,current,id,success='') {
    const data=await rpc('status',{p_room:id});
    if (!current()) return false;
    const decoded=giftStatus(data);
    if (!decoded) {
      if (data===null) {room=null;organizer=null;}
      status=null;message=data===null?'unavailable':'unconfirmed';return false;
    }
    room=id;status=decoded;message=success;return true;
  }
  function create(list,value) {
    const id=giftCode(list), labels=giftLabels(value);
    if (!session || !session.canCreate || busy) return;
    if (!id || !session.lists.some(x=>x.id===id) || !labels) return invalid('invalidLabels');
    return run(async(rpc,current)=>{
      room=null;status=null;organizer=null;
      const result=await rpc('create_room',{p_list:id,p_labels:labels});
      if (!current()) return;
      const group=giftCode(result);
      if (!group) {message=result===null?'unavailable':'unconfirmed';return;}
      room=group; organizer=true; await readRoom(rpc,current,group,'created');
    });
  }
  function join(value) {
    const token=giftCode(value);
    if (!token) return invalid('invalidCode');
    return run(async(rpc,current)=>{
      room=null;status=null;organizer=null;
      const result=await rpc('join_room',{p_token:token});
      if (!current()) return;
      const group=giftCode(result);
      if (!group) {message=result===null?'unavailable':'unconfirmed';return;}
      room=group; organizer=false; await readRoom(rpc,current,group,'joined');
    });
  }
  function open(value) {
    const id=giftCode(value);
    if (!id) return invalid('invalidCode');
    const recovered=groups?.find(x=>x.id===id);
    return run(async(rpc,current)=>{
      if (room!==id) {room=null;organizer=null;}
      status=null;
      if(await readRoom(rpc,current,id,'updated') && current() && recovered) organizer=recovered.organizer;
    });
  }
  function invite() {
    if (!session?.canCreate || !room || !status?.open || organizer===false || busy) return;
    const id=room;
    return run(async(rpc,current)=>{
      const result=await rpc('invite',{p_room:id});
      if (!current()) return;
      const code=giftCode(result);
      if (!code) {
        await readRoom(rpc,current,id,result===null?'unavailable':'unconfirmed');return;
      }
      if (await readRoom(rpc,current,id,'invited') && current()) {
        if (status?.open) invitation=code; else message='unavailable';
      }
    });
  }
  function recover() {
    return run(async(rpc,current)=>{
      const result=await rpc('my_rooms',{});
      if(!current()) return;
      const decoded=giftRooms(result);
      if(!decoded){groups=null;room=null;status=null;organizer=null;message=result===null?'unavailable':'unconfirmed';return;}
      groups=decoded;const existing=groups.find(x=>x.id===room);
      if(existing){organizer=existing.organizer; // Re-read before exposing stale gift details.
        if(!await readRoom(rpc,current,room,'groupsFound') && current()) groups=groups.filter(x=>x.id!==existing.id);
      }else{room=null;status=null;organizer=null;message='groupsFound';}
    });
  }
  function revoke() {
    if(organizer!==true || !room || !status || busy) return;
    const id=room;
    return run(async(rpc,current)=>{
      const count=await rpc('revoke_invites',{p_room:id});
      if(!current()) return;
      const key=count===null?'unavailable':Number.isInteger(count)&&count>=0&&count<=10?'revoked':'unconfirmed';
      await readRoom(rpc,current,id,key);
    });
  }
  function searchLists(value) {
    if(!session?.canSearch||busy||typeof value!=='string')return;
    const query=value.trim();
    if([...query].length>120||controls.test(query))return invalid('invalidLabels');
    return run(async(rpc,current)=>{
      const data=await rpc('eligible_lists',{p_query:query});
      if(!current())return;
      if(data===null){session.lists=[];session.canCreate=false;session.canSearch=false;message='unavailable';return;}
      const lists=giftLists(data);
      if(!lists){session.lists=[];message='unconfirmed';return;}
      session.canCreate=true;session.lists=lists;message=lists.length?'listsFound':'noLists';
    });
  }
  function privacyGroups(){
    return run(async(rpc,current)=>{
      // Do not display a previously accessible source while requesting privacy data.
      room=null;status=null;organizer=null;
      const data=await rpc('my_privacy_rooms',{});
      if(!current())return;
      privacy=giftPrivacyRooms(data);
      message=privacy?'privacyFound':data===null?'unavailable':'unconfirmed';
    });
  }
  function erase(id,confirmed){
    const row=privacy?.find(x=>x.id===giftCode(id));
    if(!row||confirmed!==true||busy)return;
    return run(async(rpc,current)=>{
      room=null;status=null;organizer=null;
      const result=await rpc(row.organizer?'delete_room':'leave_room',{p_room:row.id});
      if(!current())return;
      message=result===true?(row.organizer?'deleted':'left'):result===null?'unavailable':'unconfirmed';
      // Do not retry an uncertain deletion. A new explicit privacy check verifies state.
    });
  }
  function change(action,value) {
    const id=giftCode(value), item=status?.items.find(x=>x.id===id), group=room;
    if (!group || !item || busy || (action==='reserve' && (!status.open || item.state!=='free'))
      || (action==='release' && item.state!=='yours')) return;
    const outcomes=action==='reserve'
      ? {'reserved':'reserved','already-yours':'reserved','taken':'taken','unavailable':'unavailable'}
      : {'released':'released','unavailable':'unavailable'};
    return run(async(rpc,current)=>{
      const result=await rpc(action,{p_room:group,p_item:id});
      if (!current()) return;
      const resultKey=typeof result==='string' && Object.hasOwn(outcomes,result)?outcomes[result]:'unconfirmed';
      await readRoom(rpc,current,group,resultKey);
      // A newer authoritative snapshot takes precedence over an earlier mutation reply.
      if (current() && (message==='reserved' || message==='released')) {
        const actual=status?.items.find(x=>x.id===id);
        if (!actual || (message==='reserved' ? actual.state!=='yours' : actual.state==='yours')) message='updated';
      }
    });
  }
  return {setSession,snapshot,create,join,open,invite,recover,revoke,searchLists,privacyGroups,erase,refresh:()=>room&&open(room),
    reserve:id=>change('reserve',id),release:id=>change('release',id)};
}

const DE={
 title:'Geschenkgruppe',intro:'Plant Geschenke gemeinsam, ohne die Überraschung zu verraten. Die Reservierung gilt nur in dieser Toolya-Gruppe, nicht bei Amazon.',
 signIn:'Nur mit einem bestätigten Konto verfügbar.',create:'Gruppe erstellen',list:'Öffentliche Wunschliste auswählen',
 choose:'Bitte auswählen',search:'Wunschlisten suchen',query:'Name der öffentlichen Wunschliste',listsFound:'Zulässige Wunschlisten aktualisiert.',noLists:'Keine passende zulässige Wunschliste gefunden.',
 privacy:'Datenschutz und Gruppen entfernen',privacyFound:'Datenschutzübersicht aktualisiert.',privacyEmpty:'Keine Gruppen zum Entfernen vorhanden.',privacyHelp:'Hier kannst du auch abgelaufene oder nicht mehr öffentliche Gruppen entfernen. Die Amazon-Wunschliste bleibt unverändert.',
 privacyGroup:'Gruppe',owner:'Du verwaltest diese Gruppe',guest:'Du nimmst an dieser Gruppe teil',deleteGroup:'Gruppe endgültig löschen',leaveGroup:'Gruppe verlassen',deleteConfirm:'Alle Geschenke, Reservierungen und Einladungen dieser Toolya-Gruppe werden entfernt.',leaveConfirm:'Deine Teilnahme und deine Reservierungen werden entfernt.',confirm:'Ich bestätige das Entfernen.',deleted:'Gruppe gelöscht.',left:'Gruppe verlassen.',
 labels:'Geschenke (je ein Name pro Zeile)',limits:'1–30 unterschiedliche Geschenke, höchstens 120 Zeichen pro Name. Keine privaten Daten eingeben.',
 join:'Einladung einlösen',inviteInput:'Einmaliger Einladungscode',open:'Meine Gruppe öffnen',roomInput:'Gruppencode',
 roomTitle:'Geschenke in dieser Gruppe',roomCode:'Dein Gruppencode',save:'Bewahre den Gruppencode privat auf, um die Gruppe erneut zu öffnen. Nur Mitglieder erhalten Zugriff.',
 recover:'Meine Geschenkgruppen finden',groupsFound:'Gruppenübersicht aktualisiert.',noGroups:'Keine zugänglichen Geschenkgruppen gefunden.',groupPrefix:'Gruppe mit',closed:'Abgelaufen',revoke:'Alle ungenutzten Einladungen widerrufen',revokeHelp:'Bereits beigetretene Personen behalten ihren Zugang. Alle noch nicht eingelösten Codes werden ungültig.',revoked:'Widerruf bestätigt.',
 refresh:'Aktualisieren',invite:'Einladung erstellen',inviteCode:'Dein einmaliger Einladungscode',
 share:'Nur mit einer vertrauten Person privat teilen. Einmal gültig, 24 Stunden. Nicht an den Beschenkten weitergeben.',
 expired:'Diese Gruppe ist abgelaufen. Eigene Reservierungen können noch aufgehoben werden.',
 free:'Frei',yours:'Von dir reserviert',taken:'Bereits reserviert',reserve:'Reservieren',release:'Reservierung aufheben',
 sessionEnded:'Deine Anmeldung ist nicht mehr gültig. Bitte melde dich erneut an.',sessionUnconfirmed:'Deine Anmeldung konnte nicht geprüft werden. Prüfe deine Verbindung und melde dich erneut an.',rateLimited:'Zu viele Versuche. Bitte warte etwas und versuche es später erneut. Du kannst weiterhin eigene Gruppen öffnen und entfernen.',
 busy:'Wird geprüft …',invalidLabels:'Wähle eine Liste und gib 1–30 unterschiedliche gültige Namen ein.',
 invalidCode:'Bitte gib einen vollständigen gültigen Code ein.',unavailable:'Nicht verfügbar. Prüfe deine Berechtigung, den Code oder die Gültigkeit.',
 unconfirmed:'Nicht bestätigt. Prüfe die Gruppe erneut, bevor du den Vorgang wiederholst.',
 created:'Gruppe bestätigt.',joined:'Teilnahme bestätigt.',updated:'Gruppenstand aktualisiert.',invited:'Einladung bestätigt.',
 reserved:'Reservierung bestätigt.',released:'Reservierung aufgehoben.',takenNotice:'Jemand war schneller. Bitte wähle ein freies Geschenk.'
};
const EN={
 title:'Gift group',intro:'Plan gifts together without spoiling the surprise. Reservations apply only within this Toolya group, not on Amazon.',
 signIn:'Available only with a verified account.',create:'Create group',list:'Choose a public wish list',
 choose:'Please choose',search:'Search wish lists',query:'Public wish list name',listsFound:'Eligible wish lists updated.',noLists:'No matching eligible wish list found.',
 privacy:'Privacy and group removal',privacyFound:'Privacy list updated.',privacyEmpty:'No groups to remove.',privacyHelp:'You can also remove expired groups or groups whose source is no longer public. The Amazon wish list stays unchanged.',
 privacyGroup:'Group',owner:'You manage this group',guest:'You participate in this group',deleteGroup:'Permanently delete group',leaveGroup:'Leave group',deleteConfirm:'All gifts, reservations and invitations in this Toolya group will be removed.',leaveConfirm:'Your membership and reservations will be removed.',confirm:'I confirm removal.',deleted:'Group deleted.',left:'Group left.',
 labels:'Gifts (one name per line)',limits:'1–30 different gifts, up to 120 characters per name. Do not enter private information.',
 join:'Accept invitation',inviteInput:'One-time invitation code',open:'Open my group',roomInput:'Group code',
 roomTitle:'Gifts in this group',roomCode:'Your group code',save:'Keep the group code private so you can reopen the group. Only members can access it.',
 recover:'Find my gift groups',groupsFound:'Group list updated.',noGroups:'No accessible gift groups found.',groupPrefix:'Group with',closed:'Expired',revoke:'Revoke all unused invitations',revokeHelp:'People who have already joined keep their access. All unused codes become invalid.',revoked:'Revocation confirmed.',
 refresh:'Refresh',invite:'Create invitation',inviteCode:'Your one-time invitation code',
 share:'Share privately with one trusted person. Single use, valid for 24 hours. Do not share with the recipient.',
 expired:'This group has expired. You can still cancel your own reservations.',
 free:'Available',yours:'Reserved by you',taken:'Already reserved',reserve:'Reserve',release:'Cancel reservation',
 sessionEnded:'Your sign-in is no longer valid. Please sign in again.',sessionUnconfirmed:'Your sign-in could not be verified. Check your connection and sign in again.',rateLimited:'Too many attempts. Please wait and try again later. You can still open and remove your own groups.',
 busy:'Checking …',invalidLabels:'Choose a list and enter 1–30 different valid gift names.',
 invalidCode:'Enter a complete valid code.',unavailable:'Not available. Check your access, the code or its validity.',
 unconfirmed:'Not confirmed. Check the group again before repeating the action.',
 created:'Group confirmed.',joined:'Membership confirmed.',updated:'Group updated.',invited:'Invitation confirmed.',
 reserved:'Reservation confirmed.',released:'Reservation cancelled.',takenNotice:'Someone was quicker. Please choose an available gift.'
};

// Deliberately not imported by the public wish list pages. The embedding host
// supplies the session and calls setSession(null) synchronously on sign-out.
export function mountGiftGroupPilot(root,{locale='de'}={}) {
  const doc=root.ownerDocument, t=locale==='en'?EN:DE;
  const el=(tag,copy,cls)=>{const n=doc.createElement(tag);if(copy)n.textContent=copy;if(cls)n.className=cls;return n;};
  const button=(copy,fn)=>{const n=el('button',copy);n.type='button';n.addEventListener('click',fn);return n;};
  const field=(copy,tag='input')=>{
    const l=el('label',copy),n=el(tag);
    // Explicit accessible name: a wrapped select must not include option text in its label.
    n.setAttribute('aria-label',copy);l.append(n);return [l,n];
  };
  const codeField=copy=>{
    const [l,n]=field(copy);n.type='text';n.maxLength=36;n.autocomplete='off';n.spellcheck=false;n.autocapitalize='none';return [l,n];
  };
  const form=(children,copy,submit)=>{
    const f=el('form'),b=el('button',copy);b.type='submit';f.append(...children,b);
    f.addEventListener('submit',e=>{e.preventDefault();submit();});return f;
  };
  root.classList.add('ty-gift-pilot');root.lang=locale==='en'?'en':'de';root.replaceChildren();
  const heading=el('h2',t.title);heading.tabIndex=-1;
  const signIn=el('p',t.signIn), actions=el('div',null,'ty-gift-actions');
  const [queryLabel,query]=field(t.query);query.maxLength=120;query.autocomplete='off';
  const searchForm=form([queryLabel],t.search,()=>pilot.searchLists(query.value));
  const [listLabel,list]=field(t.list,'select');
  const [labelLabel,labels]=field(t.labels,'textarea');labels.rows=4;labels.maxLength=8000;labels.autocomplete='off';
  const createForm=form([listLabel,labelLabel,el('small',t.limits)],t.create,()=>pilot.create(list.value,labels.value));
  const [joinLabel,joinInput]=codeField(t.inviteInput);
  const joinForm=form([joinLabel],t.join,()=>{const value=joinInput.value;joinInput.value='';pilot.join(value);});
  const [openLabel,openInput]=codeField(t.roomInput);
  const openForm=form([openLabel],t.open,()=>{const value=openInput.value;openInput.value='';pilot.open(value);});
  const recoveryBox=el('div'),recoveryList=el('ul'),recoveryEmpty=el('p',t.noGroups);
  recoveryBox.append(button(t.recover,()=>pilot.recover()),recoveryList,recoveryEmpty);
  const privacyBox=el('section'),privacyList=el('ul'),privacyEmpty=el('p',t.privacyEmpty);
  privacyBox.append(button(t.privacy,()=>pilot.privacyGroups()),el('p',t.privacyHelp),privacyList,privacyEmpty);
  actions.append(searchForm,createForm,joinForm,openForm,recoveryBox,privacyBox);
  const result=el('section',null,'ty-gift-room');
  result.append(el('h3',t.roomTitle));
  const [roomLabel,roomCode]=codeField(t.roomCode);roomCode.readOnly=true;
  const roomAccess=el('div',null,'ty-gift-access');
  const refresh=button(t.refresh,()=>pilot.refresh()), inviteButton=button(t.invite,()=>pilot.invite());
  const revokeBox=el('div');revokeBox.append(el('p',t.revokeHelp),button(t.revoke,()=>pilot.revoke()));
  const inviteResult=el('div'),[inviteLabel,inviteCode]=codeField(t.inviteCode);inviteCode.readOnly=true;
  inviteResult.append(inviteLabel,el('p',t.share));
  const expired=el('p',t.expired),items=el('ul'),notice=el('p',null,'ty-gift-notice');notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');notice.tabIndex=-1;
  roomAccess.append(roomLabel,el('small',t.save),refresh);
  result.append(inviteButton,inviteResult,revokeBox,expired,items);
  root.append(heading,el('p',t.intro),signIn,actions,notice,roomAccess,result);
  let previousLists='', wasBusy=false, restoreFocus=false;
  const pilot=createGiftGroupPilot(state=>{
    if (state.busy && !wasBusy) restoreFocus=root.contains(doc.activeElement);
    const listKey=JSON.stringify(state.lists);
    if (listKey!==previousLists) {
      previousLists=listKey; const first=el('option',t.choose);first.value='';list.replaceChildren(first);
      for(const row of state.lists){const option=el('option',row.label);option.value=row.id;list.append(option);}
    }
    signIn.hidden=state.signedIn;actions.hidden=!state.signedIn;createForm.hidden=!state.canCreate||!state.lists.length;searchForm.hidden=!state.canSearch;
    result.hidden=!state.status;roomAccess.hidden=!state.room;roomCode.value=state.room||'';inviteResult.hidden=!state.invitation;inviteCode.value=state.invitation||'';
    expired.hidden=state.status?.open!==false;inviteButton.hidden=!state.canCreate||!state.status?.open||state.organizer===false;
    revokeBox.hidden=state.organizer!==true||!state.status;
    recoveryList.replaceChildren();recoveryEmpty.hidden=state.groups===null||state.groups.length!==0;
    for(const group of state.groups||[]){
      const li=el('li'),b=button(t.groupPrefix+': '+group.label,()=>pilot.open(group.id));
      li.append(b);if(!group.open)li.append(el('small',t.closed));recoveryList.append(li);
    }
    privacyList.replaceChildren();privacyEmpty.hidden=state.privacy===null||state.privacy.length!==0;
    for(const group of state.privacy||[]){
      const li=el('li'),[groupLabel,groupCode]=codeField(t.privacyGroup);groupCode.value=group.id;groupCode.readOnly=true;
      const [confirmLabel,confirm]=field(t.confirm);confirm.type='checkbox';
      const action=button(group.organizer?t.deleteGroup:t.leaveGroup,()=>pilot.erase(group.id,confirm.checked));
      action.setAttribute('data-confirmed-action','');
      confirm.addEventListener('change',()=>{action.disabled=!confirm.checked;});
      li.append(groupLabel,el('p',group.organizer?t.owner:t.guest),el('p',group.organizer?t.deleteConfirm:t.leaveConfirm),confirmLabel,action);
      privacyList.append(li);
    }
    items.replaceChildren();
    for(const row of state.status?.items||[]){
      const li=el('li'),name=el('strong',row.label),stateText=el('span',t[row.state]);
      li.append(name,stateText);
      const action=row.state==='yours'?'release':row.state==='free'&&state.status.open?'reserve':null;
      if(action){const b=button(t[action],()=>pilot[action](row.id));b.setAttribute('aria-label',t[action]+': '+row.label);li.append(b);}
      items.append(li);
    }
    for(const control of root.querySelectorAll('button,input,textarea,select')) control.disabled=state.busy||!state.signedIn;
    for(const control of privacyList.querySelectorAll('[data-confirmed-action]'))control.disabled=true;
    notice.textContent=state.busy?t.busy:state.message==='taken'?t.takenNotice:t[state.message]||'';
    if (!state.busy && wasBusy && restoreFocus && (doc.activeElement===doc.body||root.contains(doc.activeElement))) notice.focus();
    if (!state.busy && wasBusy) {restoreFocus=false;if(state.message==='created') labels.value='';}
    wasBusy=state.busy;
  });
  const setSession=(next,reason)=>{
    const wasInside=root.contains(doc.activeElement);
    labels.value='';joinInput.value='';openInput.value='';list.value='';query.value='';
    pilot.setSession(next,reason);
    if(wasInside) heading.focus();
  };
  setSession(null);
  return {setSession,destroy(){setSession(null);root.replaceChildren();root.classList.remove('ty-gift-pilot');}};
}
