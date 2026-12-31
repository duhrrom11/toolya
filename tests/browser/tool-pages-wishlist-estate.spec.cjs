const {test,expect}=require('playwright/test');
const {origin,isolatedWishlist,isolatedEstate}=require('./tool-pages-fixtures.cjs');
test('wishlist: guests search the public directory without an account and without writes',async({page})=>{
 await isolatedWishlist(page,false);
 await page.goto(origin+'/tools/wishes/public.html');
 await expect.poll(()=>page.evaluate(()=>window.toolyaGuestAccess?.isGuest())).toBe(true);
 await expect(page.locator('#profile a[href*="wishes=add"]')).toBeVisible();
 await page.locator('#search').fill('Test');
 await page.locator('#submitSearch').click();
 await expect(page.locator('#searchStatus')).not.toBeEmpty();
 await expect(page.locator('.toolya-soft-auth-dialog')).toHaveCount(0);
 expect(await page.evaluate(()=>window.__wishlistMock.writes.length)).toBe(0);
});
test('wishlist: published profiles can be paused and scrolled on mobile',async({page})=>{
 const profiles=Array.from({length:3},(_,i)=>({
  user_id:'11111111-1111-4111-8111-11111111111'+i,
  display_name:'Synthetisches Wunschprofil '+i,lists:[{url:'https://www.amazon.de/hz/wishlist/ls/ABC123'}]
 }));
 await isolatedWishlist(page,true,profiles);
 await page.setViewportSize({width:375,height:812});
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.goto(origin+'/tools/wishes/public.html');
 const viewport=page.locator('#wishPublicViewport');
 const toggle=page.getByRole('button',{name:'Karussell anhalten',exact:true});
 await expect(toggle).toBeVisible();
 await expect(viewport).toHaveClass(/is-auto/);
 await toggle.press('Enter');
 await expect(page.getByRole('button',{name:'Karussell fortsetzen',exact:true})).toBeFocused();
 await expect(viewport).not.toHaveClass(/is-auto/);
 await expect(viewport).toHaveCSS('overflow-x','auto');
 await expect(viewport.locator('[inert]')).toBeHidden();
 await viewport.evaluate(e=>e.scrollLeft=e.scrollWidth);
 expect(await viewport.evaluate(e=>e.scrollLeft)).toBeGreaterThan(0);
 await page.getByRole('button',{name:'Karussell fortsetzen',exact:true}).press('Enter');
 await expect(viewport).toHaveClass(/is-auto/);
 await page.emulateMedia({reducedMotion:'reduce'});
 await expect(toggle).toBeHidden();
 await expect(viewport).not.toHaveClass(/is-auto/);
 await expect(viewport.getByRole('link')).toHaveCount(3);
});
test('wishlist: public profile retry distinguishes connection failure from an unavailable profile',async({page})=>{
 await isolatedWishlist(page,true,[],true);
 await page.goto(origin+'/tools/wishes/public.html?profile=11111111-1111-4111-8111-111111111111');
 await expect(page.locator('#detailStatus')).toContainText('konnte gerade nicht geladen werden');
 const retry=page.getByRole('button',{name:'Profil erneut laden'});
 await expect(retry).toBeVisible();
 await page.evaluate(()=>{window.__wishlistMock.detailError=false});
 await retry.click();
 await expect(retry).toBeHidden();
 await expect(page.locator('#detailStatus')).toHaveText('Dieses Wunschprofil ist nicht mehr verfügbar.');
});
test('wishlist: account switch blocks profile write before network mutation',async({page})=>{
 await isolatedWishlist(page,true);
 await page.goto(origin+'/dashboard/?wishes=add#wish-profiles');
 const panel=page.locator('#wish-profiles');
 await panel.locator('[name=first]').fill('Anna');
 await panel.locator('[name=last]').fill('Muster');
 await panel.locator('[name=country]').fill('Deutschland');
 await page.evaluate(()=>{window.__wishlistMock.user={id:'other',email:'other@example.invalid'}});
 await panel.getByRole('button',{name:'Speichern',exact:true}).click();
 await expect(panel.getByRole('status')).toContainText('Konto gewechselt');
 expect(await page.evaluate(()=>window.__wishlistMock.writes.length)).toBe(0);
});
test('wishlist: verified profile is saved independently before the list form',async({page})=>{
 await isolatedWishlist(page,true);
 await page.goto(origin+'/dashboard/?wishes=add#wish-profiles');
 const panel=page.locator('#wish-profiles');
 await expect(panel.getByRole('heading',{name:'Profil anlegen'})).toBeVisible();
 await panel.locator('[name=first]').fill('Anna');
 await panel.locator('[name=last]').fill('Muster');
 await panel.locator('[name=country]').fill('Deutschland');
 await panel.getByRole('button',{name:'Speichern',exact:true}).click();
 await expect(panel.getByRole('heading',{name:'Amazon-Wunschliste hinzufügen'})).toBeVisible();
 await expect(panel.getByRole('status')).toContainText('Gespeichert');
 const result=await page.evaluate(()=>window.__wishlistMock.writes);
 expect(result).toHaveLength(1);
 expect(result[0].table).toBe('wishlist_directory_profiles');
 expect(result[0].payload).not.toHaveProperty('lists');
});

test('estate: unauthenticated browser cannot write encrypted vault',async({page})=>{
 await isolatedEstate(page,false);await page.goto(origin+'/tools/estate/index.html');
 const result=await page.evaluate(async()=>{
  try{await EstateCloudGuard.saveEncryptedSnapshot({client:supabase.createClient(),ownerId:'owner',vaultId:'v_123',expectedStamp:null,encryptedData:{ciphertext:'x'},encryptedConfig:{ciphertext:'x'},recoveryKey:{ciphertext:'x'}})}catch(e){return e.message}
 });
 expect(result).toBe('login_required');
 expect(await page.evaluate(()=>window.__estateMock.writes.length)).toBe(0);
});
test('estate: encrypted cloud write confirmed, conflict blocks confirmation',async({page})=>{
 await isolatedEstate(page,true);await page.goto(origin+'/tools/estate/index.html');
 const result=await page.evaluate(async()=>{
  const client=supabase.createClient(),args={client,ownerId:'owner',vaultId:'v_123',expectedStamp:null,encryptedData:{ciphertext:'x'},encryptedConfig:{ciphertext:'y'},recoveryKey:{ciphertext:'z'}};
  const stamp=await EstateCloudGuard.saveEncryptedSnapshot(args);
  window.__estateMock.conflict=true;
  let conflict='';try{await EstateCloudGuard.saveEncryptedSnapshot(args)}catch(e){conflict=e.message}
  return {stamp,conflict,writes:window.__estateMock.writes.length};
 });
 expect(result).toEqual({stamp:'2026-11-15T10:00:00Z',conflict:'conflict',writes:2});
});

test('estate: browser rejects stale encrypted backup revision',async({page})=>{
 await isolatedEstate(page,true);await page.goto(origin+'/tools/estate/index.html');
 const result=await page.evaluate(async()=>{
  const client={auth:{async getUser(){return {data:{user:{id:'owner'}},error:null}}},from(){return {select(){return this},eq(){return this},async single(){return {data:{vault_id:'v',updated_at:'new',recovery_key:{ciphertext:'wrapped'}},error:null}}}}};
  let decrypts=0;
  try{await EstateCloudGuard.verifyEncryptedBackup({client,ownerId:'owner',vaultId:'v',expectedStamp:'old',key:'key',cryptoApi:{async decrypt(){decrypts++;return {entries:[]}}},validatePayload:x=>x})}
  catch(e){return {error:e.message,decrypts}}
 });
 expect(result).toEqual({error:'backup_unverified',decrypts:0});
});
test('estate: browser refuses unreadable cloud backup',async({page})=>{
 await isolatedEstate(page,true);await page.goto(origin+'/tools/estate/index.html');
 const result=await page.evaluate(async()=>{
  const client={auth:{async getUser(){return {data:{user:{id:'owner'}},error:null}}},from(){return {select(){return this},eq(){return this},async single(){return {data:{vault_id:'v',updated_at:'rev',recovery_key:{ciphertext:'wrapped'},encrypted_data:{ciphertext:'bad'},encrypted_config:{ciphertext:'bad'}},error:null}}}}};
  try{await EstateCloudGuard.verifyEncryptedBackup({client,ownerId:'owner',vaultId:'v',expectedStamp:'rev',key:'key',cryptoApi:{async decrypt(){throw Error('decrypt_failed')}},validatePayload:x=>x})}catch(e){return e.message}
 });
 expect(result).toBe('decrypt_failed');
});

test('estate: browser blocks emergency publish on mismatched recovery envelope',async({page})=>{
 await isolatedEstate(page,true);await page.goto(origin+'/tools/estate/index.html');
 const result=await page.evaluate(async()=>{
  const remote={vault_id:'v',updated_at:'rev',encrypted_data:{ciphertext:'data'},encrypted_config:{ciphertext:'config'},recovery_key:{ciphertext:'old'}};
  const client={auth:{async getUser(){return {data:{user:{id:'owner'}},error:null}}},from(){return {select(){return this},eq(){return this},async single(){return {data:remote,error:null}}}}};
  let decrypts=0;
  try{await EstateCloudGuard.verifyEncryptedBackup({client,ownerId:'owner',vaultId:'v',expectedStamp:'rev',key:'key',expectedEncryptedData:remote.encrypted_data,expectedEncryptedConfig:remote.encrypted_config,expectedRecoveryKey:{ciphertext:'new'},cryptoApi:{async decrypt(){decrypts++;return {entries:[]}}},validatePayload:x=>x})}
  catch(e){return {error:e.message,decrypts}}
 });
 expect(result).toEqual({error:'backup_unverified',decrypts:0});
});

test('estate: browser keeps existing vaults separate and refuses pending overwrite',async({page})=>{
 await isolatedEstate(page,true);await page.goto(origin+'/tools/estate/index.html');
 const result=await page.evaluate(()=>{
  const check=(local,remote)=>{try{EstateCloudGuard.assertRestoreCompatible(local,remote);return 'ok'}catch(e){return e.message}};
  return {
   different:check({version:2,vaultId:'old',pending:false},{vault_id:'new',updated_at:'r2'}),
   pending:check({version:2,vaultId:'same',pending:true,cloudStamp:'r1'},{vault_id:'same',updated_at:'r2'}),
   newDevice:check(null,{vault_id:'same',updated_at:'r2'})
  };
 });
 expect(result).toEqual({different:'vault_mismatch',pending:'conflict',newDevice:'ok'});
});

test('estate: new-device cloud recovery checks password and does not touch localStorage',async({page})=>{
 await isolatedEstate(page,true);await page.goto(origin+'/tools/estate/index.html');
 const result=await page.evaluate(async()=>{
  const remote={vault_id:'v',updated_at:'rev',recovery_key:{ciphertext:'wrapped'},encrypted_data:{ciphertext:'data'},encrypted_config:{ciphertext:'config'}};
  const client={auth:{async getUser(){return {data:{user:{id:'owner'}},error:null}}},from(){return {select(){return this},eq(){return this},async maybeSingle(){return {data:remote,error:null}}}}};
  localStorage.setItem('digital_estate_vault','existing-backup');
  const restored=await EstateCloudGuard.restoreCloudSnapshot({client,ownerId:'owner',password:'secret',cryptoApi:{
   async unwrap(){return 'key'},async decrypt(v){return v===remote.encrypted_data?{entries:[{id:'e'}]}:{ownerName:'Owner'}}
  },validatePayload:x=>x});
  return {vault:restored.config.vaultId,entries:restored.payload.entries.length,local:localStorage.getItem('digital_estate_vault')};
 });
 expect(result).toEqual({vault:'v',entries:1,local:'existing-backup'});
});

test('estate: browser refuses changed local encrypted snapshot before emergency publish',async({page})=>{
 await isolatedEstate(page,true);await page.goto(origin+'/tools/estate/index.html');
 const result=await page.evaluate(()=>{
  localStorage.setItem('digital_estate_vault','encrypted-original');
  const snapshot=localStorage.getItem('digital_estate_vault');
  localStorage.setItem('digital_estate_vault','encrypted-other-tab');
  try{EstateCloudGuard.assertLocalSnapshot(snapshot,localStorage.getItem('digital_estate_vault'));return 'unexpected'}
  catch(e){return {error:e.message,preserved:localStorage.getItem('digital_estate_vault')}}
 });
 expect(result).toEqual({error:'conflict',preserved:'encrypted-other-tab'});
});

test('estate: browser detects concurrent first local vault write',async({page})=>{
 await isolatedEstate(page,true);await page.goto(origin+'/tools/estate/index.html');
 const result=await page.evaluate(()=>{
  localStorage.removeItem('digital_estate_vault');
  const initial=localStorage.getItem('digital_estate_vault');
  localStorage.setItem('digital_estate_vault','other-tab-encrypted-vault');
  try{EstateCloudGuard.assertLocalSnapshot(initial,localStorage.getItem('digital_estate_vault'));return 'unexpected'}
  catch(e){return {error:e.message,preserved:localStorage.getItem('digital_estate_vault')}}
 });
 expect(result).toEqual({error:'conflict',preserved:'other-tab-encrypted-vault'});
});

test('estate: browser blocks conflicting legacy trustee and emergency contacts',async({page})=>{
 await isolatedEstate(page,true);await page.goto(origin+'/tools/estate/index.html');
 const result=await page.evaluate(()=>{
  const guard=EstateCloudGuard,local={entries:[],trusteeKeys:{p1:'a'.repeat(64)}},cloud={entries:[],trusteeKeys:{p1:'b'.repeat(64)}};
  const contacts={alarmPersons:[{id:'p1',contact:'first@example.invalid'}]};
  const check=(a,b,c,d)=>{try{guard.assertLegacyMergeSafe(a,b,c,d);return 'ok'}catch(e){return e.message}};
  return {key:check(local,contacts,cloud,contacts),
   contact:check(local,contacts,{entries:[],trusteeKeys:{p1:'a'.repeat(64)}},{alarmPersons:[{id:'p1',contact:'other@example.invalid'}]}),
   addition:check(local,contacts,{entries:[],trusteeKeys:{p2:'c'.repeat(64)}},{alarmPersons:[{id:'p2',contact:'new@example.invalid'}]})};
 });
 expect(result).toEqual({key:'conflict',contact:'conflict',addition:'ok'});
});

test('estate: browser rejects duplicate legacy emergency contact IDs',async({page})=>{
 await isolatedEstate(page,true);await page.goto(origin+'/tools/estate/index.html');
 const result=await page.evaluate(()=>{
  const data={entries:[],trusteeKeys:{p1:'a'.repeat(64)}};
  const people={alarmPersons:[{id:'p1',contact:'one@example.invalid'}]};
  const duplicate={alarmPersons:[...people.alarmPersons,{id:'p1',contact:'two@example.invalid'}]};
  try{EstateCloudGuard.assertLegacyMergeSafe(data,people,data,duplicate);return 'unexpected'}
  catch(e){return e.message}
 });
 expect(result).toBe('conflict');
});

test('estate: real browser crypto binds emergency envelopes to the correct trustee',async({page})=>{
 await isolatedEstate(page,true);await page.goto(origin+'/tools/estate/index.html');
 const result=await page.evaluate(async()=>{
  const C=EstateCrypto,a=C.random(),b=C.random();
  const people=[{id:'a',contact:'a@example.invalid'},{id:'b',contact:'b@example.invalid'}];
  const replica=await C.readReplica([{id:'entry',title:'Isolated fixture'}],people,{a,b});
  const opened=await C.openReplica({content:replica.content,envelope:replica.guardians[0].envelope},a);
  let swapped='unexpected',duplicate='unexpected';
  try{await C.openReplica({content:replica.content,envelope:replica.guardians[0].envelope},b)}catch{swapped='rejected'}
  try{await C.readReplica([],people,{a,b:a})}catch(e){duplicate=e.message}
  const uppercase=await C.openReplica({content:replica.content,envelope:replica.guardians[0].envelope},a.toUpperCase());
  const formatted=a.slice(0,32)+'-'+a.slice(32);
  const formattedReplica=await C.readReplica([{id:'e',title:'Formatted fixture'}],[{id:'a'}],{a:formatted});
  const formattedOpened=await C.openReplica({content:formattedReplica.content,envelope:formattedReplica.guardians[0].envelope},formatted);
  return {opened:opened.entries[0].title,uppercase:uppercase.entries[0].title,formatted:formattedOpened.entries[0].title,swapped,duplicate,unique:replica.guardians[0].hash!==replica.guardians[1].hash};
 });
 expect(result).toEqual({opened:'Isolated fixture',uppercase:'Isolated fixture',formatted:'Formatted fixture',swapped:'rejected',duplicate:'conflict',unique:true});
});

// Optional compact review images for isolated draft-PR checks when local image access is unavailable.
// Only the two synthetic, intercepted tool fixtures below call this helper.