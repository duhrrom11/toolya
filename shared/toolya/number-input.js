// Shared reader for typed decimals. Browsers interpret type="number" by browser language,
// so "42,80" could silently become 4280. This reads DE and EN notation and never guesses.
(function(root){
 'use strict';
 const english=()=>(root.__toolyaUILocale??root.__toolyaWishesLocale)==='en';
 const separator=()=>english()?'.':',';
 function clean(raw){return String(raw??'').replace(/[\u00a0\u202f]/g,' ').trim().replace(/^€\s*/,'').replace(/(?:\s*€|\s+[A-Za-zÄÖÜäöü]{1,8}[³²]?)$/,'').trim();}
 // decimals: allowed fraction digits. grouped: three digits are always thousands (odometer).
 // state: empty | ok | ambiguous | invalid
 function parse(raw,{decimals=2,negative=false,grouped=false}={}){
  let text=clean(raw);if(!text)return{state:String(raw??'').trim()?'invalid':'empty',value:NaN};
  const invalid={state:'invalid',value:NaN};let sign=1;
  if(/^[-−]/.test(text)){if(!negative)return invalid;sign=-1;text=text.slice(1).trim();}
  let match,whole,fraction='';
  if((match=/^(\d+)(?:([.,])(\d+))?$/.exec(text))){
   whole=match[1];fraction=match[3]||'';
   // "1.500" can mean 1500 or 1.5. Only the decimal sign of the chosen Toolya language is clear.
   if(fraction.length===3&&/^[1-9]\d{0,2}$/.test(whole)&&grouped){whole+=fraction;fraction='';}
   else if(fraction.length===3&&/^[1-9]\d{0,2}$/.test(whole)&&(decimals<3||match[2]!==separator()))
    return{state:'ambiguous',value:NaN,integer:whole+fraction,decimal:whole+(decimals?separator()+fraction.slice(0,decimals):'')};
  }else if((match=/^(\d{1,3}(?:([., ])\d{3})(?:\2\d{3})*)(?:([.,])(\d+))?$/.exec(text))&&match[2]!==match[3]&&(match[2]===' '||match[3]||text.split(match[2]).length>2)){
   whole=match[1].replace(/\D/g,'');fraction=match[4]||'';
  }else return invalid;
  if(fraction.length>decimals&&/[1-9]/.test(fraction.slice(decimals)))return invalid;
  const value=sign*Number(whole+(fraction?'.'+fraction:''));
  return Number.isFinite(value)&&Math.abs(value)<=Number.MAX_SAFE_INTEGER/10**decimals?{state:'ok',value}:invalid;
 }
 // Whole-unit amounts such as "1.500 g" or "1,500 ml" are thousands; kilograms and litres keep decimals.
 function quantity(raw,unit=''){
  const text=String(raw??'').trim();
  if(/^(?:mg|g|ml)$/i.test(String(unit).trim())&&/^[1-9]\d{0,2}[.,]\d{3}$/.test(text))return Number(text.replace(/[.,]/,''));
  return text?Number(text.replace(',','.')):NaN;
 }
 function format(value){return value===''||value==null||!Number.isFinite(Number(value))?'':String(Number(value)).replace('.',separator());}
 function message(result,raw){
  const shown=String(raw).trim().slice(0,40);
  if(result.state==='ambiguous')return english()
   ?`“${shown}” is not clear. Enter ${result.integer} or ${result.decimal}.`
   :`„${shown}“ ist nicht eindeutig. Schreibe ${result.integer} oder ${result.decimal}.`;
  return english()?`“${shown}” is not a valid number here. Example: 42.80`:`„${shown}“ ist hier keine gültige Zahl. Beispiel: 42,80`;
 }
 // Returns a number, options.empty for an empty field, or undefined after telling the user what to correct.
 function check(raw,options={}){
  const {original,empty=NaN,invalidMessage,notify=text=>root.alert(text)}=options;
  if(original!=null&&original!==''&&Number.isFinite(Number(original))&&[format(original),String(original)].includes(String(raw).trim()))return Number(original);
  const result=parse(raw,options);if(result.state==='ok')return result.value;if(result.state==='empty')return empty;
  notify(result.state==='invalid'&&invalidMessage||message(result,raw));return undefined;
 }
 function read(target,options={}){
  const input=typeof target==='string'?root.document.getElementById(target):target;
  // Set by an applied unit conversion; only trusted while the text is untouched.
  if(input.value&&input.dataset?.toolyaExactValue===input.value)return Number(input.value);
  const value=check(input.value,options);
  if(value===undefined){input.setAttribute?.('aria-invalid','true');input.addEventListener?.('input',()=>input.removeAttribute('aria-invalid'),{once:true});input.focus?.();}
  return value;
 }
 root.toolyaNumberInput=Object.freeze({parse,quantity,format,message,check,read});
})(typeof window==='undefined'?globalThis:window);
