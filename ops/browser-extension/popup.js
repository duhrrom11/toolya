'use strict';
const tools = [
 ['baking','Backstudio','Backstudio'],['budget','Haushaltsbuch','Budget'],['car','Autokosten','Car costs'],['estate','Digitaler Nachlass','Digital estate'],['housemates','WG-Organisator','Housemates'],['loans','Verliehene Dinge','Lent items'],['meters','Zählerstände','Meter readings'],['moving','Umzug','Moving'],['parking','Parkplatz','Parking'],['pet-health','Tiergesundheit','Pet health'],['plants','Pflanzenpflege','Plant care'],['wishes','Wunschliste','Wishlist']
];
let english = (navigator.language || '').toLowerCase().startsWith('en');
function render(){
 document.documentElement.lang=english?'en':'de';
 document.getElementById('heading').textContent=english?'Your tools':'Deine Tools';
 document.getElementById('privacy').textContent=english?'No browser data is read.':'Keine Browserdaten werden gelesen.';
 const toggle=document.getElementById('language');toggle.textContent=english?'DE':'EN';toggle.setAttribute('aria-label',english?'Deutsch wählen':'Switch to English');
 const nav=document.getElementById('tools');nav.setAttribute('aria-label',english?'Tools':'Werkzeuge');nav.replaceChildren();
 for(const [slug,de,en] of tools){const a=document.createElement('a');a.href='https://toolya.app/tools/'+slug+'/';a.target='_blank';a.rel='noopener noreferrer';a.textContent=english?en:de;nav.append(a);}
}
document.getElementById('language').addEventListener('click',()=>{english=!english;render();});render();
