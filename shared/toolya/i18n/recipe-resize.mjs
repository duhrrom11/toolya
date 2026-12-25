/** Offline public recipe list scaling. No persistence or data transfer. */
import { calculatePanResize } from './pan-calculator.mjs';

export function resizeRecipeLines(text, factor, locale='de'){
 if(typeof text!=='string'||text.length>8000||!Number.isFinite(factor)||factor<=0)throw new RangeError('invalid input');
 const formatter=new Intl.NumberFormat(locale,{maximumSignificantDigits:8,useGrouping:false});
 const lines=text.split(/\r?\n/);
 const result=[];
 for(const [index,line] of lines.entries()){
  const trimmed=line.trim();
  if(!trimmed)continue;
  // A decimal quantity must be separated from its ingredient by whitespace.
  // Never interpret fractions, ranges or scientific notation as a quantity.
  const match=trimmed.match(/^(\d+(?:[.,]\d+)?)\s+([\p{L}][^\r\n]*)$/u);
  // Whole grams or millilitres with three digits after the sign are thousands: 1.500 g.
  const thousands=match&&/^[1-9]\d{0,2}[.,]\d{3}$/.test(match[1])&&/^(?:mg|g|ml)(?=\s|$)/i.test(match[2]);
  const amount=match?Number(thousands?match[1].replace(/[.,]/,''):match[1].replace(',','.')):NaN;
  if(!Number.isFinite(amount)||amount<0||amount>1000000||!Number.isFinite(amount*factor))
   throw new RangeError(String(index+1));
  result.push(formatter.format(amount*factor)+' '+match[2]);
 }
 return result.join('\n');
}

export function mountRecipeResize(root=document){
 const field=root.querySelector('[data-recipe-batch]');
 if(!field||field.dataset.ready==='1')return;
 field.dataset.ready='1';
 const form=field.closest('form');
 const result=form.querySelector('[data-recipe-result]');
 const error=form.querySelector('[data-recipe-error]');
 const english=root.documentElement.lang==='en';
 const clear=()=>{result.textContent='';error.textContent='';field.removeAttribute('aria-invalid');};
 form.addEventListener('input',clear);
 form.addEventListener('change',clear);
 form.addEventListener('submit',event=>{
  event.preventDefault();
  clear();
  if(!field.value.trim()||!form.checkValidity())return;
  try{
   const data=new FormData(form);
   const length=prefix=>data.get(prefix+(english?'Length':'Size'));
   const {factor}=calculatePanResize({
    sourceShape:data.get('sourceShape'),targetShape:data.get('targetShape'),
    sourceLength:length('source'),targetLength:length('target'),
    sourceWidth:data.get('sourceWidth'),targetWidth:data.get('targetWidth')
   });
   result.textContent=resizeRecipeLines(field.value,factor,english?'en-GB':'de-DE');
  }catch(e){
   const line=e instanceof RangeError&&/^\d+$/.test(e.message)?e.message:null;
   if(line)field.setAttribute('aria-invalid','true');
   error.textContent=english
    ?(line?'Check ingredient line '+line+': use a decimal quantity and a name.':'Check your pan dimensions or ingredient list.')
    :(line?'Prüfe Zutatenzeile '+line+': Dezimalzahl und Name erforderlich.':'Prüfe die Formmaße oder Zutatenliste.');
  }
 });
}
if(typeof document!=='undefined'){
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>mountRecipeResize(),{once:true});
 else mountRecipeResize();
}
