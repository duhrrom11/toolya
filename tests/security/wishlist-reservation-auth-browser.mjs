// Real Chromium + two actual password sign-ins against the disposable services.
// The loopback web server serves only this draft UI and forwards exact Auth/REST
// requests, preserving status/body. It never has a service-role credential.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright';
const copy={
 de:{list:'Öffentliche Wunschliste auswählen',gifts:'Geschenke (je ein Name pro Zeile)',create:'Gruppe erstellen',created:'Gruppe bestätigt.',invite:'Einladung erstellen',invited:'Einladung bestätigt.',token:'Dein einmaliger Einladungscode',joinInput:'Einmaliger Einladungscode',join:'Einladung einlösen',joined:'Teilnahme bestätigt.',reserve:'Reservieren',reserved:'Reservierung bestätigt.',taken:'Bereits reserviert',refresh:'Aktualisieren',unavailable:'Nicht verfügbar. Prüfe deine Berechtigung, den Code oder die Gültigkeit.',rate:'Zu viele Versuche.',ended:'Deine Anmeldung ist nicht mehr gültig. Bitte melde dich erneut an.',recover:'Meine Geschenkgruppen finden',groupsFound:'Gruppenübersicht aktualisiert.',groupPrefix:'Gruppe mit',release:'Reservierung aufheben',released:'Reservierung aufgehoben.',privacy:'Datenschutz und Gruppen entfernen',privacyFound:'Datenschutzübersicht aktualisiert.',confirm:'Ich bestätige das Entfernen.',leave:'Gruppe verlassen',left:'Gruppe verlassen.',delete:'Gruppe endgültig löschen',deleted:'Gruppe gelöscht.'},
 en:{list:'Choose a public wish list',gifts:'Gifts (one name per line)',create:'Create group',created:'Group confirmed.',invite:'Create invitation',invited:'Invitation confirmed.',token:'Your one-time invitation code',joinInput:'One-time invitation code',join:'Accept invitation',joined:'Membership confirmed.',reserve:'Reserve',reserved:'Reservation confirmed.',taken:'Already reserved',refresh:'Refresh',unavailable:'Not available. Check your access, the code or its validity.',rate:'Too many attempts.',ended:'Your sign-in is no longer valid. Please sign in again.',recover:'Find my gift groups',groupsFound:'Group list updated.',groupPrefix:'Group with',release:'Cancel reservation',released:'Reservation cancelled.',privacy:'Privacy and group removal',privacyFound:'Privacy list updated.',confirm:'I confirm removal.',leave:'Leave group',left:'Group left.',delete:'Permanently delete group',deleted:'Group deleted.'}
};
const paths=new Set(['session_valid','eligible_lists','create_room','join_room','status','invite','reserve','release','my_rooms','revoke_invites','my_privacy_rooms','delete_room','leave_room']);
function loopback(value){
 const url=new URL(value);assert.equal(url.protocol,'http:');assert.equal(url.hostname,'127.0.0.1');
 assert.ok(url.port);assert.equal(url.pathname,'/');assert.ok(!url.username&&!url.password&&!url.search&&!url.hash);return url;
}
export async function exerciseRealGiftBrowser({authUrl,restUrl,list,recipient,provision}){
 const auth=loopback(authUrl),rest=loopback(restUrl);
 const staticFiles=new Map();
 for(const file of ['reservation-pilot.mjs','reservation-host.mjs','reservation-pilot.css']){
  staticFiles.set('/'+file,await readFile(new URL('../../tools/wishes/'+file,import.meta.url)));
 }
 let forwarded=0;
 const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');
  try{
   const url=new URL(req.url,'http://127.0.0.1');
   if(req.method==='GET'&&url.pathname==='/'&&!url.search){
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
    return res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/reservation-pilot.css"><main style="max-width:760px;margin:auto"><div id="pilot"></div></main>');
   }
   if(req.method==='GET'&&!url.search&&staticFiles.has(url.pathname)){
    res.setHeader('Content-Type',url.pathname.endsWith('.css')?'text/css':'text/javascript');return res.end(staticFiles.get(url.pathname));
   }
   let target=null;
   if(req.method==='POST'&&url.pathname==='/auth/token'&&url.search==='?grant_type=password')target=new URL('/token'+url.search,auth);
   if(req.method==='GET'&&url.pathname==='/auth/user'&&!url.search)target=new URL('/user',auth);
   if(req.method==='POST'&&url.pathname==='/auth/logout'&&url.search==='?scope=local')target=new URL('/logout'+url.search,auth);
   if(req.method==='POST'&&!url.search&&url.pathname.startsWith('/rpc/')&&paths.has(url.pathname.slice(5)))target=new URL(url.pathname,rest);
   if(!target){res.statusCode=404;return res.end();}
   const chunks=[];let size=0;
   for await(const chunk of req){size+=chunk.length;if(size>16384){res.statusCode=413;return res.end();}chunks.push(chunk);}
   const headers={};
   if(req.headers.authorization)headers.Authorization=req.headers.authorization;
   if(req.headers['content-type'])headers['Content-Type']=req.headers['content-type'];
   if(target.origin===rest.origin)headers['Content-Profile']='toolya_reservation_api';
   const upstream=await fetch(target,{method:req.method,headers,body:size?Buffer.concat(chunks):undefined,redirect:'error',signal:AbortSignal.timeout(10000)});
   forwarded++;res.statusCode=upstream.status;res.setHeader('Content-Type',upstream.headers.get('content-type')||'application/json');
   res.end(Buffer.from(await upstream.arrayBuffer()));
  }catch{res.statusCode=502;res.end();}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']});
  for(const locale of ['de','en']){
   const {organizer,guest}=await provision(),t=copy[locale],label='Fixture gift '+locale;
   const externals=[],errors=[];
   async function setup(account,width){
    const context=await browser.newContext({viewport:{width,height:720},serviceWorkers:'block'});
    const page=await context.newPage();page.setDefaultTimeout(10000);
    page.on('pageerror',()=>errors.push('page error'));
    await page.route('**/*',route=>{
     if(new URL(route.request().url()).origin!==origin){externals.push('blocked');return route.abort();}
     return route.continue();
    });
    await page.goto(origin);
    await page.evaluate(async({locale,account,origin})=>{
     const {mountGiftGroupPilot}=await import('/reservation-pilot.mjs');
     const {bindGiftGroupAccount,createGiftGroupTransport}=await import('/reservation-host.mjs');
     const view=mountGiftGroupPilot(document.querySelector('#pilot'),{locale});
     let session=null,callback;
     const auth={
      onAuthStateChange(fn){callback=fn;return {data:{subscription:{unsubscribe(){callback=null;}}}};},
      async getUser(token){
       const result=await fetch('/auth/user',{headers:{Authorization:'Bearer '+token},cache:'no-store',redirect:'error'});
       return result.ok?{data:{user:await result.json()}}:{error:{status:result.status}};
      }
     };
     const host=bindGiftGroupAccount({auth,view,request:createGiftGroupTransport({endpoint:origin+'/'})});
     window.fixtureLogin=async({email,password})=>{
      const result=await fetch('/auth/token?grant_type=password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password}),cache:'no-store',redirect:'error'});
      if(!result.ok)throw Error('fixture login failed');
      session=await result.json();callback('SIGNED_IN',session);await host.settled();
     };
     // Revoke on the actual Auth server without dispatching a synthetic UI
     // sign-out event. The next private request must detect the revocation.
     window.fixtureRevoke=async()=>{
      const result=await fetch('/auth/logout?scope=local',{method:'POST',headers:{Authorization:'Bearer '+session.access_token},redirect:'error'});
      if(result.status!==204)throw Error('fixture logout failed');
     };
     await window.fixtureLogin(account);
    },{locale,account:{email:account.email,password:account.password},origin});
    return {page,context};
   }
   const a=await setup(organizer,320),b=await setup(guest,390);
   const p=a.page,q=b.page,btn=(page,name)=>page.getByRole('button',{name,exact:true});
   const notice=async(page,expected)=>page.locator('.ty-gift-notice').filter({hasText:expected}).waitFor();
   const field=(page,name)=>page.getByLabel(name,{exact:true});
   try{
    await field(p,t.list).selectOption(list);await field(p,t.gifts).fill(label);
    await btn(p,t.create).click();await notice(p,t.created);
    await btn(p,t.invite).click();await notice(p,t.invited);
    const code=await field(p,t.token).inputValue();
    await field(q,t.joinInput).fill(code);await btn(q,t.join).click();await notice(q,t.joined);
    await q.getByRole('button',{name:t.reserve+': '+label,exact:true}).click();await notice(q,t.reserved);
    await btn(p,t.refresh).click();await p.locator('.ty-gift-room li').filter({hasText:t.taken}).waitFor();
    await btn(p,t.invite).click();await notice(p,t.invited);
    const unused=await field(p,t.token).inputValue();
    // One successful join plus eleven valid-format, unknown codes = quota.
    for(let i=0;i<11;i++){
     await field(q,t.joinInput).fill(randomUUID());await btn(q,t.join).click();await notice(q,t.unavailable);
    }
    await field(q,t.joinInput).fill(unused);await btn(q,t.join).click();await notice(q,t.rate);
    await btn(q,t.recover).click();await notice(q,t.groupsFound);
    await btn(q,t.groupPrefix+': '+label).click();
    await q.getByRole('button',{name:t.release+': '+label,exact:true}).waitFor();
    // Same visible page still holds a now-revoked bearer; verify actual server
    // denial clears all controls, codes and labels on the next action.
    await q.evaluate(()=>window.fixtureRevoke());await btn(q,t.refresh).click();await notice(q,t.ended);
    assert.equal(await q.locator('.ty-gift-actions').isVisible(),false);
    assert.equal(await q.locator('.ty-gift-room').isVisible(),false);
    assert.equal(await q.locator('#pilot input').evaluateAll(nodes=>nodes.every(x=>x.type==='checkbox'||x.value==='')),true);
    assert.equal(await q.locator('#pilot').getByText(label,{exact:true}).count(),0);
    // Organizer's independent real session is unchanged. Re-authenticate
    // guest in the same context and recover, even while join quota is blocked.
    await btn(p,t.refresh).click();await p.locator('.ty-gift-room li').filter({hasText:t.taken}).waitFor();
    await q.evaluate(account=>window.fixtureLogin(account),{email:guest.email,password:guest.password});
    await btn(q,t.recover).click();await notice(q,t.groupsFound);await btn(q,t.groupPrefix+': '+label).click();
    await q.getByRole('button',{name:t.release+': '+label,exact:true}).click();await notice(q,t.released);
    await btn(q,t.privacy).click();await notice(q,t.privacyFound);await field(q,t.confirm).check();
    await btn(q,t.leave).click();await notice(q,t.left);
    // Switch to the actual recipient in that same browser: no group or code.
    await q.evaluate(account=>window.fixtureLogin(account),{email:recipient.email,password:recipient.password});
    await btn(q,t.recover).click();await notice(q,t.groupsFound);
    assert.equal(await q.getByRole('button',{name:t.groupPrefix+': '+label,exact:true}).count(),0);
    await btn(p,t.privacy).click();await notice(p,t.privacyFound);await field(p,t.confirm).check();
    await btn(p,t.delete).click();await notice(p,t.deleted);
    for(const page of [p,q]){
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
     assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
    }
    assert.equal(externals.length,0);assert.equal(errors.length,0);
    console.log('WISHLIST_REAL_AUTH_BROWSER_PASS '+locale+' real sign-in, separate contexts, quota, revoke, recover, release, account switch, delete');
   }finally{await a.context.close();await b.context.close();}
  }
  console.log('WISHLIST_REAL_AUTH_BROWSER_HTTP_PASS '+forwarded+' loopback forwarded requests');
 }finally{
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
 }
}
