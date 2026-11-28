// Real Wishes handlers, with only the DOM scaffold and account/storage boundary isolated.
const {test,expect}=require('playwright/test');
test.use({serviceWorkers:'block'});
const origin='http://127.0.0.1:4173';
const fixturePath='/tools/wishes/__remaining-runtime-fixture.html';
const owner='00000000-0000-4000-8000-000000000011';
const other='00000000-0000-4000-8000-000000000012';
const wishId='00000000-0000-4000-8000-000000000013';
const listId='00000000-0000-4000-8000-000000000014';
const privateTitle='Privater Wunsch Öl';
const privateNote='Private Notiz Öl';
const profileName='Synthetische Person Öl';
const otherTitle='Synthetischer Wunsch der Person';
const listTitle='Private Sammlung Öl';
const appIds='hiddenWishInfo restoreHiddenWishes undoHiddenWish hiddenProfileInfo restoreHiddenProfiles status feedCount more wishImageUrl wishTargetPrice wishQuantity wishStatus wishPreviewImage wishPreviewMeta updateWishExtrasCloud saveWishExtrasCloud wishExtrasCloudFeedback editHint url productTitle wishNote priority wishVisibility saveWish wishSaveFeedback cancelEdit wishExtrasImportPreview wishExtrasImportDetails wishExtrasImportSummary cancelWishExtrasImport wishExtrasImportFeedback previewWishExtrasImport confirmWishExtrasImport feed handle displayName bio profileAvatarUrl peopleResults peopleSearchCount editor editorNav login logout wishlistAuthStatus wishlistAuthMenu password signin email signup saveProfile copyMyProfile exportProgress exportWishes exportWishesJson backupFile backupPreview backupPreviewStatus previewBackup feedFilter feedSort wishEditorHeading peopleSearch profileFeedInfo clearPeopleSearch searchPeople reloadFeed';
const listIds='listsDashboard listWishCards listWishSearch activeListHeading wishDetailCategory wishDetailDialog listWishAssignment listWishPriority listWishCategory listWishMarker listWishSort wishDetailLists wishDetailSelect wishDetailJump wishDetailHeading wishDetailPriority wishDetailNote wishDetailDate homeRecentContent assignedTotal favoritesTotal homeProgress homeProgressFill homeProgressNote bulkResultPanel homeFavoritesContent wishListSelect editListForm editListId listTitle listDescription listTemplate listsSearch listsView listsSort editListTitle editListDescription editListCoverUrl listsStatus editListFeedback listsTotal wishesTotal bulkProgressPanel bulkStop bulkStatus bulkProgressText bulkProgressDetails bulkProgressBar bulkConfirmDialog listsContent listWishCount wishLoadMore listsViewCount listsResetFilters unassignedCount showUnassigned bulkMoveTarget bulkSelectedCount bulkSelectVisible bulkAdd bulkRemove bulkClear bulkSelectCategory bulkMove bulkHistoryList bulkHistoryEmpty bulkHistoryClear bulkResultHeading bulkResultSummary bulkResultContext bulkRetryFailed bulkSelectRemaining bulkResumeRemaining bulkConfirmTitle bulkConfirmDescription bulkConfirmSample wishViewCards wishViewCompact wishClearSelection wishShowAssigned wishSelectAssigned wishSelectUnassigned wishSelectedOnly wishSelectShown listItemsFeedback listItemsFeedbackText listItemsRetry listQuickSwitch activeListSummary listItemsNewWish editor url listItemsBack quickAllWishes quickAssignedWishes quickUnassignedWishes quickFavoriteWishes wishClearFilters bulkDismissResult bulkConfirmCancel bulkConfirmApply homeFavorites homeNewWish homeNewList newListPanel wishDetailStar wishDetailLater listWishClearFilters wishDetailSaveCategory wishDetailClose wishDetailDone listIcon listColor editListIcon editListColor editListVisibility cancelListEdit saveListChanges mobileNewWish mobileMyLists quickNewList quickAddWish quickOpenSelected createList listVisibility refreshLists';
const selects={listWishPriority:['all'],listWishCategory:['all'],listWishMarker:['all'],listWishAssignment:['assigned','global-unassigned','all'],listWishSort:['newest'],listsView:['active','all'],listsSort:['favorites'],listVisibility:['private','public'],editListVisibility:['private','public'],listTemplate:['custom'],wishListSelect:[''],bulkMoveTarget:[''],listQuickSwitch:[''],wishDetailCategory:[''],wishDetailSelect:[''],listIcon:['🎁'],editListIcon:['🎁'],listColor:['#123456'],editListColor:['#123456'],feedFilter:['all','mine','following','profile'],feedSort:['newest','priority'],priority:['1','2','3'],wishVisibility:['public','private'],wishStatus:['open','planned','fulfilled']};
const fields=new Set('listWishSearch listsSearch listTitle listDescription editListTitle editListDescription editListCoverUrl editListId url productTitle wishNote wishImageUrl wishTargetPrice wishQuantity handle displayName bio profileAvatarUrl password email peopleSearch backupFile'.split(' '));
const containers=new Set('listsDashboard listWishCards listsContent homeRecentContent homeFavoritesContent bulkHistoryList bulkResultContext bulkConfirmSample wishDetailLists bulkProgressDetails listItemsFeedback bulkProgressPanel bulkResultPanel homeProgress editor editorNav login feed peopleResults peopleSearchCount profileFeedInfo status feedCount wishPreviewMeta wishExtrasImportPreview wishExtrasImportDetails wishExtrasImportSummary backupPreview listsStatus listWishCount editListFeedback wishSaveFeedback wishExtrasCloudFeedback wishExtrasImportFeedback backupPreviewStatus exportProgress bulkStatus bulkProgressText'.split(' '));
function markup(id){
 if(Object.hasOwn(selects,id))return '<select id="'+id+'">'+selects[id].map(v=>'<option value="'+v+'">'+v+'</option>').join('')+'</select>';
 if(id==='url')return '<label for="url">Amazon URL<input id="url" type="url"></label>';
 if(fields.has(id))return '<input id="'+id+'"'+(id==='backupFile'?' type="file"':'')+'>';
 if(id==='wishPreviewImage')return '<img id="'+id+'">';
 if(id.endsWith('Dialog'))return '<dialog id="'+id+'"></dialog>';
 if(['newListPanel','wishlistAuthMenu'].includes(id))return '<details id="'+id+'"></details>';
 if(containers.has(id))return '<div id="'+id+'"></div>';
 return '<button type="button" id="'+id+'">'+id+'</button>';
}
function scaffold(){
 const ids=[...new Set((appIds+' '+listIds).split(' '))];
 const editIds=['editListId','editListTitle','editListDescription','editListCoverUrl','editListIcon','editListColor','editListVisibility','cancelListEdit','saveListChanges'];
 const edit='<form id="editListForm" hidden>'+editIds.map(id=>id==='saveListChanges'?'<button type="submit" id="saveListChanges">Save</button>':markup(id)).join('')+'</form>';
 const listSet=new Set(listIds.split(' '));
 const shared=new Set(['editor','url']);
 const listMarkup=ids.filter(id=>listSet.has(id)&&!shared.has(id)&&!editIds.includes(id)&&!['listsDashboard','editListForm'].includes(id)).map(markup).join('');
 const appMarkup=ids.filter(id=>!listSet.has(id)||shared.has(id)).map(markup).join('');
 return '<!doctype html><html lang="de"><head><title>Wishes isolated runtime</title></head><body><header></header><main>'+appMarkup+'<section id="listsDashboard">'+listMarkup+edit+'</section></main></body></html>';
}
async function boot(page){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const blockedWrites=[];
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(!['GET','HEAD'].includes(request.method())){blockedWrites.push({method:request.method(),url:request.url()});return route.abort();}
  if(url.origin!==origin)return route.abort();
  if(url.pathname===fixturePath)return route.fulfill({contentType:'text/html',body:scaffold()});
  // Notifications are irrelevant to these four paths; never replace the handlers or translation module.
  if(url.pathname==='/shared/toolya/platform.mjs')return route.fulfill({contentType:'text/javascript',body:'export const notify=()=>{}; export const buddy={confirm:async()=>{throw Error("Unexpected buddy confirmation")}};'});
  if(url.pathname==='/tools/wishes/toolya-client.mjs')return route.fulfill({contentType:'text/javascript',body:'export const db=window.__wishRuntime.db;'});
  return route.continue();
 });
 await page.goto(origin+fixturePath+'?lang=de');
 await page.evaluate(async data=>{
  const {owner,other,wishId,listId,privateTitle,privateNote,profileName,otherTitle,listTitle}=data;
  const profile={user_id:owner,handle:'fixture_owner',display_name:'Private Person Öl',bio:'Private Biografie Öl'};
  const person={user_id:other,handle:'fixture_person',display_name:profileName,bio:'Synthetische Biografie Öl'};
  const makeWish=(id,user,title,note,visibility,p)=>({id,user_id:user,priority:2,created_at:'2026-01-01T00:00:00Z',note,visibility,wishlist_products:{title,asin:'B000000001',marketplace:'amazon.de',image_url:null,price:null,description:null},wishlist_profiles:{display_name:p.display_name,handle:p.handle}});
  const tables={wishlist_profiles:[profile,person],wishlist_wishes:[makeWish(wishId,owner,privateTitle,privateNote,'private',profile),makeWish('fixture-other-wish',other,otherTitle,'Synthetische Notiz','public',person)],wishlist_lists:[{id:listId,user_id:owner,title:listTitle,description:privateNote,icon:'🎁',color:'#123456',visibility:'private',archived:false,created_at:'2026-01-01T00:00:00Z'}],wishlist_list_items:[{list_id:listId,wish_id:wishId,user_id:owner}],wishlist_wish_extras:[],wishlist_follows:[]};
  const writes=[],reads=[];
  const fixture={tables,writes,reads,searchFails:false};
  const db={auth:{async getUser(){return {data:{user:{id:owner,email:'fixture@example.invalid'}},error:null}},onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}}}},from(table){
   if(!Object.hasOwn(tables,table))throw Error('Unexpected fixture table '+table);
   const filters=[];let range=null,limit=null,search=null,columns=null;
   const q={select(value){columns=value;return q},eq(k,v){filters.push([k,[v]]);return q},in(k,v){filters.push([k,v]);return q},is(k,v){filters.push([k,[v]]);return q},or(value){search=value;return q},order(){return q},range(a,b){range=[a,b];return q},limit(n){limit=n;return q}};
   for(const method of ['insert','update','delete','upsert'])q[method]=()=>{writes.push({table,method});throw Error('Unexpected fixture write '+table+' '+method)};
   function result(single=false){
    reads.push({table,filters:structuredClone(filters),search,columns});
    if(table==='wishlist_profiles'&&search&&fixture.searchFails)return {data:null,error:{message:'Synthetic read failure'}};
    let rows=tables[table].filter(r=>filters.every(([k,values])=>values.includes(r[k])));
    if(search){const term=search.match(/ilike\.%([^%]+)%/)?.[1]?.toLowerCase()||'';rows=rows.filter(r=>[r.handle,r.display_name].some(v=>v?.toLowerCase().includes(term)));}
    if(range)rows=rows.slice(range[0],range[1]+1);if(limit!==null)rows=rows.slice(0,limit);
    return {data:structuredClone(single?(rows[0]??null):rows),error:null};
   }
   q.then=(resolve,reject)=>Promise.resolve(result()).then(resolve,reject);q.maybeSingle=async()=>result(true);q.single=async()=>result(true);return q;
  }};
  fixture.db=db;window.__wishRuntime=fixture;
  await import('/shared/toolya/i18n/wishes-entry.mjs');
  await import('/tools/wishes/app.mjs');
 },{owner,other,wishId,listId,privateTitle,privateNote,profileName,otherTitle,listTitle});
 await expect(page.locator('#feed .item').filter({hasText:privateTitle})).toHaveCount(1);
 await expect(page.locator('#listsContent [data-list-id="'+listId+'"]')).toHaveCount(1);
 expect(errors).toEqual([]);
 return {errors,blockedWrites};
}
const state=page=>page.evaluate(()=>JSON.stringify(window.__wishRuntime.tables));
const noWrites=async(page,before,diagnostics)=>{expect(await state(page)).toBe(before);expect(await page.evaluate(()=>window.__wishRuntime.writes)).toEqual([]);expect(diagnostics.errors).toEqual([]);expect(diagnostics.blockedWrites).toEqual([]);};
async function locale(page,lang){await page.locator('[data-wishes-locale="'+lang+'"]').click();await expect(page.locator('html')).toHaveAttribute('lang',lang);}
async function cancelDialog(page,action,expected){const pending=page.waitForEvent('dialog',{timeout:5000});const click=action.click();const dialog=await pending;const actual={type:dialog.type(),message:dialog.message()};await dialog.dismiss();await click;expect(actual).toEqual({type:'confirm',message:expected});}

test('i18n runtime: own wish removal cancellation preserves private wish', {annotation:{type:'toolya-runtime-message-v2',description:JSON.stringify({schemaVersion:2,id:'wishes.own.remove'})}},async({page})=>{
 const errors=await boot(page),before=await state(page);
 const card=page.locator('#feed .item').filter({has:page.locator('strong').filter({hasText:privateTitle})});
 // The remove action is the last button on an owned feed card; verify its German label first.
 const remove=card.locator('button').last();await expect(remove).toHaveText('Wunsch entfernen');
 for(const lang of ['de','en','de']){
  await locale(page,lang);
  await cancelDialog(page,remove,lang==='en'?'Remove this wish?':'Diesen Wunsch wirklich entfernen?');
  await expect(card.locator(':scope > strong')).toHaveText(privateTitle);
  await expect(card).toContainText(privateNote);await expect(remove).toBeEnabled();
  await noWrites(page,before,errors);
 }
});

test('i18n runtime: actual people search failure has bilingual status', {annotation:{type:'toolya-runtime-message-v2',description:JSON.stringify({schemaVersion:2,id:'wishes.people-search.failed'})}},async({page})=>{
 const errors=await boot(page),before=await state(page);
 await page.evaluate(()=>{window.__wishRuntime.searchFails=true;});
 for(const lang of ['de','en','de']){
  await locale(page,lang);await page.locator('#peopleSearch').fill('');
  await expect(page.locator('#peopleSearchCount')).toHaveText('');
  await page.locator('#peopleSearch').fill('fixture');
  const count=await page.evaluate(()=>window.__wishRuntime.reads.filter(r=>r.search).length);
  await page.locator('#searchPeople').click();
  await expect(page.locator('#peopleSearchCount')).toHaveText(lang==='en'?'Search failed.':'Suche fehlgeschlagen.');
  await expect(page.locator('#searchPeople')).toBeEnabled();
  await expect(page.locator('#peopleResults')).not.toHaveAttribute('aria-busy','true');
  expect(await page.evaluate(()=>window.__wishRuntime.reads.filter(r=>r.search).length)).toBe(count+1);
  await expect(page.locator('#peopleSearch')).toHaveValue('fixture');await noWrites(page,before,errors);
 }
});

test('i18n runtime: view wishes opens actual profile-filtered feed', {annotation:{type:'toolya-runtime-message-v2',description:JSON.stringify({schemaVersion:2,id:'wishes.people-search.view'})}},async({page})=>{
 const errors=await boot(page),before=await state(page);
 for(const lang of ['de','en','de']){
  await locale(page,lang);await page.locator('#peopleSearch').fill('');
  await expect(page.locator('#peopleResults .item')).toHaveCount(0);
  await page.locator('#peopleSearch').fill('fixture_person');
  const searches=await page.evaluate(()=>window.__wishRuntime.reads.filter(r=>r.search).length);
  await page.locator('#searchPeople').click();
  await expect.poll(()=>page.evaluate(()=>window.__wishRuntime.reads.filter(r=>r.search).length)).toBe(searches+1);
  await expect(page.locator('#searchPeople')).toBeEnabled();
  const item=page.locator('#peopleResults .item').filter({hasText:profileName});
  await expect(item.locator('strong')).toContainText(profileName);
  const view=item.locator('button').first();await expect(view).toHaveText(lang==='en'?'View wishes':'Wünsche ansehen');
  const count=await page.evaluate(()=>window.__wishRuntime.reads.length);
  await view.click();await expect(page.locator('#feedFilter')).toHaveValue('profile');
  await expect(page.locator('#feed .item > strong').first()).toHaveText(otherTitle);
  await expect(page.locator('#feed .item')).toHaveCount(1);
  await expect(page.locator('#feed')).not.toHaveAttribute('aria-busy','true');
  await expect(page.locator('#feed .item').filter({hasText:privateTitle})).toHaveCount(0);
  await expect(page).toHaveURL(/profile=fixture_person/);
  expect(await page.evaluate(({count,other})=>window.__wishRuntime.reads.slice(count).some(r=>r.table==='wishlist_wishes'&&r.filters.some(([k,v])=>k==='user_id'&&v.includes(other))),{count,other})).toBe(true);
  await noWrites(page,before,errors);
  await page.locator('#feedFilter').selectOption('all');await expect(page.locator('#feed .item').filter({hasText:privateTitle})).toHaveCount(1);
  await expect(page.locator('#feed')).not.toHaveAttribute('aria-busy','true');
  await noWrites(page,before,errors);
 }
});

test('i18n runtime: collection public visibility confirmation cancels without writes', {annotation:{type:'toolya-runtime-message-v2',description:JSON.stringify({schemaVersion:2,id:'wishes.collection.publish'})}},async({page})=>{
 const errors=await boot(page),before=await state(page);
 const card=page.locator('#listsContent [data-list-id="'+listId+'"]');
 await card.getByRole('button',{name:'Gestalten',exact:true}).click();
 const form=page.locator('#editListForm');await expect(form).toBeVisible();
 await expect(form.locator('#editListTitle')).toHaveValue(listTitle);
 await form.locator('#editListVisibility').selectOption('public');
 for(const lang of ['de','en','de']){
  await locale(page,lang);
  await cancelDialog(page,form.locator('#saveListChanges'),lang==='en'?'Make this collection public? Anyone with the link can see its title, description and all assigned wishes, including notes.':'Sammlung öffentlich freigeben? Jeder mit dem Link kann Titel, Beschreibung und alle zugeordneten Wünsche einschließlich Notizen sehen.');
  await expect(form).toBeVisible();await expect(form.locator('#editListVisibility')).toHaveValue('public');
  await expect(form.locator('#editListTitle')).toHaveValue(listTitle);await expect(form.locator('#editListDescription')).toHaveValue(privateNote);
  await noWrites(page,before,errors);
 }
});
