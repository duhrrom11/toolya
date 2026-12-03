import {readAppLocale} from './locale.mjs';

export function mountLocalizedFileControls(document, readLocale=()=>globalThis.__toolyaUILocale||globalThis.__toolyaEstateLocale||globalThis.__toolyaAdminLocale||readAppLocale()){
 for(const wrapper of document.querySelectorAll('[data-toolya-file-control]')){
  if(wrapper.hasAttribute('data-toolya-file-ready'))continue;
  const input=wrapper.querySelector('input[type="file"]');
  if(!input)continue;
  // The actual browser control stays in the tab order, keeps its label and
  // still opens the native picker. Only the duplicate visual text is replaced.
  const button=document.createElement('span');
  button.className='ty-local-file-button';
  button.setAttribute('aria-hidden','true');
  const filename=document.createElement('span');
  filename.className='ty-local-file-name';
  filename.setAttribute('aria-hidden','true');
  const paint=()=>{
   const en=readLocale()==='en';
   button.textContent=input.hasAttribute('multiple')?(en?'Choose files':'Dateien auswählen'):(en?'Choose file':'Datei auswählen');
   const files=Array.from(input.files||[]);
   const empty=en?(input.hasAttribute('multiple')?'No files selected':'No file selected'):(input.hasAttribute('multiple')?'Keine Dateien ausgewählt':'Keine Datei ausgewählt');
   filename.textContent=files.length===0?empty:files.length===1?files[0].name:(en?files.length+' files selected':files.length+' Dateien ausgewählt');
  };
  wrapper.append(button,filename);
  wrapper.setAttribute('data-toolya-file-ready','');
  input.addEventListener('change',paint);
  input.addEventListener('toolya:file-selection-reset',paint);
  input.form?.addEventListener('reset',()=>queueMicrotask(paint));
  for(const name of ['toolya:locale-change','toolya:estate-locale-change','toolya:admin-locale-change'])document.addEventListener(name,paint);
  paint();
 }
}
