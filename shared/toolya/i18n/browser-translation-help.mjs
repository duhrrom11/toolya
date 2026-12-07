const COPY=Object.freeze({
 de:{summary:'Sprache und Übersetzung',text:'Toolya gibt es auf Deutsch und Englisch. Für andere Sprachen kannst du die eingebaute Übersetzung deines Browsers verwenden: Öffne das Browsermenü und wähle „Seite übersetzen“ oder „Übersetzen“. Die Übersetzung erstellt dein Browser.'},
 en:{summary:'Language and translation',text:'Toolya is available in German and English. For other languages, use your browser’s built-in translation: open the browser menu and choose “Translate page” or “Translate”. Your browser performs the translation.'}
});
function ensureStyles(document){
 if(document.querySelector('link[data-browser-translation-help-style]'))return;
 const link=document.createElement('link');
 link.rel='stylesheet';
 link.href=new URL('./browser-translation-help.css',import.meta.url).href;
 link.dataset.browserTranslationHelpStyle='';
 document.head?.append(link);
}
function activeLocale(document){
 const view=document.defaultView||globalThis;
 const active=view.__toolyaUILocale||view.__toolyaWishesLocale||view.__toolyaEstateLocale||view.__toolyaDashboardLocale||view.__toolyaAdminLocale;
 if(active==='de'||active==='en')return active;
 return document.documentElement?.lang==='en'?'en':'de';
}
export function mountBrowserTranslationSettings({document=globalThis.document,surface,locale}={}){
 if(!document||!surface)return null;
 ensureStyles(document);
 for(const brand of document.querySelectorAll('.brand,.b3-hub-logo,[data-toolya-brand],.b3-hub-logo-mark,.b3-brand-mark,.ty-footer-wordmark,.ty-tool-wordmark'))brand.setAttribute('translate','no');
 let details=surface.querySelector('[data-browser-translation-settings]');
 if(!details){
  details=document.createElement('details');
  details.className='ty-settings-group ty-browser-translation-settings';
  details.dataset.browserTranslationSettings='';
  const summary=document.createElement('summary');
  const content=document.createElement('div');content.className='ty-settings-content';
  const text=document.createElement('p');
  content.append(text);details.append(summary,content);
  const support=surface.querySelector('.ty-settings-kofi-button');
  const close=surface.querySelector('.b3-hub-settings-footer,.dashboard-settings-close,.wishlist-settings-footer,#cancelSettingsBtn');
  let anchor=support||close;
  while(anchor&&anchor.parentElement!==surface)anchor=anchor.parentElement;
  surface.insertBefore(details,anchor||null);
 }
 const summary=details.querySelector('summary');
 const text=details.querySelector('p');
 const setLocale=value=>{
  const language=value==='en'?'en':'de',copy=COPY[language];
  details.lang=language;summary.lang=language;
  if(summary.textContent!==copy.summary)summary.textContent=copy.summary;
  text.lang=language;if(text.textContent!==copy.text)text.textContent=copy.text;
 };
 setLocale(locale==='en'||locale==='de'?locale:activeLocale(document));
 if(details.dataset.browserTranslationLocaleListener!=='true'){
  const refresh=()=>setLocale(activeLocale(document));
  for(const event of ['toolya:locale-change','toolya:wishes-locale-change','toolya:estate-locale-change','toolya:dashboard-locale-change','toolya:admin-locale-change'])document.addEventListener(event,refresh);
  details.dataset.browserTranslationLocaleListener='true';
 }
 return Object.freeze({element:details,setLocale});
}
