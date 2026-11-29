import {parseCents,legacyCents,addCents} from './budget-domain.mjs';
const clean=(v,max=200)=>{if(typeof v!=='string'||!v.trim()||v.length>max)throw Error('text');return v.trim();};
const id=v=>clean(v,100);
const amount=v=>{if(!Number.isSafeInteger(v)||v<=0)throw Error('amount');return v;};
const unique=rows=>{if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('duplicate');return rows;};
const list=v=>{if(!Array.isArray(v)||v.length>500)throw Error('list');return v;};
export const emptyCapture=()=>({templates:[],inbox:[],occasions:[]});
export function validateCapture(s={}){
 if(!s||typeof s!=='object'||Array.isArray(s))throw Error('capture');
 return {
 templates:unique(list(s.templates??[]).map(r=>({id:id(r.id),title:clean(r.title),store:String(r.store??'').slice(0,200),category:clean(r.category),cents:amount(r.cents)}))),
 inbox:unique(list(s.inbox??[]).map(r=>{if(typeof r.photo!=='string'||!/^data:image\/(jpeg|png|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(r.photo)||r.photo.length>5600000)throw Error('photo');return {id:id(r.id),name:clean(r.name),photo:r.photo};})),
 occasions:unique(list(s.occasions??[]).map(r=>({id:id(r.id),title:clean(r.title),bookingIds:[...new Set(list(r.bookingIds).map(n=>{if(!Number.isSafeInteger(n))throw Error('booking');return n;}))]})))
 };
}
export function unitPrice(cents,quantity,unit,locale='de'){
 amount(cents);const q=String(quantity).trim();const pattern=locale==='de'?/^\d+(?:,\d{1,6})?$/:/^\d+(?:\.\d{1,6})?$/;
 if(!pattern.test(q))throw Error('quantity');const [whole,fraction='']=q.replace(',','.').split('.');const scaled=BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0'));if(scaled<=0n)throw Error('quantity');
 const factor={g:1000,kg:1,ml:1000,l:1,pc:1}[unit];if(!factor)throw Error('unit');
 const result=(BigInt(cents)*BigInt(factor)*1000000n+scaled/2n)/scaled;if(result>BigInt(Number.MAX_SAFE_INTEGER))throw Error('amount');return {cents:Number(result),unit:['g','kg'].includes(unit)?'kg':['ml','l'].includes(unit)?'l':'pc'};
}
export function speechFields(text,locale='de'){
 const raw=clean(text,500);const m=locale==='de'?/^(.*?)\s+(\d+(?:,\d{1,2})?)\s*(?:euro|€)?$/i.exec(raw):/^(.*?)\s+(\d+(?:\.\d{1,2})?)\s*(?:euros?|€)?$/i.exec(raw);
 if(!m)return {title:raw};return {title:clean(m[1]),cents:amount(parseCents(m[2],locale))};
}
export function occasionTotal(entries,occasion){return addCents(...entries.filter(r=>occasion.bookingIds.includes(r.id)&&r.entryType!=='einnahme'&&r.category!=='Einnahme'&&r.transferId==null).map(r=>legacyCents(r.price)));}
export function queueReceipts(state,rows){return validateCapture({...state,inbox:[...state.inbox,...rows]});}
export function removeInbox(state,key){return validateCapture({...state,inbox:state.inbox.filter(r=>r.id!==key)});}
export const ocrLanguage=(v)=>{if(!['deu','eng','deu+eng'].includes(v))throw Error('language');return v;};

export async function scanReceiptBatch(rows,language,recognize,isCurrent=()=>true){
 ocrLanguage(language);const results=[];
 for(const row of rows){
  if(!isCurrent())throw Error('session');
  try{const text=await recognize(row.photo,language);if(!isCurrent())throw Error('session');results.push({id:row.id,text:String(text),error:false});}
  catch(error){if(!isCurrent())throw error;results.push({id:row.id,text:'',error:true});}
 }
 return results;
}
export function consumeInbox(state,key){
 if(!state.inbox.some(r=>r.id===key))throw Error('missing receipt');
 return removeInbox(state,key);
}

 // A receipt and its booking must be persisted in the same cloud replacement.
export function bookingCapturePatch(entries,state,key,bookingId){
 const capture=validateCapture(state);
 if(!capture.inbox.some(r=>r.id===key))throw Error('missing receipt');
 const matches=entries.filter(r=>r&&String(r.id)===String(bookingId));
 if(!Number.isSafeInteger(bookingId)||matches.length!==1||matches[0].id!==bookingId)throw Error('ambiguous booking');
 const booking=matches[0];
 if(!booking||!Array.isArray(booking.photos)||!booking.photos.length)throw Error('missing booking photo');
 if(booking.inboxReceiptId!=null&&booking.inboxReceiptId!==key)throw Error('already linked receipt');
 if(entries.some(r=>r.id!==bookingId&&r.inboxReceiptId===key))throw Error('duplicate receipt');
 return {entries:entries.map(r=>r.id===bookingId?{...r,inboxReceiptId:key}:r),capture:consumeInbox(capture,key)};
}
 
// Export only image bytes, not booking titles, notes, account identifiers or links.
// Classic uncompressed ZIP, bounded before allocation and with unique ASCII names.
export function receiptArchive(entries,state){
 const images=[];
 const maxBytes=32*1024*1024,maxFiles=1000;
 let total=0;
 function add(photo,prefix){
  const m=typeof photo==='string'&&/^data:image\/(jpeg|png|gif|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(photo);
  if(!m)throw Error('invalid receipt image');
  if(images.length>=maxFiles||m[2].length>Math.ceil(maxBytes/3)*4)throw Error('archive limit');
  const raw=atob(m[2]);
  if(!raw.length||btoa(raw)!==m[2])throw Error('invalid receipt encoding');
  total+=raw.length;
  if(total>maxBytes)throw Error('archive limit');
  const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
  const name=new TextEncoder().encode(prefix+'-'+String(images.length+1).padStart(4,'0')+'.'+(m[1]==='jpeg'?'jpg':m[1]));
  let crc=0xffffffff;
  for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  images.push({bytes,name,crc:(crc^0xffffffff)>>>0});
 }
 for(const r of entries){if(Array.isArray(r?.photos))for(const photo of r.photos)add(photo,'booking');}
 for(const r of validateCapture(state).inbox)add(r.photo,'inbox');
 if(!images.length)throw Error('no receipts');
 const localSize=images.reduce((n,x)=>n+30+x.name.length+x.bytes.length,0);
 const directorySize=images.reduce((n,x)=>n+46+x.name.length,0);
 const output=new Uint8Array(localSize+directorySize+22),v=new DataView(output.buffer);
 const w16=(p,x)=>v.setUint16(p,x,true),w32=(p,x)=>v.setUint32(p,x,true);
 let pos=0,central=localSize;
 for(const {bytes,name,crc} of images){
  w32(pos,0x04034b50);w16(pos+4,20);w16(pos+12,33);w32(pos+14,crc);w32(pos+18,bytes.length);w32(pos+22,bytes.length);w16(pos+26,name.length);
  output.set(name,pos+30);output.set(bytes,pos+30+name.length);
  w32(central,0x02014b50);w16(central+4,20);w16(central+6,20);w16(central+14,33);w32(central+16,crc);w32(central+20,bytes.length);w32(central+24,bytes.length);w16(central+28,name.length);w32(central+42,pos);
  output.set(name,central+46);central+=46+name.length;pos+=30+name.length+bytes.length;
 }
 w32(central,0x06054b50);w16(central+8,images.length);w16(central+10,images.length);w32(central+12,directorySize);w32(central+16,localSize);
 return output;
}
