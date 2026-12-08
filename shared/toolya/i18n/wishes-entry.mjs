import {wishesText} from './wishes-copy.mjs?v=20261208-auth-gate';
import {applyWishLocale} from './wishes-dom.mjs?v=20261128-directory';
import {readAppLocale,persistAppLocale} from './locale.mjs';
import {mountBrowserTranslationHelp} from './browser-translation-help.mjs';
function storedLocale(){return readAppLocale()}
function mount(){
 if(document.querySelector('.ty-wishes-language'))return;
 const header=document.querySelector('body > header')||document.body;
 const nav=document.createElement('nav');nav.className='ty-wishes-language';
 nav.setAttribute('aria-label','Language / Sprachauswahl');
 const initialTitle=document.title;
 let active=storedLocale();
 let browserTranslationHelp=null;
 const publicDirectory=document.body.classList.contains('wishlist-redesign');
 const explicitLocale=new URLSearchParams(location.search).get('lang');
 // Only fixed, app-owned message containers. Content cards, private notes and
 // account identifiers must not be modified by the status translator.
 const statusSelectors=["#homeSettingsStatus","#homeLayoutStatus","#homeCompareStatus","#homeBackupStatus","#homeCheckpointViewStatus","#homeCheckpointFavoriteStatus","#homeCheckpointStatus","#homeCheckpointCompareStatus","#homeHistoryStatus","#homeGiftStatus","#bulkStatus","#bulkProgressText",'#listsStatus','#listWishCount','#editListFeedback','#status','#count','#taskStatus','#checklistStatus','#rolloverStatus',
  '#giftStatus','#filterStatus','#productSearchStatus','#searchStatus','#detailStatus',
  '#profileStatus','#settingsAuthMessage','#settingsAccountStatus','#settingsStatus','#cloudStatus','#loginMessage',
  '#notice','#reactionStatus','#actionStatus','#budgetSaveFeedback','#giftFormFeedback',
  '#taskActionStatus','#closingStatus','#reviewStatus','#wishExtrasImportFeedback','#wishExtrasCloudFeedback','#backupPreviewStatus','#peopleSearchCount','#profileFeedInfo','#giftFinderStatus','#wishSaveFeedback','#wishlistAuthStatus','#feedCount','#hiddenWishInfo','#hiddenProfileInfo','#exportProgress','[data-wish-runtime-status]'];
 // Do not select progress bars, counters, wish cards, user descriptions or
 // account identity fields. Status translations must be exact/prefix matched.
 const statusSources=new WeakMap();
 function translateLiveStatuses(){
  for(const selector of statusSelectors){
   for(const node of document.querySelectorAll(selector)){
    if(node.children.length||node.isContentEditable)continue;
    const before=node.textContent,previous=statusSources.get(node),source=previous?.rendered===before?previous.source:before,after=wishesText(source,active);
    statusSources.set(node,{source,rendered:after});
    if(before!==after)node.textContent=after;
   }
  }
 }
 let scheduled=false;
 function updateVisibleCopy(){
  scheduled=false;
  applyWishLocale(document,active);
  translateLiveStatuses();
 }
 function scheduleUpdate(){
  if(scheduled)return;
  scheduled=true;
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(updateVisibleCopy);
  else queueMicrotask(updateVisibleCopy);
 }
 if(typeof MutationObserver==='function'){
  const observer=new MutationObserver(scheduleUpdate);
  observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','title','placeholder']});
 }

 for(const lang of ['de','en']){
  const button=document.createElement('button');button.type='button';button.lang=lang;button.textContent=lang.toUpperCase();
  button.dataset.wishesLocale=lang;
  button.addEventListener('click',()=>apply(lang,true));nav.append(button);
 }
 // Legacy Wishes replaces the old header with a shared shell. Its original
 // header is display:none, so putting the locale controls inside it makes
 // the actual DE/EN buttons inaccessible (including to keyboard users).
 if(document.body.classList.contains('wishlist-redesign')){
  const place=()=>{const actions=document.querySelector('.ty-tool-hero-actions');if(actions){if(nav.parentElement!==actions)actions.prepend(nav);}else if(nav.parentElement!==document.body)header.before(nav);if(browserTranslationHelp?.element&&browserTranslationHelp.element.previousElementSibling!==nav)nav.after(browserTranslationHelp.element);};
  place();document.addEventListener('toolya:tool-hero-ready',place);
 }
 else if(header.matches('body[data-toolya-legacy-wishes] > header'))header.after(nav);
 else{header.append(nav)}
 browserTranslationHelp=mountBrowserTranslationHelp({document,anchor:nav,locale:active});
 function apply(lang,persist){
  active=lang;globalThis.__toolyaWishesLocale=lang;
  if(persist)persistAppLocale(lang);
  updateVisibleCopy();
  const translatedTitle=wishesText(initialTitle,'en');
  const userTitle=document.querySelector('#title[data-user-content],#name[data-user-content]');
  if(userTitle)document.title=userTitle.textContent+' · Toolya Wishes';
  else document.title=lang==='de'?initialTitle:
   translatedTitle!==initialTitle?translatedTitle:
   wishesText(initialTitle.replace(' · Toolya Wishes',''),'en')+' · Toolya Wishes';
  document.documentElement.lang=lang;
  browserTranslationHelp?.setLocale(lang);
  nav.setAttribute('aria-label',lang==='en'?'Choose interface language':'Sprache der Oberfläche wählen');
  for(const b of nav.querySelectorAll('button')){
   const target=b.dataset.wishesLocale;
   b.setAttribute('aria-pressed',String(target===lang));
   const label=target==='de'?(lang==='en'?'Switch to German':'Deutsch auswählen'):(lang==='en'?'English selected':'Englisch auswählen');
   b.lang=lang;b.setAttribute('aria-label',label);b.setAttribute('title',label);
  }
  document.dispatchEvent(new Event('toolya:wishes-locale-change'));
 }
 for(const type of ['alert','confirm','prompt']){
  const original=globalThis[type];if(typeof original!=='function')continue;
  const native=original.bind(globalThis);
  globalThis[type]=(message,...args)=>native(wishesText(message,active),...args);
 }
 apply(active,publicDirectory&&['de','en'].includes(explicitLocale));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});
else mount();
