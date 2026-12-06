/* Reversible dashboard interface display. Never touches forms, user-authored
   task/shopping content, account sessions, saved keys, or selected mascots. */
import {dashboardText,dashboardLocale} from './dashboard-copy.mjs';
import {applyDashboardPageLocale} from './dashboard-dom.mjs';
import {initializeToolyaI18next} from './i18next-singleton.mjs';
import {createToolyaI18nextAdapter} from './i18next-runtime-adapter.mjs';
import {persistAppLocale} from './locale.mjs';
import {requestedGeneratedSurfaceLocale,applyGeneratedSurfaceLabels,restoreGeneratedSurfaceLabels} from './generated-app-surfaces.mjs';
const dynamicSelectors=['#userInfo','#cloudStatus','#loginMessage','#loginSubmit','#sync-status','#sync-detail','#shopping-status','#watering-connect-status','#notice'];
function mount(){
 const runtime=initializeToolyaI18next(globalThis.i18next);
 const adapter=runtime?createToolyaI18nextAdapter(runtime):null;
 const translate=(value,lang)=>{
  if(lang==='en'&&adapter){
   const result=adapter.translateExact('en','dashboard',value);
   if(result!==value)return result;
  }
  return dashboardText(value,lang);
 };
 const nav=document.querySelector('.b3-hub-nav');
 if(!nav||document.querySelector('.ty-dashboard-locale'))return;
 const group=document.createElement('span');
 group.className='ty-dashboard-locale';
 group.setAttribute('role','group');
 group.setAttribute('aria-label','Sprache wählen');
 const buttons=['de','en'].map(lang=>{
  const b=document.createElement('button');b.type='button';b.lang=lang;b.textContent=lang.toUpperCase();
  b.dataset.dashboardLocale=lang;b.addEventListener('click',()=>apply(lang,true));group.append(b);return b;
 });
 nav.append(group);
 const guide=document.querySelector('a[href="/toolya-dashboard/"]');
 const nodes=dynamicSelectors.map(s=>document.querySelector(s)).filter(Boolean);
 const [de,en]=buttons;
 const statusSources=new WeakMap();
 function translateDynamic(){
  const lang=dashboardLocale();
  for(const el of nodes){
   if(el.children.length)continue;
   const txt=el.textContent;
   const previous=statusSources.get(el),source=previous?.rendered===txt?previous.source:txt;
   const translated=translate(source,lang);
   statusSources.set(el,{source,rendered:translated});
   if(txt!==translated)el.textContent=translated;
   for(const attr of ['aria-label','title'])if(el.hasAttribute(attr)){
    const old=el.getAttribute(attr),next=translate(old,lang);
    if(old!==next)el.setAttribute(attr,next);
   }
  }
 }
 let generatedEpoch=0;
 function apply(lang,persist){
  generatedEpoch++;
  restoreGeneratedSurfaceLabels(document,'dashboard');
  globalThis.__toolyaDashboardLocale=lang;
  if(persist)persistAppLocale(lang);
  applyDashboardPageLocale(document,lang,translate);
  // Primary interface language; mixed-language content remains subject to audit.
  document.documentElement.lang=lang;
  document.documentElement.dataset.dashboardLocale=lang;
  group.setAttribute('aria-label',lang==='en'?'Choose language':'Sprache wählen');
  group.setAttribute('aria-label',lang==='en'?'Choose interface language':'Sprache der Oberfläche wählen');
  for(const b of group.querySelectorAll('button')){
   const target=b.dataset.dashboardLocale;
   b.setAttribute('aria-pressed',String(target===lang));
   const label=target==='de'?(lang==='en'?'Switch to German':'Deutsch auswählen'):(lang==='en'?'English selected':'Englisch auswählen');
   b.lang=lang;b.setAttribute('aria-label',label);b.setAttribute('title',label);
  }
  if(guide){
   guide.href=lang==='en'?'/en/toolya-dashboard/':'/toolya-dashboard/';
   guide.lang=lang;
  }
  document.title=lang==='en'?'My dashboard | Toolya':'Mein Dashboard | Toolya';
  translateDynamic();
  document.dispatchEvent(new Event('toolya:dashboard-locale-change'));
 }
 if(typeof MutationObserver==='function'){
  const observer=new MutationObserver(translateDynamic);
  for(const el of nodes)observer.observe(el,{characterData:true,childList:true,subtree:true});
 }
 // Future approved label-only overlay on actual calendar controls. It
 // never changes the legacy app locale or persists an incomplete language.
 apply(dashboardLocale(),false);
 const generated=requestedGeneratedSurfaceLocale(globalThis,'dashboard');
 if(generated&&adapter){
  const epoch=generatedEpoch;
  adapter.prepareGeneratedLocale(generated).then(ok=>{
   if(ok&&epoch===generatedEpoch)
    applyGeneratedSurfaceLabels(document,'dashboard',generated,adapter.translateGeneratedLabel);
  }).catch(()=>{});
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
