import {PUBLIC_LANGUAGE_RELEASES} from './public-language-releases.mjs';
import {APP_LOCALE_KEY} from './locale.mjs';

const CODE=/^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/;
const KEY=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HASH=/^[a-f0-9]{64}$/;
function canonical(path){
 if(typeof path!=='string'||!path.startsWith('/')||path.includes('//')||path.includes('?')||path.includes('#')||path.includes('\\'))return null;
 const normalized=path.endsWith('/index.html')?path.slice(0,-10):path;
 return /^\/(?:[a-z0-9-]+\/)*$/.test(normalized)?normalized:null;
}
function variants(record){
 if(!KEY.test(record?.key||'')||!Array.isArray(record.variants))return [];
 const seen=new Set(['de','en']);
 return record.variants.filter(v=>{
  if(!v||!CODE.test(v.locale||'')||seen.has(v.locale)||v.path!==`/translated/${v.locale}/${record.key}/`||
     v.approved!==true||v.complete!==true||v.semanticReview!==true||v.mobileReview!==true||v.privacyReview!==true||
     !HASH.test(v.sourceSha256||'')||!HASH.test(v.outputSha256||''))return false;
  seen.add(v.locale);return true;
 });
}
export function publicLanguageChoices(path, manifest=PUBLIC_LANGUAGE_RELEASES){
 const current=canonical(path);
 if(!current||!Array.isArray(manifest))return [];
 for(const rec of manifest){
  const valid=variants(rec);
  const de=canonical(rec.de),en=canonical(rec.en);
  if(!de||!en||de===en||de.startsWith('/tools/')||de.startsWith('/dashboard/')||en.startsWith('/tools/'))continue;
  const choices=[{locale:'de',path:de},{locale:'en',path:en},...valid.map(v=>({locale:v.locale,path:v.path}))];
  const active=choices.find(v=>v.path===current);
  if(active&&valid.length)return choices.map(v=>({...v,current:v===active}));
 }
 return [];
}
function nativeName(locale){
 try{return new Intl.DisplayNames([locale],{type:'language'}).of(locale)||locale.toUpperCase()}catch{return locale.toUpperCase()}
}
export function mountPublicLanguageSwitcher({doc=globalThis.document,scope=globalThis,manifest=PUBLIC_LANGUAGE_RELEASES}={}){
 if(!doc||!scope.location)return null;
 const choices=publicLanguageChoices(scope.location.pathname,manifest);
 if(!choices.length||doc.querySelector('[data-toolya-public-language]'))return null;
 const parent=doc.querySelector('header .ty-language-switcher, header .lang, header');
 if(!parent)return null;
 const active=choices.find(v=>v.current);
 const lang=active.locale==='de'?'de':'en';
 const wrapper=doc.createElement('span');wrapper.dataset.toolyaPublicLanguage='true';
 wrapper.style.cssText='display:inline-flex;flex-wrap:wrap;gap:4px;align-items:center;max-width:100%;margin-inline:4px';
 const select=doc.createElement('select');select.setAttribute('aria-label',lang==='de'?'Sprache wählen':'Choose language');
 select.style.cssText='font:inherit;min-height:44px;max-width:100%;color:#163c4a;background:#fff;border:1px solid #9bbec6;border-radius:8px;padding:4px 8px';
 for(const item of choices){const option=doc.createElement('option');option.value=item.locale;option.lang=item.locale;option.textContent=nativeName(item.locale);option.selected=item.current;select.append(option)}
 const go=doc.createElement('button');go.type='button';go.textContent=lang==='de'?'Öffnen':'Go';
 go.style.cssText='font:inherit;min-height:44px;border:1px solid #9bbec6;border-radius:8px;padding:4px 10px;color:#163c4a;background:#fff;cursor:pointer';
 go.addEventListener('click',()=>{
  const selected=choices.find(v=>v.locale===select.value);
  if(!selected||selected.current)return;
  // Existing authenticated app locale remains DE/EN only. No private data or query strings.
  if(selected.locale==='de'||selected.locale==='en'){try{scope.localStorage?.setItem(APP_LOCALE_KEY,selected.locale)}catch{}}
  scope.location.assign(selected.path);
 });
 wrapper.append(select,go);parent.append(wrapper);return wrapper;
}
export function mountPublicLanguageWhenReady(){
 if(typeof document==='undefined')return;
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>mountPublicLanguageSwitcher(),{once:true});
 else mountPublicLanguageSwitcher();
}
