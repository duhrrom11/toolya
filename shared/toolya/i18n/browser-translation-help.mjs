const COPY=Object.freeze({
 de:{summary:'Weitere Sprachen?',text:'Öffne das Browsermenü und wähle „Seite übersetzen“ oder „Übersetzen“. Wenn dein Browser die Sprache unterstützt, kannst du sie auswählen und je nach Browser künftig automatisch übersetzen lassen.'},
 en:{summary:'More languages?',text:'Open your browser menu and choose “Translate page” or “Translate”. If your browser supports the language, choose it there and, depending on the browser, enable automatic translation.'}
});
let stylePromise;
function ensureStyles(document){
 if(document.querySelector('link[data-browser-translation-help-style]'))return;
 const link=document.createElement('link');
 link.rel='stylesheet';
 link.href=new URL('./browser-translation-help.css',import.meta.url).href;
 link.dataset.browserTranslationHelpStyle='';
 document.head?.append(link);
}
export function mountBrowserTranslationHelp({document=globalThis.document,anchor=null,locale='de'}={}){
 if(!document)return null;
 const target=anchor||document.querySelector('.ty-language-switcher,.lang,.ty-wishes-language');
 if(!target?.parentNode)return null;
 ensureStyles(document);
 for(const brand of document.querySelectorAll('.brand,.b3-hub-logo,[data-toolya-brand]'))brand.setAttribute('translate','no');
 let details=document.querySelector('[data-browser-translation-help]');
 if(!details){
  details=document.createElement('details');
  details.className='ty-browser-translation-help';
  details.dataset.browserTranslationHelp='';
  const summary=document.createElement('summary');
  const text=document.createElement('p');
  details.append(summary,text);
  target.after(details);
 }
 const summary=details.querySelector('summary');
 const text=details.querySelector('p');
 const setLocale=value=>{
  const language=value==='en'?'en':'de',copy=COPY[language];
  details.lang=language;
  summary.lang=language;summary.textContent=copy.summary;
  text.lang=language;text.textContent=copy.text;
 };
 setLocale(locale);
 return Object.freeze({element:details,setLocale});
}
