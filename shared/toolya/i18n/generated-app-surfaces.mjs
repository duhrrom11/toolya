/** Existing surface call sites may use generated labels only after an explicit
 * scoped release and byte/source-hash verification. Never translate live content.
 * This is a fixed-label bridge, not a complete application language switch.
 */
import {generatedAppSourceEntries} from './generated-app-contract.mjs';
import {generatedAppRelease} from './generated-app-loader.mjs';
const definitions=Object.freeze({
 marketing:{text:'data-i18n-marketing'},
 dashboard:{text:'data-i18n-generated-dashboard',aria:'data-i18n-generated-dashboard-aria'}
});
const privateAncestor='[data-user-content],[data-private],[contenteditable],form,input,textarea,select,script,style,[role="status"],[role="alert"],[aria-live],#userInfo,#cloudStatus,#loginMessage,#calendar-grid,#calendar-agenda,#tasks,#reminders,#shopping-items,#favorites,#recent';
const history=new WeakMap();
export function requestedGeneratedSurfaceLocale(scope,namespace,manifest){
 if(!Object.hasOwn(definitions,namespace))return null;
 let locale;
 try{locale=new URLSearchParams(scope.location.search).get('lang')}catch{return null;}
 const record=generatedAppRelease(locale,manifest);
 return record?.surfaceReviews?.[namespace]===true?locale:null;
}
/** Collect explicit source keys, not arbitrary DOM text. Preserve existing
 * markup, attributes, and application/user data; no partially applied batch.
 */
export function applyGeneratedSurfaceLabels(doc,namespace,locale,lookup){
 const defs=definitions[namespace];
 if(!defs||typeof lookup!=='function')return 0;
 const known=new Map(generatedAppSourceEntries().filter(r=>r.namespace===namespace).map(r=>[r.key,r]));
 const edits=[];
 for(const [kind,attribute] of Object.entries(defs)){
  for(const el of doc.querySelectorAll('['+attribute+']')){
   const key=el.getAttribute(attribute),row=known.get(key);
   if(!row||el.closest(privateAncestor))continue;
   if(kind==='text'&&el.children.length)continue;
   const previous=history.get(el),current=kind==='aria'?el.getAttribute('aria-label'):el.textContent;
   // Do not overwrite any changed value or translate a merely coincidental
   // user string; only predeclared static source/English/our own prior value.
   if(current!==row.source&&current!==row.referenceEn&&current!==previous?.rendered)continue;
   const next=lookup(locale,namespace,key);
   if(typeof next!=='string'||!next.trim()||next===key||next.length>500||/[<>{}\u0000-\u001f]/u.test(next))return 0;
   edits.push({el,kind,current,next,previous});
  }
 }
 for(const {el,kind,current,next,previous} of edits){
  history.set(el,{kind,original:previous?.original??current,originalLang:previous?previous.originalLang:el.getAttribute('lang'),rendered:next});
  if(kind==='aria')el.setAttribute('aria-label',next);else el.textContent=next;
  el.setAttribute('lang',locale);
 }
 return edits.length;
}
export function restoreGeneratedSurfaceLabels(doc,namespace){
 const defs=definitions[namespace];if(!defs)return;
 for(const attribute of Object.values(defs))for(const el of doc.querySelectorAll('['+attribute+']')){
  const entry=history.get(el);if(!entry)continue;
  const current=entry.kind==='aria'?el.getAttribute('aria-label'):el.textContent;
  if(current===entry.rendered){
   if(entry.kind==='aria')el.setAttribute('aria-label',entry.original);else el.textContent=entry.original;
   if(entry.originalLang===null)el.removeAttribute('lang');else el.setAttribute('lang',entry.originalLang);
  }
  history.delete(el);
 }
}
