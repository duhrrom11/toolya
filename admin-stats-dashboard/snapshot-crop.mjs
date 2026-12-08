// Local-only crop editor; the original image stays in memory until Apply.
import {snapshotImage} from '../supabase/functions/wishlist-discovery/guided-model.mjs';
export function cropRect(width,height,selection){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<128||height<96||!Array.isArray(selection)||selection.length!==4||!selection.every(Number.isFinite))throw Error('Invalid crop');
 const clamp=(v,max)=>Math.max(0,Math.min(max,Math.round(v)));
 const x=clamp(Math.min(selection[0],selection[2]),width),y=clamp(Math.min(selection[1],selection[3]),height);
 const w=clamp(Math.max(selection[0],selection[2]),width)-x,h=clamp(Math.max(selection[1],selection[3]),height)-y;
 if(w<128||h<96)throw Error('Crop must be at least 128 × 96 pixels');
 return {x,y,w,h};
}
export function mountSnapshotCrop({imageData,t,onApply,onCancel}){
 const el=(name,value)=>Object.assign(document.createElement(name),value?{textContent:value}:{});
 const root=el('section');root.className='snapshot-crop';root.setAttribute('aria-label',t('Screenshot zuschneiden','Crop screenshot'));
 const status=el('p');status.setAttribute('role','status');
 const canvas=el('canvas');canvas.setAttribute('aria-label',t('Ausschnitt mit Maus oder Touch ziehen','Drag the crop with mouse or touch'));
 const controls=el('div');controls.className='snapshot-crop-controls';
 const button=(de,en,fn)=>{const b=el('button',t(de,en));b.type='button';b.onclick=fn;return b;};
 const image=new Image();let selection=[],start=null,drag=null,ready=false;
 const fields=[['Links','Left'],['Oben','Top'],['Rechts','Right'],['Unten','Bottom']].map(([de,en],i)=>{
  const label=el('label',t(de,en));const field=el('input');field.type='number';field.min='0';field.step='1';field.disabled=true;
  field.addEventListener('input',()=>{if(!ready)return;selection[i]=Number(field.value);draw(false);});
  label.append(field);controls.append(label);return field;
 });
 const apply=button('Ausschnitt übernehmen','Apply crop',async()=>{
  if(!ready)return;
  try{
   const r=cropRect(canvas.width,canvas.height,selection);
   const out=el('canvas');out.width=r.w;out.height=r.h;
   out.getContext('2d').drawImage(image,r.x,r.y,r.w,r.h,0,0,r.w,r.h);
   let result='';
   for(const quality of [.9,.82,.72,.6,.48,.36]){result=snapshotImage(out.toDataURL('image/jpeg',quality));if(result)break;}
   if(!result)throw Error(t('Der Ausschnitt ist zu groß.','The crop is too large.'));
   apply.disabled=true;await onApply(result);
  }catch(e){status.textContent=e.message;apply.disabled=false;}
 });
 apply.disabled=true;
 const reset=()=>{selection=[0,0,canvas.width,canvas.height];draw();};
 const aspect=(ratio)=>{const w=Math.min(canvas.width,canvas.height*ratio),h=w/ratio;selection=[(canvas.width-w)/2,(canvas.height-h)/2,(canvas.width+w)/2,(canvas.height+h)/2];draw();};
 function draw(sync=true){
  if(!ready)return;const ctx=canvas.getContext('2d');
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  if(sync)fields.forEach((f,i)=>{f.value=Math.round(selection[i]);});
  try{const r=cropRect(canvas.width,canvas.height,selection);ctx.fillStyle='rgba(0,0,0,.58)';ctx.fillRect(0,0,canvas.width,r.y);ctx.fillRect(0,r.y+r.h,canvas.width,canvas.height-r.y-r.h);ctx.fillRect(0,r.y,r.x,r.h);ctx.fillRect(r.x+r.w,r.y,canvas.width-r.x-r.w,r.h);ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.strokeRect(r.x+1,r.y+1,r.w-2,r.h-2);ctx.strokeStyle='#344DB1';ctx.lineWidth=1;ctx.strokeRect(r.x,r.y,r.w,r.h);status.textContent=r.w+' × '+r.h+' px';apply.disabled=false;}catch{status.textContent=t('Mindestens 128 × 96 Pixel auswählen.','Select at least 128 × 96 pixels.');apply.disabled=true;}
 }
 const point=e=>{const r=canvas.getBoundingClientRect();return [Math.max(0,Math.min(canvas.width,(e.clientX-r.left)*canvas.width/r.width)),Math.max(0,Math.min(canvas.height,(e.clientY-r.top)*canvas.height/r.height))];};
 canvas.addEventListener('pointerdown',e=>{if(!ready||drag!==null)return;start=point(e);drag=e.pointerId;canvas.setPointerCapture(e.pointerId);e.preventDefault();});
 canvas.addEventListener('pointermove',e=>{if(drag!==e.pointerId)return;selection=[...start,...point(e)];draw();});
 canvas.addEventListener('pointerup',e=>{if(drag!==e.pointerId)return;selection=[...start,...point(e)];drag=null;draw();});
 canvas.addEventListener('pointercancel',()=>{drag=null;});
 const presets=el('div');presets.className='snapshot-crop-actions';presets.append(button('Original','Original',reset),button('16:9','16:9',()=>aspect(16/9)),button('4:3','4:3',()=>aspect(4/3)),button('1:1','1:1',()=>aspect(1)));
 const actions=el('div');actions.className='snapshot-crop-actions';actions.append(apply,button('Abbrechen','Cancel',onCancel));
 root.append(el('p',t('Ziehe den gewünschten Ausschnitt oder stelle die vier Bildkanten ein.','Drag the desired crop or adjust the four image edges.')),canvas,presets,controls,status,actions);
 image.onload=()=>{canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;ready=true;fields.forEach((f,i)=>{f.max=String(i%2?canvas.height:canvas.width);f.disabled=false;});reset();};
 image.onerror=()=>{status.textContent=t('Bild konnte nicht geöffnet werden.','Image could not be opened.');};
 if(snapshotImage(imageData))image.src=imageData;else status.textContent=t('Ungültiger Screenshot.','Invalid screenshot.');
 return root;
}
