/** Scoped label overlay on the original tools. Existing DE/EN locale, storage,
 * authentication, data, and business logic remain untouched.
 * Only explicit source markers and reviewed literal dynamic call sites.
 */
import {generatedToolBindings,generatedToolDynamicEntries,GENERATED_TOOL_SLUGS} from './generated-tool-sources.mjs';
import {GENERATED_APP_RELEASES} from './generated-app-releases.mjs';
import {generatedAppRelease,fetchVerifiedGeneratedAppResources,loadGeneratedAppResources,generatedAppExact} from './generated-app-loader.mjs';
const excluded='[data-user-content],[data-private],[data-secret],[data-key],[contenteditable],input,textarea,select,option,script,style,[role="status"],[role="alert"],[aria-live],.estate-entry,.vault-record,.entry,.person,[data-profile-card],.wishlist-result,.profile-card,.gift-card,#read-entries,#estate-history,#userInfo,#cloudStatus,#loginMessage';
const safeTag=/^(?:A|BUTTON|H[1-6]|LABEL|P|SMALL|SPAN|STRONG|SUMMARY)$/i;
const originals=new WeakMap();
const safeText=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=500&&!/[<>{}\u0000-\u001f\u007f]/u.test(x);
const escapeText=x=>x.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
export function toolSurfaceLocale(scope,tool,manifest=GENERATED_APP_RELEASES){
 if(!GENERATED_TOOL_SLUGS.includes(tool))return null;
 const pathname=scope.location?.pathname;
 const canonical='/tools/'+tool+'/'+(tool==='wishes'?'public.html':'index.html');
 if(pathname!==canonical&&(tool==='wishes'||pathname!=='/tools/'+tool+'/'))return null;
 let locale;try{locale=new URLSearchParams(scope.location.search).get('lang')}catch{return null;}
 const record=generatedAppRelease(locale,manifest);
 return record?.surfaceReviews?.['tool_'+tool]===true?locale:null;
}
/** Collect a complete explicit batch. A changed/missing/duplicate binding
 * blocks the overlay rather than writing into unrelated dynamic text.
 */
export function generatedToolBindingElements(doc,binding){
 if(binding.legacyMarker)return [...doc.querySelectorAll(binding.selector)].filter(e=>e.getAttribute('data-tool-en')===binding.referenceEn);
 return [...doc.querySelectorAll('[data-i18n-generated-tool], [data-tool-en]')].filter(e=>e.getAttribute('data-i18n-generated-tool')===binding.source);
}
export function applyGeneratedToolLabels(doc,tool,locale,lookup){
 const bindings=generatedToolBindings(tool);
 if(!bindings.length||typeof lookup!=='function')return 0;
 const edits=[];
 for(const binding of bindings){
  const marked=generatedToolBindingElements(doc,binding);
  if(marked.length!==1)return 0;
  const el=marked[0];
  if(!el.matches(binding.selector)||!safeTag.test(el.tagName)||el.children.length||el.closest(excluded))return 0;
  const old=el.textContent,prev=originals.get(el);
  if(old.trim()!==binding.source&&old.trim()!==binding.referenceEn&&old!==prev?.rendered)return 0;
  const value=lookup(locale,'tool_'+tool,binding.source);
  if(!safeText(value)||value===binding.source)return 0;
  const rendered=old.match(/^\s*/)[0]+value+old.match(/\s*$/)[0];
  edits.push({el,old,rendered,prev});
 }
 for(const {el,old,rendered,prev} of edits){
  originals.set(el,{original:prev?.original??old,lang:prev?prev.lang:el.getAttribute('lang'),rendered});
  el.textContent=rendered;el.setAttribute('lang',locale);
 }
 return edits.length;
}
export function restoreGeneratedToolLabels(doc){
 for(const el of doc.querySelectorAll('[data-i18n-generated-tool]')){
  const prev=originals.get(el);if(!prev)continue;
  if(el.textContent===prev.rendered){el.textContent=prev.original;if(prev.lang===null)el.removeAttribute('lang');else el.setAttribute('lang',prev.lang);}
  originals.delete(el);
 }
}
/** Only explicit, source-literal dynamic renderer call sites may use this.
 * Returns HTML-escaped text or null; no free-form user or server text.
 */
export function generatedToolHtmlLabel(tool,locale,key,lookup){
 if(!generatedToolDynamicEntries(tool).some(r=>r.source===key))return null;
 const value=lookup(locale,'tool_'+tool,key);
 return safeText(value)&&value!==key?escapeText(value):null;
}
export function startGeneratedToolSurface({doc,scope=globalThis,tool,instance=null,manifest=GENERATED_APP_RELEASES,options={}}){
 const locale=toolSurfaceLocale(scope,tool,manifest);
 if(!locale)return ()=>{};
 let cancelled=false,owned=null;
 const stop=()=>{
  cancelled=true;
  if(owned&&scope.toolyaGeneratedToolHtmlLabel===owned)delete scope.toolyaGeneratedToolHtmlLabel;
  restoreGeneratedToolLabels(doc);
 };
 (async()=>{
  let lookup;
  if(instance){
   if(!await loadGeneratedAppResources(instance,locale,{...options,manifest}))return;
   lookup=(l,n,k)=>generatedAppExact(instance,l,n,k);
  }else{
   // Estate and Wishes have no i18next runtime; reuse verified static bytes.
   const resources=await fetchVerifiedGeneratedAppResources(locale,{...options,manifest});
   if(!resources)return;
   lookup=(_l,n,k)=>resources[n]?.[k];
  }
  if(cancelled||toolSurfaceLocale(scope,tool,manifest)!==locale)return;
  if(applyGeneratedToolLabels(doc,tool,locale,lookup)!==generatedToolBindings(tool).length)return;
  owned=(requestedTool,key)=>requestedTool===tool?generatedToolHtmlLabel(tool,locale,key,lookup):null;
  scope.toolyaGeneratedToolHtmlLabel=owned;
  // Existing app renderers opt in to this event. Do not emit a locale change,
  // change authentication, or claim a complete translated tool.
  doc.dispatchEvent(new doc.defaultView.Event('toolya:generated-labels-ready'));
 })().catch(stop);
 return stop;
}
