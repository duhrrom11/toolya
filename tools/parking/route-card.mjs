const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function publicRouteCard(spot,entrance,landmark,outbound=false){
 if(!spot||typeof entrance!=='string'||typeof landmark!=='string')return null;
 const from=entrance.trim(),via=landmark.trim(),sector=typeof spot.sector==='string'?spot.sector.trim():'';
 const stops=via.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(!from||!sector||stops.length>8||[from,...stops,sector].some(x=>x.length>180))return null;
 return {entrance:from,landmark:(outbound?stops.reverse():stops).join('\n'),sector};
}
export function parkingRouteHtml(card,en){
 const t=(de,english)=>en?english:de;
 const title=t('Rückweg zum Parkplatz','Route back to your parking spot');
 const rows=[[t('Hier anfangen','Start here'),card.entrance],
  ...card.landmark.split('\n').map(stop=>[t('Wegmarke','Landmark'),stop]),
  [t('Ziel: Etage, Bereich oder Stellplatz','Destination: floor, zone or space'),card.sector]].filter(([,value])=>value);
 return '<!doctype html><html lang="'+(en?'en':'de')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>'+title+'</title>'+
  '<style>body{font:1rem/1.5 system-ui;max-width:48rem;margin:2rem auto;padding:0 1rem;color:#17233c}li{margin:1rem 0;overflow-wrap:anywhere;break-inside:avoid}strong{display:block}</style>'+
  '<strong>Toolya</strong><h1>'+title+'</h1><p>'+t('Deine eigenen Hinweise; keine automatisch berechnete Route.','Your own directions; this is not an automatically generated route.')+'</p><ol>'+
  rows.map(([heading,value])=>'<li><strong>'+heading+'</strong>'+escape(value)+'</li>').join('')+'</ol></html>';
}
export function mountRouteCard(root,spots,en,current){
 const t=(de,english)=>en?english:de;
 const el=(tag,copy='')=>{const x=document.createElement(tag);x.textContent=copy;return x;};
 const saved=JSON.stringify(spots),available=spots.filter(spot=>typeof spot.sector==='string'&&spot.sector.trim());
 root.append(el('p',t('Lege eine Rückwegkarte fürs Parkhaus ab. Der Download braucht später weder Empfang noch Anmeldung. Es werden nur Eingang, Wegmarke und der gespeicherte Bereich übernommen.',
 'Save a return card for the garage. The downloaded file works without a signal or sign-in. It contains only the entrance, landmark and saved parking zone.')));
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
 form.append(direction,preview);
 const show=()=>{
  const card=publicRouteCard(available[Number(select.value)],entrance.value,landmark.value,outbound.checked);
  preview.textContent=card?[card.entrance,...card.landmark.split('\n'),card.sector].filter(Boolean).join(' → '):'';
 };
 const download=el('button',t('Rückwegkarte herunterladen','Download return card'));
 form.append(download,status);root.append(form);
 form.oninput=()=>{status.textContent='';show();};
 select.onchange=()=>{entrance.value='';landmark.value='';outbound.checked=false;show();};
 form.onsubmit=event=>{
  event.preventDefault();
  if(JSON.stringify(current())!==saved){
   form.replaceChildren(status);status.textContent=t('Die Parkplatzliste hat sich geändert. Öffne die Karte erneut.','The parking list changed. Reopen the card.');return;
  }
  const card=publicRouteCard(available[Number(select.value)],entrance.value,landmark.value,outbound.checked);
  if(!card){status.textContent=t('Prüfe Eingang und Bereich. Höchstens 8 Wegmarken mit je 180 Zeichen.','Check entrance and zone. Use up to 8 landmarks of 180 characters each.');return;}
  const url=URL.createObjectURL(new Blob([parkingRouteHtml(card,en)],{type:'text/html;charset=utf-8'}));
  const link=el('a');link.href=url;link.download=en?'Toolya-Parking-Route.html':'Toolya-Parkhaus-Rueckweg.html';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),60_000);
 };
}
