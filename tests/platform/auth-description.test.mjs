import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';

const read = path => readFileSync(new URL('../../'+path,import.meta.url),'utf8');
const gate = read('shared/toolya/auth-page-gate.js');
const css = read('shared/toolya/auth-page-gate.css');
const tools = ['baking','budget','car','housemates','loans','meters','moving','parking','pet-health','plants'];

async function start(html, {loading=false, user=null, error=null, pending=true, scope='all'}={}) {
 const {document,window:dom} = parseHTML(html);
 if(pending)document.documentElement.classList.add('toolya-auth-pending');
 Object.defineProperty(document,'readyState',{configurable:true,value:loading?'loading':'complete'});
 Object.defineProperty(document,'currentScript',{configurable:true,value:{dataset:{scope}}});
 const auth = {
   async getUser(){return {data:{user},error};},
   onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}};}
 };
 const window={supabase:{createClient:()=>({auth})},dispatchEvent:()=>true};
 runInNewContext(gate,{window,document,URLSearchParams,Event:dom.Event,CustomEvent:dom.CustomEvent,
   setTimeout:()=>1,clearTimeout:()=>{},location:{search:'',reload(){throw Error('unexpected reload');}}});
 await new Promise(resolve=>setImmediate(resolve));
 return {document,window,ready(){
   Object.defineProperty(document,'readyState',{configurable:true,value:'complete'});
   document.dispatchEvent(new dom.Event('DOMContentLoaded'));
 }};
}

for(const slug of tools){
 test(slug+': guest description is preserved in both languages and placed before private tool content',async()=>{
   const html=read('tools/'+slug+'/index.html');
   for(const loading of [true,false]){
     const {document,window,ready}=await start(html,{loading});
     const panel=document.querySelector('body > .toolya-auth-status');
     const main=document.querySelector('body > main#main-content');
     assert.ok(panel&&main);
     assert.equal(window.toolyaGuestAccess.isGuest(),true);
     assert.equal(await window.toolyaGuestAccess.ready,'guest');
     if(loading){
       assert.equal(panel.dataset.toolyaGuestDescriptionPlaced,undefined);
       assert.equal(document.documentElement.classList.contains('toolya-auth-pending'),true);
       assert.equal(document.documentElement.classList.contains('toolya-auth-guest'),true);
       // Reproduce the actual B3 renderer wrapping main before the guest callback.
       const shell=document.createElement('div');shell.className='b3-shell';
       main.before(shell);shell.append(main);
       ready();
       assert.equal(shell.querySelector('.toolya-auth-status').nextElementSibling,main);
       assert.ok(shell.contains(panel));
     } else {
       assert.equal(panel.nextElementSibling,main);
     }
     assert.equal(panel.dataset.toolyaGuestDescriptionPlaced,'true');
     assert.equal(panel.id,'toolya-guest-description');
     assert.equal(panel.getAttribute('tabindex'),'-1');
     assert.ok(document.querySelector('a.sr-only[href="#toolya-guest-description"]'));
     assert.equal(document.documentElement.classList.contains('toolya-auth-pending'),false);
     assert.equal(document.documentElement.classList.contains('toolya-auth-guest'),true);
     for(const lang of ['de','en'])assert.ok(panel.querySelector('.toolya-public-description [lang="'+lang+'"]').textContent.trim());
     assert.ok(panel.querySelector('a[href]'));
     const action=panel.querySelector('[data-toolya-guest-open-auth]');
     assert.ok(action);
     assert.equal(action.textContent,'Anmelden oder kostenlos registrieren');
     document.documentElement.lang='en';
     document.dispatchEvent(new document.defaultView.Event('toolya:locale-change'));
     assert.equal(action.textContent,'Sign in or register for free');
     assert.ok(panel.querySelector('#toolya-auth-retry'));
   }
 });
}

test('verified users and unavailable authentication never relocate the account gate',async()=>{
 const html=read('tools/budget/index.html');
 for(const args of [{user:{id:'fixture',is_anonymous:false}},{error:{name:'AuthRetryableFetchError',status:503}}]){
   const {document,window,ready}=await start(html,{...args,loading:true});
   const panel=document.querySelector('body > .toolya-auth-status');
   ready();
   assert.equal(document.body.firstElementChild,panel);
   assert.equal(panel.dataset.toolyaGuestDescriptionPlaced,undefined);
   assert.ok(document.querySelector('a.sr-only[href="#main-content"]'));
   assert.equal(window.toolyaGuestAccess.isGuest(),false);
   assert.equal(document.documentElement.classList.contains('toolya-auth-unavailable'),!!args.error);
   assert.equal(document.documentElement.classList.contains('toolya-auth-pending'),!!args.error);
   assert.equal(window.toolyaGuestAccess.isVerified(),!!args.user);
   assert.equal(await window.toolyaGuestAccess.ready,args.user?'verified':'unavailable');
 }
 assert.match(css,/\.toolya-auth-guest \.toolya-auth-status\[data-toolya-guest-description-placed\]\s*\{/);
 assert.match(css,/\.toolya-auth-guest #main-content \{ display:none/);
 assert.match(css,/\.toolya-auth-pending \.toolya-auth-status\s*\{\s*display: block/);
});

test('public wishlist and digital estate do not contain the duplicated account information block',()=>{
 for(const path of ['tools/wishes/index.html','tools/wishes/public.html','tools/estate/index.html']){
   const {document}=parseHTML(read(path));
   assert.equal(document.querySelector('.toolya-auth-status .toolya-public-description'),null,path);
 }
});

test('public selected-scope guest navigation never gains a pending private-page gate',async()=>{
 const {document,window,ready}=await start(read('tools/wishes/public.html'),{loading:true,pending:false,scope:'selected'});
 assert.equal(window.toolyaGuestAccess.isGuest(),true);
 assert.equal(await window.toolyaGuestAccess.ready,'guest');
 assert.equal(document.documentElement.classList.contains('toolya-auth-pending'),false);
 assert.equal(document.documentElement.classList.contains('toolya-auth-guest'),true);
 ready();
 assert.equal(document.documentElement.classList.contains('toolya-auth-pending'),false);
 assert.equal(document.querySelector('[data-toolya-guest-description-placed]'),null);
});

// Verification is immediate; only the initial private UI reveal waits for parsing.
test('fast verified private identity retains its loading status until DOMContentLoaded',async()=>{
 const {document,window,ready}=await start(read('tools/budget/index.html'),{loading:true,user:{id:'fixture',is_anonymous:false}});
 assert.equal(window.toolyaGuestAccess.isVerified(),true);
 assert.equal(await window.toolyaGuestAccess.ready,'verified');
 assert.equal(document.documentElement.classList.contains('toolya-auth-pending'),true);
 ready();
 assert.equal(document.documentElement.classList.contains('toolya-auth-pending'),false);
});

test('selected-scope and late verified identities reveal without additional waiting',async()=>{
 for(const args of [{scope:'selected',loading:true},{scope:'all',loading:false}]){
   const {document,window}=await start(read('tools/budget/index.html'),{...args,user:{id:'fixture',is_anonymous:false}});
   assert.equal(await window.toolyaGuestAccess.ready,'verified');
   assert.equal(document.documentElement.classList.contains('toolya-auth-pending'),false);
 }
});
