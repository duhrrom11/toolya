import {mountLocalizedFileControls} from './file-control.mjs';
function mount(){mountLocalizedFileControls(document);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
