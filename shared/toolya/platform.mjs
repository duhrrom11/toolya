import '../../assets/toolya-consent.js?v=20261127-metricool';
import {ToolyaBuddy} from './buddy.mjs';
import {mountUxShell,readUxRoute} from './ux-shell.mjs';
import {unifyToolSettings} from './settings-unify.mjs?v=20261126-shared-settings';
import {readAppLocale} from './i18n/locale.mjs';
const magazineFooterOnly=document.documentElement.hasAttribute('data-toolya-magazine');
const ASSETS=new URL('../../assets/toolya/',import.meta.url).href;
const OPTIMIZED_OUTFITS=new URL('../../assets/toolya/optimized/outfits-q85.13c6fa20b3f66c088f00efe43d7eb47a7cc436ed59b6dc57c44f202169a0518f.webp',import.meta.url).href;
const atlasURL=file=>file==='outfits.webp'?OPTIMIZED_OUTFITS:ASSETS+file+'?v=20261115-alpha';
// Jede Figur liegt auch einzeln vor (scripts/build-outfit-cells.py). Seiten laden nur die sichtbare statt aller 32.
const SINGLE_OUTFITS=true;
const outfitFile=index=>SINGLE_OUTFITS?'outfits/'+String(index).padStart(2,'0')+'.webp':'outfits.webp';
const isOutfit=file=>file.startsWith('outfits');
const magazineStyleLoads=[];
// Estate can load the exact shared styles before its initial header is enhanced.
// Reuse only explicit, identical stylesheet URLs; other routes and magazine
// load/error gating retain their existing behavior.
const earlyStyleURLs=new Set([...document.head.querySelectorAll('link[rel=stylesheet][data-toolya-early-style]')].map(link=>link.href));
for(const file of (magazineFooterOnly?['tokens.css','platform.css','footer.css','cyan-utilities.css']:['tokens.css','buddy.css','platform.css','footer.css','header.css','settings-accordion.css','cyan-utilities.css'])){const l=document.createElement('link');l.rel='stylesheet';l.href=new URL(file,import.meta.url).href+(file==='footer.css'?'?v=footer-ticket':file==='header.css'?'?v=20261126-account-header-v2':file==='settings-accordion.css'?'?v=20261126-shared-settings':'');if(!magazineFooterOnly&&earlyStyleURLs.has(l.href))continue;if(magazineFooterOnly)magazineStyleLoads.push(new Promise(resolve=>{l.addEventListener('load',()=>resolve(true),{once:true});l.addEventListener('error',()=>resolve(false),{once:true})}));document.head.append(l)}
export const EMOTIONS=['happy','proud','curious','thoughtful','surprised','concerned','sad','shy','cheeky','sleepy','laughing','grateful','motivated','puzzled','celebrating','affectionate'];
export const TOOLS={wishes:{role:0,name:'Geschenkexperte',greeting:'Hier ist Platz für große und kleine Wünsche.'},budget:{role:1,name:'Buchhalter',greeting:'Deine Ausgaben gut im Blick.'},housemates:{role:2,name:'WG-Organisator',greeting:'Ein guter Plan macht den Alltag leichter.'},moving:{role:3,name:'Umzugshelfer',greeting:'Damit beim Umzug nichts verloren geht.'},estate:{role:4,name:'Vorsorgebegleiter',greeting:'In Ruhe das Wichtige ordnen.',serious:true},car:{role:5,name:'Mechaniker',greeting:'Dein Fahrzeug gut organisiert.'},'pet-health':{role:6,name:'Tierbegleiter',greeting:'Alles Wichtige für deine tierischen Freunde.',serious:true},parking:{role:7,name:'Parkhelfer',greeting:'Parkplatz und Parkzeit im Blick.'},loans:{role:8,name:'Verleih-Organisator',greeting:'Behalte verliehene Gegenstände im Blick.'},plants:{role:9,name:'Gärtner',greeting:'Ein guter Tag für deine grünen Freunde.'},meters:{role:10,name:'Energiehelfer',greeting:'Zählerstände einfach im Blick.'},baking:{role:11,name:'Backhelfer',greeting:'Die passende Form für deine Backidee.'},home:{role:12,name:'Alltagsbegleiter',greeting:'Was möchtest du heute erledigen?'}};
const TOOL_SYMBOLS=['🎁','🧮','🏠','📦','🛡️','🔧','🐾','🅿️','📋','🪴','⚡','🧁','✨'];
const isAppRoute=/^\/(tools|dashboard|admin-stats-dashboard)(\/|$)/.test(location.pathname);
function platformLocale(){
 if(!isAppRoute)return document.documentElement.lang==='en'?'en':'de';
 const active=window.__toolyaUILocale||window.__toolyaWishesLocale||window.__toolyaEstateLocale||window.__toolyaDashboardLocale||window.__toolyaAdminLocale;
 if(active==='en'||active==='de')return active;
 return readAppLocale();
}
let englishHome=platformLocale()==='en';
const englishRoles=Object.freeze({"wishes":["Gift expert","Room for wishes big and small."],"budget":["Budget companion","Keep track of your spending."],"housemates":["Roommate organizer","A good plan makes daily life easier."],"moving":["Moving companion","Keep everything accounted for during your move."],"estate":["Estate companion","Organize what matters at your own pace."],"car":["Mechanic","Keep your vehicle organized."],"pet-health":["Pet companion","Everything important for your animal friends."],"parking":["Parking companion","Keep track of your parking spot and time."],"loans":["Lending organizer","Keep track of lent items."],"plants":["Gardener","A good day for your green friends."],"meters":["Energy companion","Keep track of your meter readings."],"baking":["Baking companion","Find the right pan for your baking idea."],"home":["Everyday companion","What would you like to do today?"]});
const homeCopy=(de,en)=>englishHome?en:de;
const parts=decodeURI(location.pathname).split('/').filter(Boolean);
export const tool=parts.includes('tools')?parts[parts.indexOf('tools')+1]:'home';
// Only explicit, unknown tool drafts may borrow an existing outfit. Canonical tools
// always keep their own configuration; this does not register or publish routes.
const draftOutfit = document.documentElement.dataset.toolyaDraft === 'true' && !TOOLS[tool] && tool !== 'home'
  ? document.querySelector('meta[name="toolya-draft-outfit"]')?.getAttribute('content') : null;
const draftContext = Object.hasOwn(TOOLS, draftOutfit || '') ? TOOLS[draftOutfit] : null;
const baseContext=TOOLS[tool]||draftContext||TOOLS.home;
const context={...baseContext};
function localizeContext(){const [name,greeting]=englishHome?(englishRoles[Object.hasOwn(TOOLS,tool)?tool:draftOutfit]||englishRoles.home):[baseContext.name,baseContext.greeting];context.name=name;context.greeting=greeting}
localizeContext();
const key='helferlein-toolya-preferences-v1';
const read=()=>{try{const p=JSON.parse(localStorage.getItem(key)||'{}');return p&&typeof p==='object'?p:{}}catch{return {}}};
export const buddy=new ToolyaBuddy({root:document.querySelector('main')||document.body,assetBase:ASSETS+'originals/',locale:englishHome?'en':'de'});
window.toolyaBuddy=buddy;
// Home notices must live outside the main/header stacking contexts so the full card stays visible.
if(magazineFooterOnly)buddy.host.remove();
else if(document.body.classList.contains('b3-home'))document.body.append(buddy.host);
else (document.querySelector('main')||document.body).prepend(buddy.host);
const stockImage=buddy.image.bind(buddy);
const pixel='data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';
const cache=new Map(), frames=new Set();
let previousItem=null, sequence=0, currentEmotion='happy';
// The homepage hero is the LCP image. Keep the noncritical atlas out of its
// fetch/decode path; tool routes still load their own mascot immediately.
const homeHero=document.body.classList.contains('b3-home')&&document.querySelector('img.ty-hero-art');
const heroReady=homeHero?homeHero.decode().catch(()=>{}):null;
function preload(file){if(!cache.has(file)){const i=new Image();if(isOutfit(file))i.fetchPriority='low';const record={ready:false,failed:false,promise:null};record.promise=new Promise(resolve=>{i.onload=()=>{record.ready=true;resolve(true)};i.onerror=()=>{record.failed=true;resolve(false)};const start=()=>{i.src=atlasURL(file)};if(isOutfit(file)&&heroReady)heroReady.then(start);else start()});cache.set(file,record)}return cache.get(file)}
function cell(index){return {x:(index%8)*100/7,y:Math.floor(index/8)*100/3}}
function paint(record,file,index,alternate=index,animate=false){
 const a=cell(index),b=cell(alternate);record.frame.style.setProperty('--ty-a',a.x+'%');record.frame.style.setProperty('--ty-b',b.x+'%');record.frame.style.setProperty('--ty-y',a.y+'%');record.frame.style.backgroundPosition=a.x+'% '+a.y+'%';
 const single=file.startsWith('outfits/');
 record.frame.style.backgroundSize=single?'100% 100%':'';if(single)record.frame.style.backgroundPosition='0 0';
 const loaded=preload(file);
 record.frame.hidden=!loaded.ready&&!loaded.failed;
 record.img.style.opacity=loaded.ready||loaded.failed?'0':'1';
 record.frame.style.backgroundImage=loaded.ready?`url("${atlasURL(file)}")`:'none';
 if(file==='outfits.webp')record.frame.style.mixBlendMode='normal';else record.frame.style.removeProperty('mix-blend-mode');
 if(record.epoch!==buddy.noticeEpoch){record.frame.classList.remove('ty-animated');void record.frame.offsetWidth;record.epoch=buddy.noticeEpoch;}
 record.frame.classList.toggle('ty-animated',loaded.ready&&animate);
 if(loaded.failed){
  // An unavailable atlas must never replace a tool outfit with the Wishlist gift artwork.
  record.frame.classList.add('ty-sprite-fallback');
  const symbol=TOOL_SYMBOLS[record.role]||TOOL_SYMBOLS[12];
  if(record.frame.textContent!==symbol)record.frame.textContent=symbol;
 }else{
  record.frame.classList.remove('ty-sprite-fallback');
  if(record.frame.textContent)record.frame.textContent='';
 }
 if(!loaded.ready&&!loaded.failed)loaded.promise.then(()=>{if(record.img.isConnected)refreshFrames()});
}
function attach(img,kind='outfit',role=context.role){
 if(img.dataset.toolyaSprite)return;img.dataset.toolyaSprite='true';const wrap=document.createElement('span');wrap.className='ty-sprite-wrap';img.before(wrap);wrap.append(img);const frame=document.createElement('span');frame.className='ty-frame';frame.hidden=true;frame.setAttribute('aria-hidden','true');wrap.append(frame);const r={img,frame,kind,role};frames.add(r);return r;
}
buddy.image=(img,type)=>{img.hidden=false;img.src=pixel;img.onerror=()=>{if(tool==='wishes')stockImage(img,type);else img.src=pixel}};
function refreshFrames(){
 const dashboardMascot=document.querySelector('#dashboard-calendar-mascot');
 if(dashboardMascot&&!dashboardMascot.dataset.toolyaSprite)attach(dashboardMascot,'outfit',context.role);
 if(dashboardMascot)dashboardMascot.closest('.calendar-mascot').hidden=buddy.hidden;
 syncToolHeroMascot();for(const r of frames){if(!r.img.isConnected){frames.delete(r);continue}const character=buddy.character==='purple'?1:0;if(r.kind==='dialog'){const index=EMOTIONS.indexOf(r.emotion||'concerned')*2;paint(r,'emotions-'+buddy.character+'.webp',index,index+1,false);}else if(r.kind==='notice'&&buddy.current&&buddy.current.type!=='welcome'){
 const index=EMOTIONS.indexOf(currentEmotion)*2,flip=sequence%2;paint(r,'emotions-'+buddy.character+'.webp',index+flip,index+1-flip,true);
 }else paint(r,outfitFile(r.role*2+character),r.role*2+character);}}
const render=buddy.render.bind(buddy);buddy.render=(preserve=false)=>{render(preserve);if(buddy.current!==previousItem){previousItem=buddy.current;sequence++;const choices=context.serious?{welcome:['happy'],success:['proud','grateful'],tip:['thoughtful','curious'],warning:['concerned'],error:['concerned','sad'],'form-error':['concerned']}:{welcome:['happy'],success:['proud','celebrating','motivated','grateful'],tip:['curious','thoughtful','cheeky'],warning:['concerned','surprised'],error:['concerned','puzzled','sad'],'form-error':['puzzled','concerned']};const list=choices[buddy.current?.type]||['happy'];currentEmotion=buddy.current?.emotion||list[sequence%list.length];}refreshFrames()};
attach(buddy.host.querySelector('.tb-avatar'),'notice');
const tickle=buddy.tickle.bind(buddy);buddy.tickle=(now)=>{if([...document.querySelectorAll('dialog,[role=dialog],[role=alertdialog]')].some(d=>d.getClientRects().length>0))return false;const result=tickle(now);if(result){currentEmotion='laughing';refreshFrames()}return result};
export function notify(type,message,emotion){return buddy.show(type,message,EMOTIONS.includes(emotion)?emotion:null)}
window.toolyaNotice=notify;
window.addEventListener('toolya:notice',e=>{const d=e.detail;if(d&&typeof d.message==='string')notify(d.type,d.message,d.emotion)});
buddy.host.dataset.tool=tool;buddy.host.setAttribute('aria-label','Toolya · '+context.name);
if (!magazineFooterOnly && !/^\/dashboard(?:\/|$)/.test(location.pathname)) {
const badge=document.createElement('span');badge.className='toolya-context';badge.textContent=context.name;badge.setAttribute('aria-hidden','true');buddy.host.prepend(badge);
const idle=document.createElement('button');idle.type='button';idle.className='toolya-idle';idle.setAttribute('aria-label','Toolya · '+context.name);const idleImage=document.createElement('img');idleImage.alt='';idleImage.width=84;idleImage.height=84;idleImage.src=pixel;const idleLabel=document.createElement('span');idleLabel.textContent='Toolya · '+context.name;idle.append(idleImage,idleLabel);buddy.host.prepend(idle);attach(idleImage);idle.onclick=()=>{const keyboard=document.activeElement===idle;if(buddy.tickle()&&keyboard)buddy.host.querySelector('.tb-avatar').focus({preventScroll:true})};
}
function apply(){const p=read();buddy.setCharacter(['turquoise','purple'].includes(p.character)?p.character:'turquoise');buddy.setMotion(['off','calm','normal','lively'].includes(p.motion)?p.motion:'normal');buddy.setQuiet(p.quiet===true);buddy.setTips(p.tips!==false);buddy.setHidden(p.hidden===true);refreshFrames()}
apply();
const hasAppearanceSettings=Boolean(readUxRoute(location.pathname,TOOLS));
// Reuse each tool's settings surface, with a fallback on pages without one.
let fallbackDialog=null,fallbackTrigger=null,browserTranslationClickBound=false;
function bindBrowserTranslationSettings(){
 if(browserTranslationClickBound)return;
 browserTranslationClickBound=true;
 document.addEventListener('click',event=>{
  const trigger=event.target?.closest?.('#settingsBtn,#settingsButton,#openSettingsBtn,[data-settings-open],.b3-settings-trigger,.toolya-settings-trigger,.ty-tool-hero-settings,[aria-label="Einstellungen öffnen"],[aria-label="Open settings"],button[id*="setting" i],button[class*="setting" i],button[id*="einstellung" i],button[class*="einstellung" i]');
  if(!trigger)return;
  setTimeout(()=>{
   const modal=document.querySelector('#settingsModal,#settings-modal,#toolya-display-settings,[data-settings-dialog],.settings-modal');
   const surface=modal&&(modal.id==='toolya-display-settings'?modal:(modal.firstElementChild||modal));
   if(!surface)return;
   import('./i18n/browser-translation-help.mjs?v=20261208-settings').then(({mountBrowserTranslationSettings})=>mountBrowserTranslationSettings({document,surface,locale:platformLocale()}));
  },0);
 },true);
}
function mountSettings(){
 if(magazineFooterOnly)return;
 const modal=document.querySelector('#settingsModal,#settings-modal');
 let surface=modal&&(modal.firstElementChild||modal);
 if(!surface){
  if(!fallbackDialog){
   fallbackDialog=document.createElement('dialog');fallbackDialog.id='toolya-display-settings';fallbackDialog.className='toolya-settings-dialog';fallbackDialog.setAttribute('aria-labelledby','toolya-settings-title');
   const title=document.createElement('h2');title.id='toolya-settings-title';title.textContent=homeCopy('Einstellungen',"Settings");
   const close=document.createElement('button');close.type='button';close.textContent=homeCopy('Schließen',"Close");close.setAttribute('aria-label',homeCopy('Einstellungen schließen',"Close settings"));close.onclick=()=>fallbackDialog.close();fallbackDialog.append(title,close);document.body.append(fallbackDialog);
   // Use the owner page's real pre-rendered settings button instead of
   // inserting a second fallback trigger into its existing language controls.
   const estateTrigger=tool==='estate'?document.querySelector('[data-toolya-estate-hero] .ty-tool-hero-settings'):null;
   fallbackTrigger=estateTrigger||document.createElement('button');fallbackTrigger.type='button';
   if(!estateTrigger){fallbackTrigger.className='toolya-settings-trigger helferlein-gear';const gear=document.createElement('span');gear.className='helferlein-gear-symbol';gear.setAttribute('aria-hidden','true');gear.textContent='⚙';fallbackTrigger.append(gear);}
   fallbackTrigger.setAttribute('aria-label',homeCopy('Einstellungen öffnen',"Open settings"));fallbackTrigger.setAttribute('aria-haspopup','dialog');fallbackTrigger.setAttribute('aria-controls',fallbackDialog.id);fallbackTrigger.onclick=()=>fallbackDialog.showModal();fallbackTrigger.disabled=false;
   if(!estateTrigger){const header=document.querySelector('body[data-toolya-info] .ty-info-controls')||document.querySelector('.wishlist-header-controls,header .row,header,nav');
   if(header)header.append(fallbackTrigger);else (document.querySelector('main')||document.body).prepend(fallbackTrigger);}
  }
  surface=fallbackDialog;
 }
 if(hasAppearanceSettings&&!surface.querySelector('.toolya-appearance')){
  const appearance=document.createElement('details');appearance.className='ty-settings-group toolya-appearance';
  const summary=document.createElement('summary');summary.textContent=homeCopy('Darstellung','Appearance');
  const content=document.createElement('div');content.className='ty-settings-content';
  appearance.append(summary,content);
  const close=surface.querySelector('.b3-hub-settings-footer,.dashboard-settings-close,.wishlist-settings-footer,#cancelSettingsBtn');
  const closeContainer=close?.closest('.b3-hub-settings-footer,.dashboard-settings-close,.wishlist-settings-footer')||(close?.id==='cancelSettingsBtn'?close.parentElement:close);
  if(closeContainer)closeContainer.before(appearance);else surface.append(appearance);
 }
 // Only explicitly enrolled account pages may load the optional module.
 // Handover, beneficiary and print pages have a fixed network allowlist.
 if(document.documentElement.hasAttribute('data-toolya-pass') &&
    /^\/tools\/[a-z-]+\/(?:index\.html)?$/.test(location.pathname)){
  import('./premium.mjs').then(({mountPass,mountPassHint})=>{
   if(!surface.isConnected)return;
   mountPass(surface,tool,platformLocale);
   mountPassHint(document.querySelector('[data-premium-hint]'),tool,platformLocale);
  }).catch(()=>{/* Optional delivery must never interrupt the basic interface. */});
 }
 // The optional Ko-fi action is always the last setting, not part of the footer.
 let support=surface.querySelector('.ty-settings-kofi-button');
 if(!support){
  support=document.createElement('a');support.className='ty-settings-kofi-button';
  support.href='https://ko-fi.com/toolya';support.target='_blank';support.rel='noopener noreferrer';
  support.textContent=homeCopy('☕ Ko-fi ♥ Toolya unterstützen',"☕ Ko-fi ♥ Support Toolya");
  support.setAttribute('aria-label',homeCopy('Toolya freiwillig auf Ko-fi unterstützen (öffnet in neuem Tab)',"Support Toolya on Ko-fi (opens in a new tab)"));
 }
 if(surface.lastElementChild!==support)surface.append(support);
 for(const legacy of surface.querySelectorAll('a.b3-kofi-link[href="https://ko-fi.com/toolya"]'))legacy.remove();
 // Convert legacy controls before adding the independent installation section.
 if(tool!=='home')unifyToolSettings(modal||fallbackDialog);
 if(!surface.querySelector('.ty-pwa-settings')){
  const install=document.createElement('details');
  install.className='ty-settings-group ty-pwa-settings';
  install.innerHTML=`<summary>${homeCopy("App installieren","Install app")}</summary>
   <div class="ty-settings-content ty-pwa-content">
    <div class="ty-pwa-lead">
     <img class="ty-pwa-icon" src="/android-chrome-192x192.png" width="56" height="56" alt="" loading="lazy">
     <div class="ty-pwa-copy">
      <span class="ty-pwa-kicker">${homeCopy("TOOLYA FÜR DEIN GERÄT","TOOLYA FOR YOUR DEVICE")}</span>
      <h3>${homeCopy("Immer griffbereit","Always within reach")}</h3>
      <p>${homeCopy("Starte Toolya direkt vom Startbildschirm – ganz ohne App-Store.","Launch Toolya directly from your home screen, without an app store.")}</p>
     </div>
    </div>
    <button type="button" class="ty-pwa-action" data-toolya-install>
     <span aria-hidden="true">↧</span> ${homeCopy("App installieren","Install app")}
    </button>
    <p class="ty-pwa-status" data-toolya-install-status role="status" aria-live="polite" hidden></p>
    <p class="ty-pwa-footnote">${homeCopy("Kostenlos · Direkt über deinen Browser","Free · Right in your browser")}</p>
   </div>`;
  // Keep the new accordion inside settings, before the existing close controls.
  const closeControl=surface.querySelector('.b3-hub-settings-footer,.dashboard-settings-close,.wishlist-settings-footer,#cancelSettingsBtn');
  let anchor=closeControl;
  while(anchor&&anchor.parentElement!==surface)anchor=anchor.parentElement;
  surface.insertBefore(install,anchor||support);
  document.dispatchEvent(new Event('toolya:pwa-settings-mounted'));
 }
 measurementModule?.mountMeasurementSettings({document,window,surface,locale:platformLocale()});
 bindBrowserTranslationSettings();
 if(modal&&fallbackDialog){fallbackDialog.remove();if(fallbackTrigger.closest('[data-toolya-estate-hero]')){fallbackTrigger.setAttribute('aria-controls',modal.id);bindHeroSettings(fallbackTrigger);}else fallbackTrigger.remove();fallbackDialog=null;fallbackTrigger=null}
}
let measurementModule;
mountSettings();
if(!magazineFooterOnly&&['home','baking','car','pet-health','plants','meters'].includes(tool)){
 import('./measurement-units.mjs?v=20261209-2').then(module=>{measurementModule=module;mountSettings();module.mountMeasurementEntry({document,window,tool})}).catch(error=>console.error('Measurement settings unavailable',error));
}
window.addEventListener('storage',e=>{if(e.key===key||e.key===null)apply()});
function donations(){for(const brand of document.querySelectorAll('.brand,.b3-hub-logo,[data-toolya-brand],.b3-hub-logo-mark,.b3-brand-mark,.ty-footer-wordmark,.ty-tool-wordmark'))if(brand.getAttribute('translate')!=='no')brand.setAttribute('translate','no');for(const mark of document.querySelectorAll('.b3-hub-logo-mark,.b3-brand-mark')){if(mark.dataset.toolyaNav)continue;mark.dataset.toolyaNav='true';mark.classList.add('ty-nav-mascot');const img=document.createElement('img');img.alt='';img.src=pixel;img.width=40;img.height=40;mark.replaceChildren(img);attach(img);}for(const panel of document.querySelectorAll('.hl-alert-panel')){if(panel.dataset.toolyaDecorated)continue;panel.dataset.toolyaDecorated='true';const img=document.createElement('img');img.alt='';img.src=pixel;img.width=84;img.height=84;panel.prepend(img);const rec=attach(img,'dialog');rec.emotion=panel.querySelector('#hl-alert-message')?.textContent==='Gespeichert'?'proud':'concerned';}for(const img of document.querySelectorAll('.tb-dialog-avatar'))attach(img,'dialog');refreshFrames()}
const footerIconSprite=new URL('./footer-icons.svg',import.meta.url).href;
function footerIcon(name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('aria-hidden','true');
 svg.setAttribute('focusable','false');
 // Keep intrinsic dimensions safe before the asynchronously loaded footer CSS applies.
 // CSS still controls the larger Ko-fi stamp and the final responsive layout.
 svg.setAttribute('width','21');
 svg.setAttribute('height','21');
 const use=document.createElementNS(svg.namespaceURI,'use');
 use.setAttribute('href',footerIconSprite+'#'+name);
 svg.append(use);
 return svg;
}

function mountDonation(){
 const ticket=document.createElement('section');
 ticket.className='ty-kofi-banner';
 const title=document.createElement('h2');
 title.className='ty-kofi-title';
 title.textContent=homeCopy('Ein Kaffee für Toolya?','A coffee for Toolya?');
 const link=document.createElement('a');
 link.className='ty-kofi-action';
 link.href='https://ko-fi.com/toolya';
 link.target='_blank';
 link.rel='noopener noreferrer';
 const mascot=document.createElement('img');
 mascot.className='ty-kofi-button-mascot';
 mascot.alt='';
 mascot.width=32;
 mascot.height=32;
 mascot.src=pixel;
 const label=document.createElement('span');
 label.textContent=homeCopy('Auf Ko-fi unterstützen','Support on Ko-fi');
 link.append(mascot,label);

 const stamp=footerIcon('kofi');
 stamp.classList.add('ty-kofi-stamp');
 const copy=document.createElement('div');
 copy.className='ty-kofi-copy';
 copy.append(title,link);
 ticket.append(stamp,copy);
 attach(mascot,'outfit',context.role);
 return ticket;
}

const footerSocials=[
 ['YouTube','youtube','https://www.youtube.com/channel/UC3CQK0GX5YpAIA7cQYneAuQ'],
 ['Instagram','instagram','https://www.instagram.com/toolyaapp/','https://www.instagram.com/toolyaapp.en/'],
 ['Facebook','facebook','https://www.facebook.com/1438546129346167'],
 ['Pinterest','pinterest','https://www.pinterest.com/toolyaapp/'],
 ['TikTok','tiktok','https://www.tiktok.com/@toolya.free.online'],
 ['Bluesky','bluesky','https://bsky.app/profile/toolyaapp.bsky.social'],
 ['Threads','threads','https://www.threads.com/@toolyaapp'],
];

function mountFooterSocial(){
 const nav=document.createElement('nav');
 nav.className='ty-footer-social';
 nav.setAttribute('aria-labelledby','ty-footer-social-title');
 const title=document.createElement('h2');
 title.id='ty-footer-social-title';
 title.textContent=homeCopy('Toolya folgen','Follow Toolya');
 const items=document.createElement('ul');
 for(const [name,icon,de,en] of footerSocials){
  const item=document.createElement('li');
  const link=document.createElement('a');
  link.dataset.channel=icon;
  link.href=englishHome&&en?en:de;
  link.setAttribute('aria-label',name);
  link.title=name;
  link.append(footerIcon(icon));
  item.append(link);
  items.append(item);
 }
 nav.append(title,items);
 return nav;
}

let scheduled=false;const observer=new MutationObserver(()=>{if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;mountSettings();donations()})});if(!magazineFooterOnly){observer.observe(document.body,{childList:true,subtree:true});donations();}
document.addEventListener('invalid',e=>{if(e.target.validationMessage)notify('form-error',e.target.validationMessage)},true);
// A small public, data-free way to inspect every approved emotion and outfit.
export function previewEmotion(emotion){if(!EMOTIONS.includes(emotion))return false;return notify('tip',homeCopy('Toolya zeigt: ','Toolya shows: ')+emotion,emotion)}
export function previewOutfit(role){if(!Number.isInteger(role)||role<0||role>15)return false;const target=buddy.host.querySelector('.toolya-idle img');for(const r of frames)if(r.img===target)r.role=role;buddy.dismiss();refreshFrames();return true}

document.addEventListener('visibilitychange',()=>{buddy.host.toggleAttribute('data-page-hidden',document.hidden)});

/* Shared, mascot-aware Toolya footer for all platform pages. */
function mountFooter(){
 if(document.querySelector('.toolya-signature-footer'))return;
 const old=document.querySelector('footer.b3-footer') || (/\/(?:privacy|legal)\.html$/.test(location.pathname)?document.querySelector('body > footer:not(.toolya-support)'):null),support=document.querySelector('footer.toolya-support');
 const footer=document.createElement('footer');footer.className='toolya-signature-footer';footer.setAttribute('aria-label',homeCopy('Toolya Seitenabschluss',"Toolya footer"));
 const inner=document.createElement('div');inner.className='ty-footer-inner';
 const brand=document.createElement('div');brand.className='ty-footer-brand';
 const logo=document.createElement('a');logo.className='ty-footer-wordmark';logo.setAttribute('translate','no');logo.href=new URL(englishHome?'../../en/':'../../',import.meta.url).href;logo.setAttribute('aria-label',homeCopy('Toolya Startseite',"Toolya home"));logo.textContent='Toolya';
 
 brand.append(logo);const caption=document.createElement('small');caption.textContent='© '+new Date().getFullYear()+homeCopy(' Toolya · Dein smarter Tool-Begleiter',' Toolya · Your smart tool companion');brand.append(caption);
 const links=document.createElement('nav');links.className='ty-footer-links';links.setAttribute('aria-label',homeCopy('Footer-Navigation',"Footer navigation"));
 for(const [label,path] of (englishHome?[['Home','en/'],['Tools','en/#toolDiscovery'],['Privacy','en/privacy.html'],['Legal notice','en/legal.html']]:[['Startseite','index.html'],['Tools','index.html#toolDiscovery'],['Datenschutz','privacy.html'],['Impressum','legal.html']])){
  const a=document.createElement('a');a.href=new URL('../../'+path,import.meta.url).href;a.textContent=label;links.append(a);
 }
 const inside=document.createElement('a');inside.className='ty-footer-inside';inside.href=new URL(englishHome?'../../en/unplugged/':'../../hautnah/',import.meta.url).href;inside.textContent='Toolya Inside';links.append(inside);
 const top=document.createElement('button');top.className='ty-footer-top';top.type='button';top.textContent=homeCopy('↑ Nach oben',"↑ Back to top");top.addEventListener('click',()=>window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}));
 const contact=document.createElement('a');
 contact.href='mailto:info@toolya.app';
 contact.textContent=homeCopy('Kontakt','Contact');
 links.append(contact);
 // Magazine pages retain editorial links and the existing public follow anchor.
 if(magazineFooterOnly&&old){
  if(old.id)footer.id=old.id;
  for(const a of old.querySelectorAll('a[data-toolya-footer-extra]'))links.append(a);
 }
 const consentLink=document.getElementById('toolya-consent-settings');if(consentLink)links.append(consentLink);
 const feature=document.createElement('div');feature.className='ty-footer-feature';
 feature.append(brand,mountDonation(),mountFooterSocial());
 inner.append(links,top);footer.append(feature,inner);
 if(old)old.replaceWith(footer);else if(support)support.before(footer);else document.body.append(footer);
 if(support&&support!==old)support.remove();
 refreshFrames();
}
function mountFooterWhenReady(){
 if(!magazineFooterOnly){mountFooter();return;}
 // Preserve the existing editorial footer if a required stylesheet cannot load.
 Promise.all(magazineStyleLoads).then(results=>{if(results.every(Boolean))mountFooter()});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountFooterWhenReady,{once:true});else mountFooterWhenReady();




/* Thematic tool headers: retain original settings handlers and tool-specific navigation. */
function syncToolHeroMascot(){
 const hero=document.querySelector('.ty-tool-hero');if(!hero)return;
 const character=read().character==='purple'?'purple':'turquoise';
 hero.dataset.character=character;
}
function bindHeroSettings(trigger){
 trigger.onclick=()=>{const modal=document.querySelector('#settingsModal,#settings-modal')||fallbackDialog;const opener=document.querySelector('[aria-label="Einstellungen öffnen"]:not(.ty-tool-hero-settings),[aria-label="Open settings"]:not(.ty-tool-hero-settings)');if(opener)opener.click();else if(modal?.showModal)modal.showModal();else if(modal)modal.classList.remove('hidden');};
}
function createHeroMascot(){
 const img=document.createElement('img');img.className='ty-tool-hero-mascot';img.alt=homeCopy('Dein ausgewählter Toolya-Begleiter','Your selected Toolya companion');img.width=185;img.height=190;img.src=pixel;img.decoding='async';img.setAttribute('role','button');img.setAttribute('tabindex','0');img.setAttribute('aria-label',homeCopy('Toolya-Maskottchen kitzeln','Tickle Toolya mascot'));img.addEventListener('click',()=>buddy.tickle());img.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&!e.repeat){e.preventDefault();if(buddy.tickle())buddy.host.querySelector('.tb-avatar')?.focus({preventScroll:true});}});
 return img;
}
// The owner page has its real title and initial header in HTML so login is
// usable before this module arrives. Enhance the existing nodes in place.
function enhanceEstateHero(hero){
 if(hero.dataset.toolyaHeroEnhanced)return;
 const trigger=hero.querySelector('.ty-tool-hero-settings');
 const slot=hero.querySelector('[data-toolya-estate-avatar-slot]');
 const logo=hero.querySelector('.ty-tool-wordmark');
 if(!trigger||!slot||!logo)return;
 hero.setAttribute('aria-label',homeCopy('Toolya Themen-Header','Toolya tool header'));
 logo.href=new URL(englishHome?'../../en/':'../../',import.meta.url).href;
 logo.setAttribute('aria-label',homeCopy('Toolya Startseite','Toolya home'));
 trigger.setAttribute('aria-label',homeCopy('Einstellungen öffnen','Open settings'));
 bindHeroSettings(trigger);trigger.disabled=false;
 const greeting=hero.querySelector('[data-toolya-default-greeting]');if(greeting)greeting.textContent=context.greeting;
 const img=createHeroMascot();slot.replaceWith(img);attach(img,'outfit',context.role);
 hero.dataset.toolyaHeroEnhanced='true';
 refreshFrames();
 document.dispatchEvent(new Event('toolya:tool-hero-ready'));
}
function mountToolHero(){
 if(tool==='home'||(!TOOLS[tool]&&!draftContext))return;
 const existing=document.querySelector('.ty-tool-hero');
 if(existing){if(tool==='estate'&&existing.hasAttribute('data-toolya-estate-hero'))enhanceEstateHero(existing);return;}
 const old=document.querySelector('header.b3-header,header.wishlist-header,header');
 if(!old)return;
 const heading=old.querySelector('h1');
 const title=heading?.textContent?.trim()||document.title.split('|')[0].trim();
 const descriptionSource=old.querySelector('.b3-tool-title p');
 const description=descriptionSource?.textContent?.trim()||context.greeting;
 const icon=old.querySelector('.b3-tool-icon')?.textContent?.trim()||'';
 const hero=document.createElement('section');hero.className='ty-tool-hero';hero.dataset.tool=tool;hero.setAttribute('aria-label',homeCopy('Toolya Themen-Header','Toolya tool header'));
 const inner=document.createElement('div');inner.className='ty-tool-hero-inner';
 const copy=document.createElement('div');copy.className='ty-tool-hero-copy';
 const top=document.createElement('div');top.className='ty-tool-hero-top';
 const logo=document.createElement('a');logo.className='ty-tool-wordmark';logo.setAttribute('translate','no');logo.href=new URL(englishHome?'../../en/':'../../',import.meta.url).href;logo.setAttribute('aria-label',homeCopy('Toolya Startseite',"Toolya home"));
 const mark=document.createElement('span');mark.className='b3-hub-logo-mark';mark.textContent='✳';mark.setAttribute('aria-hidden','true');logo.append(mark,document.createTextNode(' Toolya'));
 const actions=document.createElement('div');actions.className='ty-tool-hero-actions';
 const account=old.querySelector('#userInfo.b3-auth-status');
 if(account){actions.append(account);hero.dataset.hasAccount='true';}
 const originalSettings=old.querySelector('.b3-settings-trigger,[aria-label="Einstellungen öffnen"],[aria-label="Open settings"]');
 if(originalSettings){
  // Preserve each tool's existing settings handler and modal; only normalize its icon.
  if(!originalSettings.querySelector('.helferlein-gear-symbol,.ty-tool-hero-settings-symbol')){
   const icon=document.createElement('span');icon.className='ty-tool-hero-settings-symbol';icon.setAttribute('aria-hidden','true');icon.textContent='⚙';
   // Move existing content rather than discarding nested controls/listeners.
   // The button keeps its original click handler and accessibility attributes.
   if(originalSettings.textContent.trim()==='⚙' || !originalSettings.children.length){
    originalSettings.replaceChildren(icon);
   }else{
    while(originalSettings.firstChild)icon.append(originalSettings.firstChild);
    originalSettings.append(icon);
   }
  }
  actions.append(originalSettings);
 }
 else {
  const trigger=document.createElement('button');trigger.type='button';trigger.className='ty-tool-hero-settings';trigger.setAttribute('aria-label',homeCopy('Einstellungen öffnen',"Open settings"));
  const icon=document.createElement('span');icon.className='ty-tool-hero-settings-symbol';icon.setAttribute('aria-hidden','true');icon.textContent='⚙';trigger.append(icon);
  bindHeroSettings(trigger);
  actions.append(trigger);
 }
 top.append(logo,actions);
 const h=document.createElement('h1');const symbol=document.createElement('span');symbol.className='ty-tool-hero-icon';symbol.textContent=icon;symbol.setAttribute('aria-hidden','true');h.append(symbol,document.createTextNode(title));
 const p=document.createElement('p');p.textContent=description;
 if(tool==='wishes'&&descriptionSource?.hasAttribute('data-wishes-copy'))p.setAttribute('data-wish-owned-copy','');
 if((tool==='wishes'||tool==='estate')&&!descriptionSource?.textContent?.trim())p.setAttribute('data-toolya-default-greeting','');
 copy.append(top,h,p);
 const img=createHeroMascot();
 inner.append(copy,img);attach(img,'outfit',context.role);hero.append(inner);
 // Keep the original localized heading in place until the header is ready.
 const pageHeading=document.querySelector('main > .hero > h1[data-toolya-hero-heading]');
 if(pageHeading)h.replaceWith(pageHeading);
 old.before(hero);
 if(old.matches('.b3-header')){old.classList.add('ty-tool-original-header');heading?.setAttribute('aria-hidden','true');}
 else {if(heading){heading.hidden=true;}const oldBack=old.previousElementSibling;if(oldBack?.tagName==='A'&&oldBack.getAttribute('href')?.includes('index.html'))oldBack.hidden=true;}
 refreshFrames();
 document.dispatchEvent(new Event('toolya:tool-hero-ready'));
}
function finalizeToolSettingsAndHeader(){
 if(magazineFooterOnly)return;
 // Some tool dialogs are inserted after the first settings pass.
 // Normalize against the final DOM tree and keep the conversion idempotent.
 if(tool!=='home')unifyToolSettings(document.querySelector('#settingsModal,#settings-modal')||fallbackDialog);
 mountToolHero();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',finalizeToolSettingsAndHeader,{once:true});else finalizeToolSettingsAndHeader();
window.addEventListener('storage',e=>{if(e.key===key||e.key===null)refreshFrames()});

// Refresh only platform-owned presentation nodes; never replace forms, inputs or user content.
const platformCopy=Object.freeze({"Darstellung":"Appearance","Einstellungen":"Settings","Schließen":"Close","Einstellungen schließen":"Close settings","Einstellungen öffnen":"Open settings","☕ Ko-fi ♥ Toolya unterstützen":"☕ Ko-fi ♥ Support Toolya","Toolya freiwillig auf Ko-fi unterstützen (öffnet in neuem Tab)":"Support Toolya on Ko-fi (opens in a new tab)","App installieren":"Install app","TOOLYA FÜR DEIN GERÄT":"TOOLYA FOR YOUR DEVICE","Immer griffbereit":"Always within reach","Starte Toolya direkt vom Startbildschirm – ganz ohne App-Store.":"Launch Toolya directly from your home screen, without an app store.","Kostenlos · Direkt über deinen Browser":"Free · Right in your browser","Ein Kaffee für Toolya?":"A coffee for Toolya?","Auf Ko-fi unterstützen":"Support on Ko-fi","Toolya folgen":"Follow Toolya","Kontakt":"Contact","Toolya zeigt: ":"Toolya shows: ","Toolya Seitenabschluss":"Toolya footer","Toolya Startseite":"Toolya home"," Toolya · Dein smarter Tool-Begleiter":" Toolya · Your smart tool companion","Footer-Navigation":"Footer navigation","↑ Nach oben":"↑ Back to top","Toolya Themen-Header":"Toolya tool header","Dein ausgewählter Toolya-Begleiter":"Your selected Toolya companion","Toolya-Maskottchen kitzeln":"Tickle Toolya mascot"});
const platformReverse=Object.freeze(Object.fromEntries(Object.entries(platformCopy).map(([de,en])=>[en,de])));
function refreshPlatformLanguage(){
 const next=platformLocale()==='en';
 if(next===englishHome)return;
 englishHome=next;mountSettings();localizeContext();buddy.setLocale(next?'en':'de');
 const defaultGreeting=document.querySelector('.ty-tool-hero-copy > p[data-toolya-default-greeting]');
 if(defaultGreeting)defaultGreeting.textContent=context.greeting;
 const table=next?platformCopy:platformReverse;
 const translate=value=>Object.hasOwn(table,value)?table[value]:value;
 const roots=document.querySelectorAll('.toolya-appearance,.ty-pwa-settings,.ty-settings-kofi-button,.toolya-signature-footer,#toolya-display-settings,.toolya-settings-trigger,.ty-tool-wordmark,.ty-tool-hero-settings,.ty-tool-hero-mascot,.ty-tool-hero');
 for(const root of roots){
  const nodes=root.matches('.ty-tool-hero')?[root]:[root,...root.querySelectorAll('*')];
  for(const node of nodes){
   if(node.matches('[data-toolya-install-status],input,textarea,script,style'))continue;
   for(const attr of ['aria-label','title','alt'])if(node.hasAttribute(attr)){const old=node.getAttribute(attr),copy=translate(old);if(old!==copy)node.setAttribute(attr,copy)}
   for(const child of node.childNodes){if(child.nodeType!==3)continue;const old=child.nodeValue;const trimmed=old.trim();const copy=translate(trimmed);if(copy!==trimmed)child.nodeValue=old.replace(trimmed,copy)}
  }
 }
 const label='Toolya · '+context.name;buddy.host.setAttribute('aria-label',label);
 const badge=buddy.host.querySelector('.toolya-context');if(badge)badge.textContent=context.name;
 const idle=buddy.host.querySelector('.toolya-idle');if(idle){idle.setAttribute('aria-label',label);const text=idle.querySelector(':scope > span:not(.ty-sprite-wrap)');if(text)text.textContent=label}
 for(const logo of document.querySelectorAll('.ty-footer-wordmark,.ty-tool-wordmark'))logo.href=new URL(next?'../../en/':'../../',import.meta.url).href;
 const links=document.querySelector('.ty-footer-links');if(links){const labels=next?[['Home','en/'],['Tools','en/#toolDiscovery'],['Privacy','en/privacy.html'],['Legal notice','en/legal.html']]:[['Startseite','index.html'],['Tools','index.html#toolDiscovery'],['Datenschutz','privacy.html'],['Impressum','legal.html']];[...links.querySelectorAll('a')].filter(a=>a.id!=='toolya-consent-settings').slice(0,4).forEach((a,i)=>{a.textContent=labels[i][0];a.href=new URL('../../'+labels[i][1],import.meta.url).href})}
 const inside=document.querySelector('.ty-footer-inside');if(inside)inside.href=new URL(next?'../../en/unplugged/':'../../hautnah/',import.meta.url).href;
 const caption=document.querySelector('.ty-footer-brand small');if(caption)caption.textContent='© '+new Date().getFullYear()+homeCopy(' Toolya · Dein smarter Tool-Begleiter',' Toolya · Your smart tool companion');
 const instagram=document.querySelector('.ty-footer-social [data-channel="instagram"]');
 if(instagram){const profile=footerSocials.find(([,icon])=>icon==='instagram');instagram.href=profile[next?3:2]}
 document.dispatchEvent(new Event('toolya:pwa-settings-mounted'));
}
for(const event of ['toolya:locale-change','toolya:wishes-locale-change','toolya:estate-locale-change','toolya:dashboard-locale-change','toolya:admin-locale-change'])document.addEventListener(event,refreshPlatformLanguage);
refreshPlatformLanguage();

// Run after legacy page initializers; the existing settings opener remains authoritative.
const mountCobaltUx=()=>setTimeout(()=>mountUxShell({locale:platformLocale,tools:TOOLS}),0);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountCobaltUx,{once:true});else mountCobaltUx();
