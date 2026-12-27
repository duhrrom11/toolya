const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const LIST=id(1),ROOM=id(2),ITEM=id(3),TOKEN=id(4),OWNER=id(5),GUEST=id(6),RECIPIENT=id(7),OTHER=id(8);
const SECOND=id(9);
const LABEL='<img src=x onerror=alert(1)> Geschenk';
const reply=data=>({data,error:null});
const names={
 de:{privacy:'Datenschutz und Gruppen entfernen',privacyFound:'Datenschutzübersicht aktualisiert.',privacyEmpty:'Keine Gruppen zum Entfernen vorhanden.',confirm:'Ich bestätige das Entfernen.',deleteGroup:'Gruppe endgültig löschen',leaveGroup:'Gruppe verlassen',left:'Gruppe verlassen.',deleted:'Gruppe gelöscht.',search:'Wunschlisten suchen',query:'Name der öffentlichen Wunschliste',listsFound:'Zulässige Wunschlisten aktualisiert.',recover:'Meine Geschenkgruppen finden',groupsFound:'Gruppenübersicht aktualisiert.',noGroups:'Keine zugänglichen Geschenkgruppen gefunden.',groupPrefix:'Gruppe mit',revoke:'Alle ungenutzten Einladungen widerrufen',revoked:'Widerruf bestätigt.',list:'Öffentliche Wunschliste auswählen',gifts:'Geschenke (je ein Name pro Zeile)',create:'Gruppe erstellen',invite:'Einladung erstellen',token:'Dein einmaliger Einladungscode',joinInput:'Einmaliger Einladungscode',join:'Einladung einlösen',code:'Dein Gruppencode',openInput:'Gruppencode',open:'Meine Gruppe öffnen',refresh:'Aktualisieren',reserve:'Reservieren',release:'Reservierung aufheben',created:'Gruppe bestätigt.',joined:'Teilnahme bestätigt.',reserved:'Reservierung bestätigt.',released:'Reservierung aufgehoben.',taken:'Bereits reserviert',yours:'Von dir reserviert',unavailable:'Nicht verfügbar.',signIn:'Nur mit einem bestätigten Konto verfügbar.'},
 en:{privacy:'Privacy and group removal',privacyFound:'Privacy list updated.',privacyEmpty:'No groups to remove.',confirm:'I confirm removal.',deleteGroup:'Permanently delete group',leaveGroup:'Leave group',left:'Group left.',deleted:'Group deleted.',search:'Search wish lists',query:'Public wish list name',listsFound:'Eligible wish lists updated.',recover:'Find my gift groups',groupsFound:'Group list updated.',noGroups:'No accessible gift groups found.',groupPrefix:'Group with',revoke:'Revoke all unused invitations',revoked:'Revocation confirmed.',list:'Choose a public wish list',gifts:'Gifts (one name per line)',create:'Create group',invite:'Create invitation',token:'Your one-time invitation code',joinInput:'One-time invitation code',join:'Accept invitation',code:'Your group code',openInput:'Group code',open:'Open my group',refresh:'Refresh',reserve:'Reserve',release:'Cancel reservation',created:'Group confirmed.',joined:'Membership confirmed.',reserved:'Reservation confirmed.',released:'Reservation cancelled.',taken:'Already reserved',yours:'Reserved by you',unavailable:'Not available.',signIn:'Available only with a verified account.'}
};
async function main(){
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox']});
 try{
 for(const lang of ['de','en']){
  const t=names[lang],members=new Set(),calls=[],errors=[],external=[];
  let created=false,invite=null,inviteSeq=0,reserved=null,open=true,source=true,hold=null;
  // Shared synthetic authority across distinct contexts; actual atomic PostgreSQL
  // contention and ACLs are independently exercised by the existing DB test.
  async function rpc(actor,name,args){
   calls.push({actor,name,args});
   if(hold && hold.actor===actor && hold.name===name) await hold.barrier;
   if(name==='session_valid')return reply(true);
   if(name==='eligible_lists')return reply(actor===OWNER?[{id:LIST,label:'Birthday'}]:null);
   if(name==='my_privacy_rooms')return reply(members.has(actor)?[{id:ROOM,organizer:actor===OWNER}]:[]);
   if(name==='leave_room'){
    if(actor===OWNER||!members.has(actor)||args.p_room!==ROOM)return reply(null);
    members.delete(actor);if(reserved===actor)reserved=null;return reply(true);
   }
   if(name==='delete_room'){
    if(actor!==OWNER||!created||args.p_room!==ROOM)return reply(null);
    created=false;members.clear();reserved=null;invite=null;return reply(true);
   }
   if(name==='create_room'){
    if(actor!==OWNER||args.p_list!==LIST||created)return reply(null);
    assert.deepEqual(args.p_labels,[LABEL]);created=true;members.add(actor);return reply(ROOM);
   }
   if(name==='join_room'){
    if(!source||!open||actor===RECIPIENT||members.has(actor)||!invite||args.p_token!==invite)return reply(null);
    invite=null;members.add(actor);return reply(ROOM);
   }
   if(name==='my_rooms')return reply(source&&members.has(actor)?[{id:ROOM,label:LABEL,open,organizer:actor===OWNER}]:[]);
   if(!source||!created||actor===RECIPIENT||!members.has(actor)||args.p_room!==ROOM)return reply(name==='reserve'||name==='release'?'unavailable':null);
   if(name==='status')return reply({open,items:[{id:ITEM,label:LABEL,state:!reserved?'free':reserved===actor?'yours':'taken'}]});
   if(name==='invite'){if(actor!==OWNER||!open)return reply(null);invite=inviteSeq++===0?TOKEN:SECOND;return reply(invite);}
   if(name==='revoke_invites'){if(actor!==OWNER)return reply(null);const count=invite?1:0;invite=null;return reply(count);}
   if(args.p_item!==ITEM)return reply('unavailable');
   if(name==='reserve'){if(!open)return reply('unavailable');if(reserved===actor)return reply('already-yours');if(reserved)return reply('taken');reserved=actor;return reply('reserved');}
   if(name==='release'){if(reserved!==actor)return reply('unavailable');reserved=null;return reply('released');}
   throw Error('unexpected RPC '+name);
  }
  async function setup(actor,canCreate,width){
   const context=await browser.newContext({viewport:{width,height:720}});
   const page=await context.newPage();page.setDefaultTimeout(5000);
   page.on('pageerror',e=>errors.push(String(e)));
   await page.route('**/*',route=>{
    const url=new URL(route.request().url()),path=url.pathname;
    if(url.origin!=='https://gift-pilot.invalid'){external.push(url.origin);return route.abort();}
    if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/pilot.css"><style>body{margin:8px;font:16px system-ui}main{max-width:760px;margin:auto}</style><main><input aria-label="Basic" value="keep me"><div id="pilot"></div></main>'});
    if(path==='/reservation-pilot.mjs')return route.fulfill({contentType:'text/javascript',body:fs.readFileSync('tools/wishes/reservation-pilot.mjs')});
    if(path==='/reservation-host.mjs')return route.fulfill({contentType:'text/javascript',body:fs.readFileSync('tools/wishes/reservation-host.mjs')});
    if(path==='/pilot.css')return route.fulfill({contentType:'text/css',body:fs.readFileSync('tools/wishes/reservation-pilot.css')});
    if(path!=='/favicon.ico')external.push(path);return route.abort();
   });
   await page.exposeFunction('fixtureRPC',(name,args)=>rpc(actor,name,args));
   await page.goto('https://gift-pilot.invalid/');
   await page.evaluate(async({actor,lang})=>{
    const {mountGiftGroupPilot}=await import('/reservation-pilot.mjs');
    const {bindGiftGroupAccount}=await import('/reservation-host.mjs');
    window.pilot=mountGiftGroupPilot(document.querySelector('#pilot'),{locale:lang});
    // Auth is a synthetic server-verification fixture; actual JWT enforcement
    // uses the separate loopback PostgREST test. The browser does not trust a
    // cached user or caller-provided list.
    const token='fixture-'+actor;
    const auth={onAuthStateChange(fn){window.fixtureAuth=fn;return {data:{subscription:{unsubscribe(){}}}};},
     async getUser(accessToken){return accessToken===token?{data:{user:{id:actor,is_anonymous:false,email_confirmed_at:'confirmed'}}}:{error:true};}};
    window.host=bindGiftGroupAccount({auth,view:window.pilot,request:({accessToken,name,args})=>{
     if(accessToken!==token)throw Error('wrong account token');
     return window.fixtureRPC(name,args);
    }});
    window.fixtureLogin=()=>window.fixtureAuth('SIGNED_IN',{access_token:token,user:{id:actor}});
    window.fixtureLogin();await window.host.settled();
   },{actor,lang});
   return {page,context};
  }
  const owner=await setup(OWNER,true,320),guest=await setup(GUEST,false,390),recipient=await setup(RECIPIENT,false,320),other=await setup(OTHER,false,320);
  const a=owner.page,b=guest.page,c=recipient.page,d=other.page;
  const btn=(p,name)=>p.getByRole('button',{name,exact:true});
  const notice=(p,value)=>p.getByRole('status').filter({hasText:value}).waitFor();
  const item=(p)=>p.locator('.ty-gift-room li');
  const reserve=(p)=>p.getByRole('button',{name:t.reserve+': '+LABEL,exact:true});
  const release=(p)=>p.getByRole('button',{name:t.release+': '+LABEL,exact:true});
  async function layout(p,width){
   await p.setViewportSize({width,height:720});
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.equal(await p.evaluate(()=>[...document.querySelectorAll('#pilot button')].filter(x=>x.getClientRects().length).every(x=>x.getBoundingClientRect().height>=44)),true);
  }
  try{
   assert.equal(await btn(b,t.create).count(),0);
   await a.getByLabel(t.query,{exact:true}).fill('Birthday');await btn(a,t.search).click();await notice(a,t.listsFound);
   await a.getByRole('combobox',{name:t.list,exact:true}).selectOption(LIST);await a.getByLabel(t.gifts,{exact:true}).fill(LABEL);
   await btn(a,t.create).focus();await a.keyboard.press('Enter');await notice(a,t.created);
   assert.equal(await a.getByLabel(t.code,{exact:true}).inputValue(),ROOM);
   assert.equal(await item(a).locator('img').count(),0);assert.equal(await item(a).locator('strong').textContent(),LABEL);
   for(const width of [320,360,390,430,768,1024,1440])await layout(a,width);
   await layout(a,320);
   await btn(a,t.invite).click();await a.getByLabel(t.token,{exact:true}).waitFor();
   assert.equal(await a.getByLabel(t.token,{exact:true}).inputValue(),TOKEN);
   // Recipient and outsider cannot open; a recipient cannot redeem even a valid token.
   for(const p of [c,d]){
    await p.getByLabel(t.openInput,{exact:true}).fill(ROOM);await btn(p,t.open).click();await notice(p,t.unavailable);assert.equal(await item(p).count(),0);
   }
   await c.getByLabel(t.joinInput,{exact:true}).fill(TOKEN);await btn(c,t.join).click();await notice(c,t.unavailable);
   await btn(a,t.revoke).click();await notice(a,t.revoked);assert.equal(await a.getByLabel(t.token,{exact:true}).inputValue(),'');
   await b.getByLabel(t.joinInput,{exact:true}).fill(TOKEN);await btn(b,t.join).click();await notice(b,t.unavailable);
   await btn(a,t.invite).click();await a.getByLabel(t.token,{exact:true}).waitFor();assert.equal(await a.getByLabel(t.token,{exact:true}).inputValue(),SECOND);
   await b.getByLabel(t.joinInput,{exact:true}).fill(SECOND);await btn(b,t.join).click();await notice(b,t.joined);
   assert.equal(await b.getByLabel(t.joinInput,{exact:true}).inputValue(),'');
   assert.equal(await b.getByLabel(t.code,{exact:true}).inputValue(),ROOM);
   await d.getByLabel(t.joinInput,{exact:true}).fill(SECOND);await btn(d,t.join).click();await notice(d,t.unavailable);
   for(const p of [c,d]){await btn(p,t.recover).click();await notice(p,t.groupsFound);await p.getByText(t.noGroups,{exact:true}).waitFor();}
   await b.evaluate(async()=>{window.fixtureAuth('SIGNED_OUT',null);window.fixtureLogin();await window.host.settled();});
   await btn(b,t.recover).click();await notice(b,t.groupsFound);
   await btn(b,t.groupPrefix+': '+LABEL).click();await b.getByLabel(t.code,{exact:true}).waitFor();assert.equal(await b.getByLabel(t.code,{exact:true}).inputValue(),ROOM);
   assert.equal(await btn(b,t.revoke).count(),0);
   await btn(a,t.recover).click();await notice(a,t.groupsFound);
   await btn(a,t.groupPrefix+': '+LABEL).click();await btn(a,t.revoke).waitFor();
   await layout(a,320);await layout(b,390);
   assert.equal(await item(d).count(),0);
   // Both contexts see stale "free"; only the shared authority decides the winner.
   await Promise.all([reserve(a).click(),reserve(b).click()]);
   await Promise.all([a.getByRole('status').filter({hasText:/Reservierung bestätigt|Jemand war schneller|Reservation confirmed|Someone was quicker/}).waitFor(),b.getByRole('status').filter({hasText:/Reservierung bestätigt|Jemand war schneller|Reservation confirmed|Someone was quicker/}).waitFor()]);
   const winner=reserved===OWNER?a:b,loser=reserved===OWNER?b:a;
   assert.equal(await item(winner).locator('span').textContent(),t.yours);
   assert.equal(await item(loser).locator('span').textContent(),t.taken);
   assert.equal(await release(loser).count(),0);assert.equal(await loser.locator('#pilot').innerText().then(s=>s.includes(OWNER)||s.includes(GUEST)),false);
   assert.equal(await a.getByLabel(t.token,{exact:true}).isVisible(),false);
   await release(winner).click();await notice(winner,t.released);
   await btn(loser,t.refresh).click();await reserve(loser).waitFor();await reserve(loser).click();await notice(loser,t.reserved);
   open=false;await btn(loser,t.refresh).click();await release(loser).waitFor();
   assert.equal(await reserve(loser).count(),0);await release(loser).click();await notice(loser,t.released);
   // Stale status response is discarded on logout, including previously visible gift details.
   let resume;hold={actor:GUEST,name:'status',barrier:new Promise(r=>resume=r)};
   const before=calls.length;await btn(b,t.refresh).click();
   await b.getByRole('status').filter({hasText:/Wird geprüft|Checking/}).waitFor();
   // Ensure the adapter is actually waiting, not just a disabled button.
   for(let i=0;i<100&&calls.length===before;i++)await new Promise(r=>setTimeout(r,10));
   assert.equal(calls.length,before+1);
   await b.getByLabel('Basic').focus();await b.evaluate(()=>window.fixtureAuth('SIGNED_OUT',null));resume();hold=null;
   await b.getByText(t.signIn,{exact:true}).waitFor();
   await b.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   assert.equal(await item(b).count(),0);assert.equal(await b.getByLabel(t.code,{exact:true}).inputValue(),'');
   assert.equal(await b.getByLabel('Basic').inputValue(),'keep me');assert.equal(await b.getByLabel('Basic').evaluate(x=>document.activeElement===x),true);
   // A source visibility change removes previously shown data on explicit refresh.
   source=false;await btn(a,t.refresh).click();await notice(a,t.unavailable);assert.equal(await item(a).count(),0);
   await b.evaluate(async()=>{window.fixtureLogin();await window.host.settled();});
   for(const p of [c,d]){await btn(p,t.privacy).click();await notice(p,t.privacyFound);await p.getByText(t.privacyEmpty,{exact:true}).waitFor();}
   await btn(b,t.privacy).click();await notice(b,t.privacyFound);
   assert.equal(await btn(b,t.leaveGroup).isEnabled(),false);assert.equal(await btn(b,t.deleteGroup).count(),0);
   await b.getByRole('checkbox',{name:t.confirm,exact:true}).check();await btn(b,t.leaveGroup).click();await notice(b,t.left);
   await btn(b,t.privacy).click();await b.getByText(t.privacyEmpty,{exact:true}).waitFor();
   await btn(a,t.privacy).click();await notice(a,t.privacyFound);
   assert.equal(await btn(a,t.deleteGroup).isEnabled(),false);
   for(const width of [320,360,390,430,768,1024,1440])await layout(a,width);
   await a.getByRole('checkbox',{name:t.confirm,exact:true}).check();await btn(a,t.deleteGroup).click();await notice(a,t.deleted);
   await btn(a,t.privacy).click();await a.getByText(t.privacyEmpty,{exact:true}).waitFor();
   assert.equal(created,false);assert.equal(members.size,0);
   for(const p of [a,b,c,d]){
    assert.deepEqual(await p.evaluate(()=>[location.pathname,location.search,location.hash,localStorage.length,sessionStorage.length]),['/','','',0,0]);
   }
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   console.log('WISHLIST_GIFT_GROUP_BROWSER_PASS '+lang+' 7 widths, separate accounts, invitation, recovery, revocation, competing claims, expiry, verified account adapter, eligible lists, confirmed privacy erasure, logout and no external network/storage');
  }finally{await Promise.all([owner,guest,recipient,other].map(x=>x.context.close()));}
 }
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
