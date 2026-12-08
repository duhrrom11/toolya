const {test,expect}=require('playwright/test');
const {origin,tools,isolated}=require('./tool-pages-fixtures.cjs');
async function verifyGuestPreview(page,path){
  await expect.poll(()=>page.evaluate(()=>window.toolyaGuestAccess?.isGuest())).toBe(true);
  expect(new URL(page.url()).pathname).toBe(path);
  await expect(page.locator('#main-content')).toBeHidden();
  const action=page.locator('[data-toolya-guest-open-auth]');
  await expect(action).toBeVisible();
  await action.click();
  const gate=page.locator('.toolya-soft-auth-dialog');
  await expect(gate).toBeVisible();
  expect(await page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(0);
  await gate.locator('[data-browse]').click();
  await expect(gate).not.toBeVisible();
  expect(await page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(0);
}
for(const item of tools){
  test(item.tool+': unauthenticated UI remains blocked',async({page})=>{
    const outbound=await isolated(page,false);
    await page.goto(origin+item.path);
    await verifyGuestPreview(page,item.path);
    expect(outbound.every(u=>!u.startsWith(origin))).toBe(true);
  });
  test(item.tool+': cloud write failure blocks UI and never claims saved',async({page})=>{
    await isolated(page,true);
    await page.goto(origin+item.path);
    // The gate can be absent before async boot even starts. Wait for the real cloud-ready state.
    await expect.poll(()=>page.evaluate(()=>typeof toolyaCloudReady !== 'undefined' && toolyaCloudReady && !!toolyaCloudController?.ready)).toBe(true);
    await expect(page.locator('#toolya-cloud-gate')).toHaveCount(0);
    await page.evaluate(()=>{
      window.__toolyaMock.writes.length=0;
      window.supabaseClient.rpc=()=>({async setHeader(header,value){if(header!=='Authorization'||value!=='Bearer ui-fixture-token:'+(window.__toolyaMock.userId||'ui-fixture-user'))throw Error('invalid authorization');return {data:null,error:{code:'40001',message:'mock conflict'}};}});
    });
    page.on('dialog',dialog=>{console.log('[UI dialog]',dialog.message());return dialog.dismiss();});
    if(item.tool==='autokosten-reifenwechsel'){
      await page.evaluate(async()=>{
        document.querySelector('#carName').value='Nicht gespeichert';
        if(document.querySelector('#carName').value!=='Nicht gespeichert') throw Error('Vehicle fixture not set');
        await saveCar();
      });
    }else{
      await page.evaluate(async()=>{
        document.querySelector('#receiptTitle').value='Nicht gespeichert';
        document.querySelector('#receiptDate').value='2026-11-15';
        document.querySelector('#receiptPrice').value='12.50';
        if(document.querySelector('#receiptTitle').value!=='Nicht gespeichert') throw Error('Receipt fixture not set');
        await saveReceipt();
      });
    }
    console.log('[UI diagnostic]',item.tool,await page.evaluate(()=>({url:location.href,ready:toolyaCloudReady,online:navigator.onLine,revision:toolyaCloudController?.revision,writes:window.__toolyaMock.writes.length,gate:document.querySelector('#toolya-cloud-gate')?.textContent,form:document.querySelector('#receiptTitle')?.value,car:document.querySelector('#carName')?.value})));
    await expect(page.locator('#toolya-cloud-gate')).toContainText('Toolya konnte die Speicherung nicht bestätigen');
    expect(await page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(0);
  });
  test(item.tool+': authenticated UI loads real page with mock cloud',async({page})=>{
    const outbound=await isolated(page,true);
    await page.goto(origin+item.path);
    await expect(page.locator('.b3-tool-title h1')).toContainText(item.title);
    // The gate can be absent before async boot even starts. Wait for the real cloud-ready state.
    await expect.poll(()=>page.evaluate(()=>typeof toolyaCloudReady !== 'undefined' && toolyaCloudReady && !!toolyaCloudController?.ready)).toBe(true);
    await expect(page.locator('#toolya-cloud-gate')).toHaveCount(0);
    await expect(page.locator(item.form)).toBeVisible();
    if(item.tool==='autokosten-reifenwechsel'){
      await page.evaluate(async()=>{
        document.querySelector('#carName').value='Mock-Fahrzeug';
        if(document.querySelector('#carName').value!=='Mock-Fahrzeug') throw Error('Vehicle fixture not set');
        await saveCar();
      });
    }else{
      await page.evaluate(async()=>{
        document.querySelector('#receiptTitle').value='Mock-Einkauf';
        document.querySelector('#receiptDate').value='2026-11-15';
        document.querySelector('#receiptPrice').value='12.50';
        if(document.querySelector('#receiptTitle').value!=='Mock-Einkauf') throw Error('Receipt fixture not set');
        await saveReceipt();
      });
    }
    console.log('[UI diagnostic]',item.tool,await page.evaluate(()=>({ready:toolyaCloudReady,online:navigator.onLine,revision:toolyaCloudController?.revision,writes:window.__toolyaMock.writes.length,gate:document.querySelector('#toolya-cloud-gate')?.textContent,form:document.querySelector('#receiptTitle')?.value})));
    await expect.poll(()=>page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(1);
    const persisted=await page.evaluate(()=>window.__toolyaMock.writes[0].p_data);
    if(item.tool==='autokosten-reifenwechsel'){
      expect(persisted.cars.some(car=>car.name==='Mock-Fahrzeug')).toBe(true);
    }else{
      expect(persisted.entries.some(entry=>entry.title==='Mock-Einkauf')).toBe(true);
    }
    await page.locator('#settingsBtn').dispatchEvent('click');
    await expect(page.locator('#settingsModal')).toBeVisible();
    page.on('dialog',dialog=>dialog.dismiss());
    await page.evaluate(async()=>{
      await window.supabaseClient.auth.signOut();
      await window.toolyaCloudSave({__test_only:true});
    });
    await expect(page.locator('#toolya-cloud-gate')).toBeVisible();
    expect(await page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(1);
    expect(outbound.every(u=>!u.startsWith(origin))).toBe(true);
  });
}


test('autokosten-reifenwechsel: attached images await confirmed cloud save',async({page})=>{
  await isolated(page,true);
  await page.goto(origin+'/tools/car/index.html');
  await expect.poll(()=>page.evaluate(()=>typeof toolyaCloudReady!=='undefined' && toolyaCloudReady && !!toolyaCloudController?.ready)).toBe(true);
  await page.locator('#carPhotoInput').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from([137,80,78,71,13,10,26,10])});
  await page.locator('#carPapersInput').setInputFiles({name:'paper.png',mimeType:'image/png',buffer:Buffer.from([137,80,78,71,13,10,26,10])});
  const result=await page.evaluate(async()=>{
    // Controlled asynchronous compressor: no image decoding or external assets.
    compressImage=(file,callback)=>setTimeout(()=>callback('data:mock/'+file.name),10);
    document.querySelector('#carName').value='Fahrzeug mit Anhängen';
    await saveCar();
    return {writes:window.__toolyaMock.writes.length,
      car:window.__toolyaMock.writes[0]?.p_data?.cars?.[0],
      cleared:document.querySelector('#carName').value===''};
  });
  expect(result.writes).toBe(1);
  expect(result.car).toMatchObject({name:'Fahrzeug mit Anhängen',photo:'data:mock/fixture.png',papers:'data:mock/paper.png'});
  expect(result.cleared).toBe(true);
});


test('umzugskisten-inventar: unauthenticated browser cannot write',async({page})=>{
  await isolated(page,false);
  await page.goto(origin+'/tools/moving/index.html');
  await verifyGuestPreview(page,new URL(page.url()).pathname);
  await expect(page.locator('#toolya-cloud-gate')).toHaveCount(0);
});
test('umzugskisten-inventar: cloud-confirmed location save and blocked failure',async({page})=>{
  await isolated(page,true);
  await page.goto(origin+'/tools/moving/index.html');
  await expect.poll(()=>page.evaluate(()=>movingCloudReady && !!movingCloudController?.ready)).toBe(true);
  await page.evaluate(async()=>{
    document.querySelector('#locName').value='Keller';
    await saveLocation();
  });
  const result=await page.evaluate(()=>({
    writes:window.__toolyaMock.writes.length,
    snapshot:window.__toolyaMock.writes[0]?.p_data,
    input:document.querySelector('#locName').value
  }));
  expect(result.writes).toBe(1);
  expect(result.snapshot.locations[0].name).toBe('Keller');
  expect(result.input).toBe('');
  page.on('dialog',dialog=>dialog.dismiss());
  await page.evaluate(async()=>{
    window.supabaseClient.rpc=()=>({async setHeader(header,value){if(header!=='Authorization'||value!=='Bearer ui-fixture-token:'+(window.__toolyaMock.userId||'ui-fixture-user'))throw Error('invalid authorization');return {data:null,error:{code:'40001',message:'mock conflict'}};}});
    document.querySelector('#locName').value='Dachboden';
    await saveLocation();
  });
  await expect(page.locator('#toolya-cloud-gate')).toContainText('Toolya konnte die Speicherung nicht bestätigen');
  expect(await page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(1);
  expect(await page.locator('#locName').inputValue()).toBe('Dachboden');
});


test('umzugskisten-inventar: box photo waits for confirmed cloud write',async({page})=>{
  await isolated(page,true);
  await page.goto(origin+'/tools/moving/index.html');
  await expect.poll(()=>page.evaluate(()=>movingCloudReady && !!movingCloudController?.ready)).toBe(true);
  await page.evaluate(async()=>{
    await saveData({locations:[{id:1,name:'Keller'}],boxes:[]});
    loadLocationsDropdown();
    document.querySelector('#boxLocationSelect').value='1';
    document.querySelector('#boxName').value='Fotokiste';
  });
  const photo=await page.evaluate(async()=>{
    const canvas=document.createElement('canvas');canvas.width=1400;canvas.height=700;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#113355';ctx.fillRect(0,0,1400,700);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.locator('#boxPhotoInput').setInputFiles({
    name:'kiste.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')
  });
  const result=await page.evaluate(async()=>{
    const decode=window.createImageBitmap;
    let resume,entered;
    const waiting=new Promise(resolve=>{entered=resolve;});
    window.createImageBitmap=async(...args)=>{
      entered();
      await new Promise(resolve=>{resume=resolve;});
      return decode(...args);
    };
    try{
      const saving=saveBox();
      await waiting;
      const before=window.__toolyaMock.writes.length;
      resume();
      await saving;
      const photo=window.__toolyaMock.writes.at(-1)?.p_data?.boxes?.[0]?.photo;
      const image=new Image();image.src=photo;await image.decode();
      return {before,writes:window.__toolyaMock.writes.length,photo,width:image.width,height:image.height,
        cleared:document.querySelector('#boxName').value===''};
    }finally{window.createImageBitmap=decode;}
  });
  expect(result.before).toBe(1);
  expect(result.writes).toBe(2);
  expect(result.photo).toMatch(/^data:image\/jpeg;base64,/);
  expect([result.width,result.height]).toEqual([1200,600]);
  expect(result.cleared).toBe(true);
});


test('verliehene-gegenstaende: unauthenticated UI blocks writes',async({page})=>{
  await isolated(page,false);
  await page.goto(origin+'/tools/loans/index.html');
  await verifyGuestPreview(page,new URL(page.url()).pathname);
  await expect(page.locator('#toolya-cloud-gate')).toHaveCount(0);
});
test('verliehene-gegenstaende: contact saved only after cloud confirmation',async({page})=>{
  await isolated(page,true);
  await page.goto(origin+'/tools/loans/index.html');
  await expect.poll(()=>page.evaluate(()=>loansCloudReady && !!loansCloudController?.ready)).toBe(true);
  page.on('dialog',dialog=>dialog.dismiss());
  await page.evaluate(async()=>{
    document.querySelector('#contactName').value='Anna';
    await saveContact();
  });
  const state=await page.evaluate(()=>({
    writes:window.__toolyaMock.writes.length,
    contact:window.__toolyaMock.writes[0]?.p_data?.contacts?.[0]?.name,
    cleared:document.querySelector('#contactName').value===''
  }));
  expect(state).toMatchObject({writes:1,contact:'Anna',cleared:true});
  await page.evaluate(async()=>{
    supabaseClient.rpc=()=>({async setHeader(header,value){if(header!=='Authorization'||value!=='Bearer ui-fixture-token:'+(window.__toolyaMock.userId||'ui-fixture-user'))throw Error('invalid authorization');return {data:null,error:{code:'40001',message:'mock conflict'}};}});
    document.querySelector('#contactName').value='Nicht gespeichert';
    await saveContact();
  });
  await expect(page.locator('#toolya-cloud-gate')).toContainText('Toolya konnte die Speicherung nicht bestätigen');
  expect(await page.locator('#contactName').inputValue()).toBe('Nicht gespeichert');
  expect(await page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(1);
});
test('verliehene-gegenstaende: photo compression awaited before write',async({page})=>{
  await isolated(page,true);
  await page.goto(origin+'/tools/loans/index.html');
  await expect.poll(()=>page.evaluate(()=>loansCloudReady && !!loansCloudController?.ready)).toBe(true);
  await page.locator('#itemPhotoInput').setInputFiles({name:'photo.png',mimeType:'image/png',buffer:Buffer.from([137,80,78,71,13,10,26,10])});
  const result=await page.evaluate(async()=>{
    compressImage=(file,callback)=>setTimeout(()=>callback('data:mock/'+file.name),15);
    document.querySelector('#itemInventorySelect').value='';
    document.querySelector('#itemCustomPerson').value='Anna';
    document.querySelector('#itemDate').value='2026-11-15';
    const originalPrompt=window.prompt;window.prompt=()=> 'Bohrer';
    try {await saveItem()} finally {window.prompt=originalPrompt}
    return {writes:window.__toolyaMock.writes.length,
      photo:window.__toolyaMock.writes[0]?.p_data?.items?.[0]?.photo};
  });
  expect(result).toMatchObject({writes:1,photo:'data:mock/photo.png'});
});


test('zaehlerstaende-erfassen: unauthenticated browser cannot write',async({page})=>{
  await isolated(page,false);
  await page.goto(origin+'/tools/meters/index.html');
  await verifyGuestPreview(page,new URL(page.url()).pathname);
  await expect(page.locator('#toolya-cloud-gate')).toHaveCount(0);
});
test('zaehlerstaende-erfassen: cloud confirmed tariff and blocked conflict',async({page})=>{
  await isolated(page,true);
  await page.goto(origin+'/tools/meters/index.html');
  await expect.poll(()=>page.evaluate(()=>metersCloudReady && !!metersCloudController?.ready)).toBe(true);
  page.on('dialog',dialog=>dialog.dismiss());
  await page.evaluate(async()=>{
    document.querySelector('#tariffStromPriceHT').value='0.32';
    await saveTarifs();
  });
  const result=await page.evaluate(()=>({
    writes:window.__toolyaMock.writes.length,
    price:window.__toolyaMock.writes[0]?.p_data?.tarifs?.Strom?.priceHT
  }));
  expect(result).toMatchObject({writes:1,price:0.32});
  await page.evaluate(async()=>{
    supabaseClient.rpc=()=>({async setHeader(header,value){if(header!=='Authorization'||value!=='Bearer ui-fixture-token:'+(window.__toolyaMock.userId||'ui-fixture-user'))throw Error('invalid authorization');return {data:null,error:{code:'40001',message:'mock conflict'}};}});
    document.querySelector('#tariffStromPriceHT').value='0.44';
    await saveTarifs();
  });
  await expect(page.locator('#toolya-cloud-gate')).toContainText('Toolya konnte die Speicherung nicht bestätigen');
  expect(await page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(1);
});
test('zaehlerstaende-erfassen: photo processing precedes confirmed cloud write',async({page})=>{
  await isolated(page,true);
  await page.goto(origin+'/tools/meters/index.html');
  await expect.poll(()=>page.evaluate(()=>metersCloudReady && !!metersCloudController?.ready)).toBe(true);
  await page.locator('#meterPhotoInput').setInputFiles({name:'meter.png',mimeType:'image/png',buffer:Buffer.from([137,80,78,71,13,10,26,10])});
  const result=await page.evaluate(async()=>{
    compressImage=(file,callback)=>setTimeout(()=>callback('data:mock/'+file.name),15);
    document.querySelector('#meterDate').value='2026-11-15';
    document.querySelector('#meterValue').value='120';
    await saveReading();
    return {writes:window.__toolyaMock.writes.length,
      photo:window.__toolyaMock.writes[0]?.p_data?.readings?.[0]?.photo};
  });
  expect(result).toMatchObject({writes:1,photo:'data:mock/meter.png'});
});


test('pflanzenpflege-giessplan: unauthenticated browser blocks writes',async({page})=>{
  await isolated(page,false);
  await page.goto(origin+'/tools/plants/index.html');
  await verifyGuestPreview(page,new URL(page.url()).pathname);
  await expect(page.locator('#toolya-cloud-gate')).toHaveCount(0);
});
test('pflanzenpflege-giessplan: confirmed save and cloud conflict',async({page})=>{
  await isolated(page,true);
  await page.goto(origin+'/tools/plants/index.html');
  await expect.poll(()=>page.evaluate(()=>plantsCloudReady&&!!plantsCloudController?.ready)).toBe(true);
  const result=await page.evaluate(async()=>{
    const data=getData();data.plants.push({id:1,name:'Rose'});
    const saved=await saveData(data);
    return {saved,writes:window.__toolyaMock.writes.length,plant:window.__toolyaMock.writes[0]?.p_data?.plants?.[0]?.name};
  });
  expect(result).toMatchObject({saved:true,writes:1,plant:'Rose'});
  await page.evaluate(async()=>{
    supabaseClient.rpc=()=>({async setHeader(header,value){if(header!=='Authorization'||value!=='Bearer ui-fixture-token:'+(window.__toolyaMock.userId||'ui-fixture-user'))throw Error('invalid authorization');return {data:null,error:{code:'40001',message:'conflict'}};}});
    await saveData({...getData(),plants:[]});
  });
  await expect(page.locator('#toolya-cloud-gate')).toContainText('Toolya konnte die Speicherung nicht bestätigen');
  expect(await page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(1);
});
test('pflanzenpflege-giessplan: plant photo awaits compression before cloud write',async({page})=>{
  await isolated(page,true);
  await page.goto(origin+'/tools/plants/index.html');
  await expect.poll(()=>page.evaluate(()=>plantsCloudReady&&!!plantsCloudController?.ready)).toBe(true);
  await page.locator('#plantPhotoInput').setInputFiles({name:'plant.png',mimeType:'image/png',buffer:Buffer.from([137,80,78,71,13,10,26,10])});
  await page.evaluate(()=>{
    document.querySelector('#plantName').value='Rose';
    document.querySelector('#plantLastWatered').value='2026-11-15';
    document.querySelector('#plantInterval').value='7';
    document.querySelector('#plantWaterMl').value='150';
    compressImage=()=>{throw Error('Synthetic image processing failure');};
  });
  for(const [lang,message] of [
    ['de','Pflanzenfoto konnte nicht verarbeitet werden. Nichts gespeichert.'],
    ['en','The plant photo could not be processed. Nothing was saved.'],
    ['de','Pflanzenfoto konnte nicht verarbeitet werden. Nichts gespeichert.']
  ]){
    await page.locator('[data-tool-locale="'+lang+'"]').click();
    await page.evaluate(()=>savePlant());
    const notice=page.getByRole('alertdialog',{name:'Toolya'});
    await expect(notice.locator('#hl-alert-message')).toHaveText(message);
    await notice.getByRole('button',{name:'OK'}).click();
    await expect(page.locator('#plantName')).toHaveValue('Rose');
    expect(await page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(0);
  }
  const result=await page.evaluate(async()=>{
    compressImage=(file,callback)=>setTimeout(()=>callback('data:mock/'+file.name),15);
    await savePlant();
    return {writes:window.__toolyaMock.writes.length,photo:window.__toolyaMock.writes[0]?.p_data?.plants?.[0]?.photo};
  });
  expect(result).toMatchObject({writes:1,photo:'data:mock/plant.png'});
});


test('parkplatz-merker-parkschein-timer: unauthenticated browser cannot write',async({page})=>{
  await isolated(page,false);
  await page.goto(origin+'/tools/parking/index.html');
  await verifyGuestPreview(page,new URL(page.url()).pathname);
  await expect(page.locator('#toolya-cloud-gate')).toHaveCount(0);
});
test('parkplatz-merker-parkschein-timer: confirmed parking save and blocked conflict',async({page})=>{
  await isolated(page,true);
  await page.goto(origin+'/tools/parking/index.html');
  await expect.poll(()=>page.evaluate(()=>parkingCloudReady&&!!parkingCloudController?.ready)).toBe(true);
  const result=await page.evaluate(async()=>{
    const saved=await saveData({sessions:[{id:1,desc:'Bahnhof',cost:2,gps:null}]});
    return {saved,writes:window.__toolyaMock.writes.length,desc:window.__toolyaMock.writes[0]?.p_data?.sessions?.[0]?.desc};
  });
  expect(result).toMatchObject({saved:true,writes:1,desc:'Bahnhof'});
  await page.evaluate(async()=>{
    supabaseClient.rpc=()=>({async setHeader(header,value){if(header!=='Authorization'||value!=='Bearer ui-fixture-token:'+(window.__toolyaMock.userId||'ui-fixture-user'))throw Error('invalid authorization');return {data:null,error:{code:'40001',message:'conflict'}};}});
    await saveData({sessions:[]});
  });
  await expect(page.locator('#toolya-cloud-gate')).toContainText('Toolya konnte die Speicherung nicht bestätigen');
  expect(await page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(1);
});
test('parkplatz-merker-parkschein-timer: cloud-backed parking timer',async({page})=>{
  await isolated(page,true);
  await page.goto(origin+'/tools/parking/index.html');
  await expect.poll(()=>page.evaluate(()=>parkingCloudReady&&!!parkingCloudController?.ready)).toBe(true);
  const result=await page.evaluate(async()=>{
    await startTimer(30);
    const end=getData().activeEndTime;
    await stopTimer();
    return {end,writes:window.__toolyaMock.writes.length,stopped:getData().activeEndTime};
  });
  expect(result.end).toBeGreaterThan(Date.now());
  expect(result.writes).toBe(2);
  expect(result.stopped).toBeNull();
});


test('haustier-gesundheitspass: unauthenticated browser cannot write',async({page})=>{
  await isolated(page,false);
  await page.goto(origin+'/tools/pet-health/index.html');
  await verifyGuestPreview(page,new URL(page.url()).pathname);
  await expect(page.locator('#toolya-cloud-gate')).toHaveCount(0);
});
test('haustier-gesundheitspass: confirmed save and blocked conflict',async({page})=>{
  await isolated(page,true);
  await page.goto(origin+'/tools/pet-health/index.html');
  await expect.poll(()=>page.evaluate(()=>petCloudReady&&!!petCloudController?.ready)).toBe(true);
  const result=await page.evaluate(async()=>{
    const saved=await saveData({pets:[{id:1,name:'Milo'}],events:[],meds:[]});
    return {saved,writes:window.__toolyaMock.writes.length,name:window.__toolyaMock.writes[0]?.p_data?.pets?.[0]?.name};
  });
  expect(result).toMatchObject({saved:true,writes:1,name:'Milo'});
  await page.evaluate(async()=>{
    supabaseClient.rpc=()=>({async setHeader(header,value){if(header!=='Authorization'||value!=='Bearer ui-fixture-token:'+(window.__toolyaMock.userId||'ui-fixture-user'))throw Error('invalid authorization');return {data:null,error:{code:'40001',message:'conflict'}};}});
    await saveData({pets:[],events:[],meds:[]});
  });
  await expect(page.locator('#toolya-cloud-gate')).toContainText('Toolya konnte die Speicherung nicht bestätigen');
  expect(await page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(1);
});
test('haustier-gesundheitspass: photo processing precedes confirmed cloud write',async({page})=>{
  await isolated(page,true);
  await page.goto(origin+'/tools/pet-health/index.html');
  await expect.poll(()=>page.evaluate(()=>petCloudReady&&!!petCloudController?.ready)).toBe(true);
  await page.locator('#petPhotoInput').setInputFiles({name:'pet.png',mimeType:'image/png',buffer:Buffer.from([137,80,78,71,13,10,26,10])});
  const result=await page.evaluate(async()=>{
    compressImage=(file,callback)=>setTimeout(()=>callback('data:mock/'+file.name),15);
    document.querySelector('#petName').value='Milo';
    await savePet();
    return {writes:window.__toolyaMock.writes.length,photo:window.__toolyaMock.writes[0]?.p_data?.pets?.[0]?.photo};
  });
  expect(result).toMatchObject({writes:1,photo:'data:mock/pet.png'});
});


test('backform-umrechner: unauthenticated browser blocks recipe writes',async({page})=>{
  await isolated(page,false);
  await page.goto(origin+'/tools/baking/index.html');
  await verifyGuestPreview(page,new URL(page.url()).pathname);
  await expect(page.locator('#toolya-cloud-gate')).toHaveCount(0);
});
test('backform-umrechner: cloud recipe save and conflict lock',async({page})=>{
  await isolated(page,true);
  await page.goto(origin+'/tools/baking/index.html');
  await expect.poll(()=>page.evaluate(()=>bakingCloudReady&&!!bakingCloudController?.ready)).toBe(true);
  const result=await page.evaluate(async()=>{
    const saved=await persistRecipes([{name:'Kuchen',text:'Mehl',factor:1,note:''}]);
    return {saved,writes:window.__toolyaMock.writes.length,name:window.__toolyaMock.writes[0]?.p_data?.recipes?.[0]?.name};
  });
  expect(result).toMatchObject({saved:true,writes:1,name:'Kuchen'});
  await page.evaluate(async()=>{
    supabaseClient.rpc=()=>({async setHeader(header,value){if(header!=='Authorization'||value!=='Bearer ui-fixture-token:'+(window.__toolyaMock.userId||'ui-fixture-user'))throw Error('invalid authorization');return {data:null,error:{code:'40001',message:'conflict'}};}});
    await persistRecipes([]);
  });
  await expect(page.locator('#toolya-cloud-gate')).toContainText('Toolya konnte die Speicherung nicht bestätigen');
  expect(await page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(1);
});
test('backform-umrechner: save and delete recipe await cloud confirmation',async({page})=>{
  await isolated(page,true);
  await page.goto(origin+'/tools/baking/index.html');
  await expect.poll(()=>page.evaluate(()=>bakingCloudReady&&!!bakingCloudController?.ready)).toBe(true);
  const result=await page.evaluate(async()=>{
    await saveRecipeToStorage('Kuchen','Mehl',1);
    await deleteRecipe(0);
    return {writes:window.__toolyaMock.writes.length,recipes:getRecipes()};
  });
  expect(result.writes).toBe(2);
  expect(result.recipes).toEqual([]);
});

test('household budget: guest DE/EN roundtrip does not unlock protected controls',async({page})=>{
  await isolated(page,false);
  await page.setViewportSize({width:375,height:900});
  await page.goto(origin+'/tools/budget/index.html?lang=de');
  await expect.poll(()=>page.evaluate(()=>window.toolyaGuestAccess?.isGuest())).toBe(true);
  await expect(page.locator('#main-content')).toBeHidden();
  const gate=page.locator('.toolya-soft-auth-dialog');
  for(const [lang,title,browse] of [
    ['en','Ready to get started?','Keep browsing without using this tool'],
    ['de','Bereit, loszuwerkeln?','Weiter stöbern, ohne das Tool zu verwenden'],
    ['en','Ready to get started?','Keep browsing without using this tool']
  ]){
    const language=page.locator('.ty-tool-language button[data-tool-locale="'+lang+'"]').first();
    await expect(language).toBeVisible();
    await language.click();
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await expect(gate).not.toBeVisible();
    await expect.poll(()=>page.evaluate(()=>window.toolyaGuestAccess.isVerified())).toBe(false);
    await expect(page.locator('[data-toolya-guest-open-auth]')).toHaveText(lang==='en'?'Sign in or register for free':'Anmelden oder kostenlos registrieren');
    await page.locator('[data-toolya-guest-open-auth]').click();
    await expect(gate).toBeVisible();
    await expect(gate.getByRole('heading',{name:title,exact:true})).toBeVisible();
    await gate.getByRole('button',{name:browse,exact:true}).click();
    await expect(gate).not.toBeVisible();
    expect(await page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(0);
  }
});

for(const locale of ['de','en']){
  test('household budget: guest auth validation and confirmation in '+locale,async({page})=>{
    await isolated(page,false);
    await page.setViewportSize({width:375,height:900});
    await page.goto(origin+'/tools/budget/index.html?lang='+locale);
    await expect.poll(()=>page.evaluate(()=>window.toolyaGuestAccess?.isGuest())).toBe(true);
    await page.evaluate(()=>{window.__toolyaMock.rejectSignIn=true;});
    await expect(page.locator('#main-content')).toBeHidden();
    await page.locator('[data-toolya-guest-open-auth]').click();
    const gate=page.locator('.toolya-soft-auth-dialog');
    await expect(gate).toBeVisible();
    const email=gate.locator('#toolya-soft-email'),password=gate.locator('#toolya-soft-password');
    const status=gate.locator('[data-status]');
    await expect(gate.locator('[data-recovery]')).toHaveAttribute('href',locale==='en'?'/en/?settings=1':'/?settings=1');
    await email.fill('fixture@example.invalid');
    await password.fill('short');
    await gate.locator('[data-register]').click();
    await expect(status).toHaveText(locale==='en'?'Use at least 8 characters.':'Mindestens 8 Zeichen verwenden.');
    expect(await page.evaluate(()=>window.__toolyaMock.signUpCalls||0)).toBe(0);
    await password.fill('fixture-password');
    await gate.locator('[data-login]').click();
    await expect(status).toHaveText(locale==='en'?'That did not work. Check your details and try again.':'Das hat nicht geklappt. Prüfe deine Angaben und versuche es erneut.');
    await expect(password).toHaveValue('');
    await expect(email).toHaveValue('fixture@example.invalid');
    await expect(gate.locator('[data-login]')).toBeEnabled();
    await password.fill('fixture-password');
    await gate.locator('[data-register]').click();
    await expect(status).toHaveText(locale==='en'?'Please confirm your email address using the link in your inbox.':'Bitte bestätige deine E-Mail-Adresse über den Link in deinem Postfach.');
    await expect(password).toHaveValue('');
    await expect(gate.locator('[data-register]')).toBeEnabled();
    const observed=await page.evaluate(()=>({
      signIn:window.__toolyaMock.signInCalls,signUp:window.__toolyaMock.signUpCalls,
      redirect:window.__toolyaMock.confirmationRedirect,writes:window.__toolyaMock.writes.length,
      verified:window.toolyaGuestAccess.isVerified()
    }));
    expect(observed).toEqual({signIn:1,signUp:1,redirect:origin+'/tools/budget/index.html?lang='+locale,writes:0,verified:false});
    await gate.locator('[data-browse]').click();
    await expect(gate).not.toBeVisible();
  });
}
