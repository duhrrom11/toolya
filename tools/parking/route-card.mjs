const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function publicRouteCard(spot,entrance,landmark,outbound=false){
 if(!spot||typeof entrance!=='string'||typeof landmark!=='string')return null;
 const from=entrance.trim(),via=landmark.trim(),sector=typeof spot.sector==='string'?spot.sector.trim():'';
 const stops=via.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(!from||!sector||stops.length>8||[from,...stops,sector].some(x=>x.length>180))return null;
 return {entrance:from,landmark:(outbound?stops.reverse():stops).join('\n'),sector};
}
const photoSafe=value=>typeof value==='string'&&value.length<=1500000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(value);
export function parkingRouteHtml(card,en,photos=[]){
 const t=(de,english)=>en?english:de;
 const title=t('Rückweg zum Parkplatz','Route back to your parking spot');
 const rows=[[t('Hier anfangen','Start here'),card.entrance],
  ...card.landmark.split('\n').map(stop=>[t('Wegmarke','Landmark'),stop]),
  [t('Ziel: Etage, Bereich oder Stellplatz','Destination: floor, zone or space'),card.sector]].filter(([,value])=>value);
 if(!Array.isArray(photos)||photos.length>3||new Set(photos.map(row=>row.step)).size!==photos.length||
    photos.some(row=>!Number.isInteger(row.step)||row.step<0||row.step>=rows.length||!photoSafe(row.image)))throw Error('invalid-photo');
 const byStep=new Map(photos.map(row=>[row.step,row.image]));
 return '<!doctype html><html lang="'+(en?'en':'de')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:"><title>'+title+'</title>'+
  '<style>body{font:1rem/1.5 system-ui;max-width:48rem;margin:2rem auto;padding:0 1rem;color:#17233c}li{margin:1rem 0;overflow-wrap:anywhere;break-inside:avoid}strong{display:block}img{display:block;max-width:100%;height:auto;margin:.5rem 0;border-radius:.5rem}@page{margin:12mm}@media print{body{margin:0;padding:0;max-width:none}img{max-height:85mm;width:auto;max-width:100%;object-fit:contain}}</style>'+
  '<strong>Toolya</strong><h1>'+title+'</h1><p>'+t('Deine eigenen Hinweise; keine automatisch berechnete Route.','Your own directions; this is not an automatically generated route.')+'</p><ol>'+
  rows.map(([heading,value],i)=>'<li><strong>'+heading+'</strong>'+escape(value)+(byStep.has(i)?'<img alt="'+t('Foto zur Wegmarke','Landmark photo')+'" src="'+byStep.get(i)+'">':'')+'</li>').join('')+'</ol></html>';
}
// Decode and re-encode chosen raster photos; no original filename, metadata or saved spot photo.
async function localRoutePhoto(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)return null;
 let bitmap;
 try{
  bitmap=await createImageBitmap(file);
  if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>40000000)return null;
  const scale=Math.min(1,1024/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d');if(!ctx)return null;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const image=canvas.toDataURL('image/jpeg',.75);
  return photoSafe(image)?image:null;
 }catch{return null;}finally{bitmap?.close();}
}
export function mountRouteCard(root,spots,en,current){
 const t=(de,english)=>en?english:de;
 const el=(tag,copy='')=>{const x=document.createElement(tag);x.textContent=copy;return x;};
 const saved=JSON.stringify(spots),available=spots.filter(spot=>typeof spot.sector==='string'&&spot.sector.trim());
 root.append(el('p',t('Lege eine Rückwegkarte fürs Parkhaus ab. Der Download braucht später weder Empfang noch Anmeldung. Nur Eingang, Wegmarken, der gespeicherte Bereich und ausdrücklich ausgewählte Fotos kommen in die Datei.',
 'Save a return card for the garage. The downloaded file works without a signal or sign-in. It contains only the entrance, landmarks, saved parking zone and explicitly selected photos.')));
 if(!available.length){root.append(el('p',t('Speichere zuerst einen Parkplatz mit Etage oder Bereich.','First save a parking spot with a floor or zone.')));return;}
 const form=el('form'),select=el('select'),status=el('p');
 status.setAttribute('role','status');
 const field=(title,input)=>{const label=el('label',title);label.append(input);form.append(label);};
 for(const [i,spot] of available.entries())select.append(new Option([spot.desc,spot.sector].filter(Boolean).join(' · '),String(i)));
 field(t('Gespeicherter Parkplatz','Saved parking spot'),select);
 const entrance=el('input');entrance.required=true;entrance.maxLength=180;
 const landmark=el('textarea');landmark.rows=3;
 landmark.style.cssText='box-sizing:border-box;width:100%;font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:.6rem;padding:.5rem';
 const outbound=el('input');outbound.type='checkbox';
 field(t('Eingang oder Startpunkt','Entrance or starting point'),entrance);
 field(t('Bis zu 8 Wegmarken, eine je Zeile (optional)','Up to 8 landmarks, one per line (optional)'),landmark);
 const direction=el('label');
 direction.style.cssText='display:flex;align-items:center;gap:.5rem;min-height:44px';
 direction.append(outbound,document.createTextNode(t('Vom Auto aus notiert? Reihenfolge umkehren','Recorded from the car? Reverse the order')));
 const preview=el('p');preview.setAttribute('aria-live','polite');
 const photoBlock=el('details'),photoStep=el('select'),photoInput=el('input'),photoPreview=el('img'),photoStatus=el('p'),photoList=el('div'),include=el('button',t('Dieses geprüfte Foto übernehmen','Include this reviewed photo'));
 photoBlock.append(el('summary',t('Eigene Wegmarkenfotos (optional)','Your own landmark photos (optional)')),
  el('p',t('Wähle bis zu drei eigene Fotos einzeln. Prüfe, dass keine Personen, Kennzeichen oder privaten Angaben erkennbar sind. Gespeicherte Parkplatzfotos werden nie automatisch übernommen.',
   'Choose up to three of your own photos individually. Check for visible people, number plates or private information. Saved parking photos are never included automatically.')));
 const labelPhoto=(title,input)=>{const label=el('label',title);label.append(input);photoBlock.append(label);};
 labelPhoto(t('Foto gehört zu','Photo belongs to'),photoStep);
 photoInput.type='file';photoInput.accept='image/jpeg,image/png,image/webp';
 labelPhoto(t('Eigenes Foto auswählen','Choose your own photo'),photoInput);
 photoPreview.alt=t('Vorschau des ausgewählten Fotos','Preview of chosen photo');photoPreview.hidden=true;
 photoPreview.style.cssText='max-width:100%;height:auto';
 include.type='button';include.disabled=true;photoStatus.setAttribute('role','status');
 photoBlock.append(photoPreview,include,photoStatus,photoList);
 form.append(direction,preview,photoBlock);
 const photos=new Map();let routeSignature='',candidate=null,photoRequest=0;
 const discardCandidate=()=>{photoRequest++;candidate=null;photoPreview.hidden=true;photoPreview.removeAttribute('src');include.disabled=true;photoInput.value='';};
 const photoRows=()=>{
  photoList.replaceChildren(...[...photos].map(([step,image])=>{
   const row=el('div'),thumb=el('img'),remove=el('button',t('Foto entfernen','Remove photo'));
   thumb.src=image;thumb.alt=t('Ausgewähltes Wegmarkenfoto','Selected landmark photo');thumb.style.cssText='max-width:100%;max-height:140px';
   remove.type='button';remove.onclick=()=>{photos.delete(step);photoRows();};
   row.append(el('p',t('Foto zu Schritt ','Photo for step ')+(step+1)),thumb,remove);return row;
  }));
 };
 photoStep.onchange=()=>{discardCandidate();photoStatus.textContent='';};
 photoInput.onchange=async()=>{
  const file=photoInput.files[0];discardCandidate();
  if(!file||!routeSignature)return;
  const request=photoRequest,step=Number(photoStep.value),route=routeSignature;
  photoStatus.textContent=t('Foto wird vorbereitet …','Preparing photo …');
  const image=await localRoutePhoto(file);
  if(request!==photoRequest||route!==routeSignature||!form.isConnected)return;
  if(!image){photoStatus.textContent=t('Wähle ein JPEG-, PNG- oder WebP-Foto bis 5 MB.','Choose a JPEG, PNG or WebP photo up to 5 MB.');return;}
  candidate={step,image};photoPreview.src=image;photoPreview.hidden=false;include.disabled=false;
  photoStatus.textContent=t('Nur nach deiner Bestätigung wird dieses Foto in die Datei aufgenommen.','This photo is included only after your confirmation.');
 };
 include.onclick=()=>{
  if(!candidate)return;
  if(!photos.has(candidate.step)&&photos.size>=3){photoStatus.textContent=t('Höchstens drei Fotos. Entferne zuerst ein anderes.','Up to three photos. Remove another one first.');return;}
  photos.set(candidate.step,candidate.image);discardCandidate();photoRows();
  photoStatus.textContent=t('Foto für diesen Schritt ausgewählt.','Photo selected for this step.');
 };
 const show=()=>{
  const card=publicRouteCard(available[Number(select.value)],entrance.value,landmark.value,outbound.checked);
  const steps=card?[card.entrance,...card.landmark.split('\n'),card.sector].filter(Boolean):[];
  preview.textContent=steps.join(' → ');
  const next=card?JSON.stringify(card):'';
  if(next!==routeSignature){
   const had=photos.size||candidate;routeSignature=next;photos.clear();discardCandidate();photoRows();
   photoStep.replaceChildren(...steps.map((step,i)=>new Option((i+1)+' · '+step,String(i))));
   photoInput.disabled=!card;photoStep.disabled=!card;
   photoStatus.textContent=had?t('Weg geändert. Wähle die Fotos für die neue Reihenfolge erneut.','Route changed. Select photos again for the new order.'):'';
  }
 };
 const download=el('button',t('Rückwegkarte herunterladen','Download return card'));
 photoInput.disabled=photoStep.disabled=true;
 form.append(download,status);root.append(form);
 form.oninput=()=>{status.textContent='';show();};
 select.onchange=()=>{entrance.value='';landmark.value='';outbound.checked=false;show();};
 form.onsubmit=event=>{
  event.preventDefault();
  if(JSON.stringify(current())!==saved){
   photos.clear();discardCandidate();form.replaceChildren(status);status.textContent=t('Die Parkplatzliste hat sich geändert. Öffne die Karte erneut.','The parking list changed. Reopen the card.');return;
  }
  const card=publicRouteCard(available[Number(select.value)],entrance.value,landmark.value,outbound.checked);
  if(!card){status.textContent=t('Prüfe Eingang und Bereich. Höchstens 8 Wegmarken mit je 180 Zeichen.','Check entrance and zone. Use up to 8 landmarks of 180 characters each.');return;}
  const url=URL.createObjectURL(new Blob([parkingRouteHtml(card,en,[...photos].map(([step,image])=>({step,image})))],{type:'text/html;charset=utf-8'}));
  const link=el('a');link.href=url;link.download=en?'Toolya-Parking-Route.html':'Toolya-Parkhaus-Rueckweg.html';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),60_000);
 };
}
