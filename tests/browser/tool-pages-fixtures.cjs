// Real Toolya HTML UI in Chromium. No external network, real account or database.
const {test,expect}=require('playwright/test');
const origin='http://127.0.0.1:4173';
const tools=[
  {path:'/tools/car/index.html',title:'Autokosten-Rechner',tool:'autokosten-reifenwechsel',form:'#carName'},
  {path:'/tools/budget/index.html',title:'Haushaltsbuch mit Kassenbon-Scanner',tool:'haushaltsbuch-kassenbon',form:'#receiptTitle'}
];
async function isolated(page,authenticated,displayCss=false,initialSnapshot=null){
  const outbound=[];
  page.on('pageerror',error=>console.log('[UI pageerror]',error.message));
  page.on('console',msg=>{if(msg.text().includes('[mock rpc]'))console.log('[browser]',msg.text());});
  await page.route('**/*',async route=>{
    const url=route.request().url();
    if(url.startsWith('http://127.0.0.1:4173/')){
      if(/^\/assets\/vendor\/supabase-2\.(?:57\.0|119\.2)\.js$/.test(new URL(url).pathname)){
        return route.fulfill({status:200,contentType:'text/javascript',body:`
          window.__toolyaMock={writes:[],signedIn:${authenticated},fixture:${JSON.stringify(initialSnapshot)}};
          window.supabase={createClient(){
            const m=window.__toolyaMock;
            return {
              auth:{
                async getUser(token){if(token!==undefined&&token!=='ui-fixture-token:'+(m.userId||'ui-fixture-user'))throw Error('invalid token');return {data:{user:m.signedIn?{id:m.userId||'ui-fixture-user',email:'mock@example.invalid',is_anonymous:false}:null},error:null}},
                async getSession(){return {data:{session:m.signedIn?{access_token:'ui-fixture-token:'+(m.userId||'ui-fixture-user'),user:{id:m.userId||'ui-fixture-user'}}:null},error:null}},
                onAuthStateChange(listener){
                  if(m.fixture?.__recovery)(m.authListeners??=[]).push(listener);
                   queueMicrotask(()=>listener('INITIAL_SESSION',m.signedIn?{access_token:'ui-fixture-token:'+(m.userId||'ui-fixture-user'),user:{id:m.userId||'ui-fixture-user'}}:null));
                  return {data:{subscription:{unsubscribe(){}}}};
                },
                async signOut(){m.signedIn=false;return {error:null}},
                async signInWithPassword(){m.signInCalls=(m.signInCalls||0)+1;if(m.rejectSignIn)return {data:null,error:{message:'Synthetic login rejection'}};m.signedIn=true;return {data:{user:{id:'ui-fixture-user'}},error:null}},
                async signUp({options}){m.signUpCalls=(m.signUpCalls||0)+1;m.confirmationRedirect=options?.emailRedirectTo;return {data:{session:null},error:null}}
              },
              from(table){
                if(table==='wg_spaces'&&m.fixture?.__wg){
                  return {select(){return this},eq(){return this},async single(){m.wgReads=(m.wgReads||0)+1;return {data:m.fixture.__wg,error:null}},
                   update(){m.writes.push({table,operation:'update'});throw Error('Unexpected WG design-fixture write')},
                   insert(){m.writes.push({table,operation:'insert'});throw Error('Unexpected WG design-fixture write')},
                   delete(){m.writes.push({table,operation:'delete'});throw Error('Unexpected WG design-fixture write')}};
                }
                if(m.fixture?.__dashboard && ['dashboard_tasks','dashboard_reminders'].includes(table)){
                  const rows=table==='dashboard_tasks'?[{
                    id:'fixture-task',user_id:'ui-fixture-user',title:'Isolierte Aufgabe mit langem Text für die Prüfung der mobilen Bedienfläche und der Schaltfläche zum Entfernen',
                    completed:false,revision:1,deleted_at:null,due_at:null,created_at:'2026-11-20T12:00:00Z'
                  }]:[{
                    id:'fixture-reminder',user_id:'ui-fixture-user',title:'Isolierte Erinnerung mit langem Text',
                    completed:false,revision:1,deleted_at:null,due_at:'2030-01-01T12:00:00Z',created_at:'2026-11-20T12:00:00Z'
                  }];
                  const q={select(){return q},eq(){return q},is(){return q},order(){return q},async limit(){return {data:rows,error:null}}};
                  return q;
                }
                if(m.fixture?.__wishDirectory && ['wishlist_directory_profiles','wishlist_directory_lists','wishlist_card_drafts'].includes(table)){
                  const read={select(){return read},order(){return Promise.resolve({data:[],error:null})}};
                  for(const method of ['insert','update','upsert','delete'])read[method]=()=>{m.writes.push({table,method});throw Error('Unexpected wishlist draft write')};
                  return read;
                }
                if(table!=='user_data')throw Error('unexpected table '+table);
                return {select(){return this},eq(key,value){if(key==='tool')this.tool=value;return this},async maybeSingle(){return {data:m.fixture&&!m.fixture.__dashboard?{id:1,user_id:'ui-fixture-user',tool:this.tool,data:m.fixture,revision:1}:null,error:null}}};
              },
              rpc(name,args){return {async setHeader(header,value){
                if(!m.signedIn||header!=='Authorization'||value!=='Bearer ui-fixture-token:'+(m.userId||'ui-fixture-user'))throw Error('invalid authorization');
                if(name!=='toolya_save_snapshot')throw Error('unexpected RPC '+name);
                console.log('[mock rpc]',name,JSON.stringify(args).slice(0,220));
                // Mirror the revision compare-and-swap contract of the isolated cloud RPC.
                const current=m.cloudRevision??(m.fixture&&!m.fixture.__dashboard?1:null);
                if(args.p_expected_revision!==current)return {data:null,error:{code:'40001',message:'fixture revision conflict'}};
                m.writes.push(JSON.parse(JSON.stringify(args)));
                m.cloudRevision=(current??0)+1;
                return {data:[{data:args.p_data,revision:m.cloudRevision}],error:null};
              }};}
            };
          }};
        `});
      }
      return route.continue();
    }
    // Only design checks allow the existing display-only Tailwind CDN; application traffic stays intercepted.
    if(displayCss && new URL(url).hostname==='cdn.tailwindcss.com' && route.request().method()==='GET')return route.continue();
    // Chart.js is a display-only dependency. Replace its CDN script with a
    // deterministic inert chart to keep the real budget UI executable offline.
    if(url.startsWith('https://cdn.jsdelivr.net/npm/chart.js')){
      return route.fulfill({status:200,contentType:'text/javascript',
        body:'window.Chart=class{constructor(ctx,config){this.data=config.data;this.options=config.options}update(){}destroy(){}};'});
    }
    outbound.push(url);
    return route.abort();
  });
  return outbound;
}
async function isolatedWishlist(page,authenticated,profiles=[],detailError=false){
 await page.route('**/*',async route=>{
  const url=route.request().url();
  if(url.startsWith(origin)&&!/\/assets\/vendor\/supabase-2\.(?:57\.0|119\.2)\.js$/.test(url))return route.continue();
  if(url.includes('supabase.min.js')||/\/assets\/vendor\/supabase-2\.(?:57\.0|119\.2)\.js$/.test(url))return route.fulfill({status:200,contentType:'text/javascript',body:`
   window.__wishlistMock={user:${authenticated?"{id:'owner',email:'owner@example.invalid',is_anonymous:false}":"null"},writes:[],reads:0,searchError:false,detailError:${detailError},empty:false};
   window.supabase={createClient(){const m=window.__wishlistMock;return {
    auth:{
     async getUser(){m.reads++;return {data:{user:m.user},error:null}},
     onAuthStateChange(listener){queueMicrotask(()=>listener('INITIAL_SESSION',m.user?{access_token:'wishlist-fixture-token',user:m.user}:null));return {data:{subscription:{unsubscribe(){}}}}},
     async signOut(){m.user=null;return {error:null}}
    },
    rpc(name){if(name==='get_wishlist_public_profile')return Promise.resolve(m.detailError?{data:null,error:{message:'Synthetic detail outage'}}:{data:${JSON.stringify(profiles[0]||null)},error:null});if(name==='search_wishlist_directory'&&m.searchError)return Promise.resolve({data:null,error:{message:'Isolated unavailable'}});if(name==='search_wishlist_directory'&&m.empty)return Promise.resolve({data:[],error:null});return Promise.resolve({data:['search_wishlist_profiles','search_wishlist_directory'].includes(name)?${JSON.stringify(profiles)}:(name==='wishlist_directory_filters'?{countries:[],occasions:[],interests:[]}:[]),error:null})},
    from(table){return {
     select(){return this},eq(){return this},order(){return this},then(resolve){return Promise.resolve({data:[],error:null}).then(resolve)},limit(){return Promise.resolve({data:table==='wishlist_directory'?${JSON.stringify(profiles)}:[],error:null})},
     async maybeSingle(){if(table==='wishlist_directory'&&m.detailError)return {data:null,error:{message:'Synthetic detail outage'}};return {data:table==='wishlist_directory'?${JSON.stringify(profiles[0]||null)}:null,error:null}},
     upsert(payload){m.writes.push({table,payload});return {select(){return this},async single(){return {data:{user_id:'owner'},error:null}}}},
     insert(payload){m.writes.push({table,payload});return {select(){return this},async single(){return {data:{id:'11111111-1111-4111-8111-111111111111',...payload},error:null}}}}
    }},
    functions:{async invoke(){return {data:{status:'failed'},error:null}}}
   }}};
  `});
  return route.abort();
 });
}
async function isolatedEstate(page,authenticated){
 await page.route('**/*',async route=>{
  const url=route.request().url();
  if(url.startsWith(origin)){
   if(/^\/assets\/vendor\/supabase-2\.(?:57\.0|119\.2)\.js$/.test(new URL(url).pathname))
    return route.fulfill({status:200,contentType:'text/javascript',body:`
     window.__estateMock={user:${authenticated?"{id:'owner',email:'owner@example.invalid',is_anonymous:false}":"null"},writes:[],conflict:false};
     window.supabase={createClient(){const m=window.__estateMock;return {
      auth:{async getUser(){return {data:{user:m.user},error:null}},async getSession(){return {data:{session:null}}},onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}}}},
      from(table){if(table!=='vault_cloud_snapshots')throw Error('unexpected table');return {
       select(){return this},eq(){return this},update(data){this.payload=data;return this},insert(data){this.payload=data;return this},
       async maybeSingle(){return {data:null,error:null}},
       then(resolve,reject){m.writes.push(this.payload);return Promise.resolve({data:m.conflict?[]:[{updated_at:'2026-11-15T10:00:00Z'}],error:null}).then(resolve,reject)}
      }}
     }}};
    `});
   return route.continue();
  }
  return route.abort();
 });
}
async function isolatedEstateDraft(page){
 const outbound=[],actions=[];
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin===origin){
   if(/^\/assets\/vendor\/supabase-2\.(?:57\.0|119\.2)\.js$/.test(url.pathname))return route.fulfill({contentType:'text/javascript',body:`
    const user={id:'fixture-estate-owner',email:'estate@example.invalid',is_anonymous:false};
    const session={access_token:'synthetic-estate-token',user};
    const state=window.__estateDraftMock={writes:[],remote:null};
    const db={auth:{
      async getUser(){return {data:{user},error:null}},
      async getSession(){return {data:{session},error:null}},
      async signInWithPassword(){return {data:{user,session},error:null}},
      onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}}}
    },from(table){
      if(table!=='vault_cloud_snapshots')throw Error('Unexpected estate fixture table');
      let write=null;
      const q={select(){return q},eq(){return q},insert(v){write=v;return q},update(v){write=v;return q},
        async maybeSingle(){return {data:state.remote,error:null}},
        async single(){return {data:state.remote,error:null}},
        then(resolve,reject){
          if(!write)return Promise.resolve({data:[],error:null}).then(resolve,reject);
          state.writes.push(structuredClone(write));state.remote={...state.remote,...structuredClone(write)};
          return Promise.resolve({data:[{updated_at:state.remote.updated_at}],error:null}).then(resolve,reject);
        }};
      return q;
    }};
    window.supabase={createClient:()=>db};
   `});
   return route.continue();
  }
  if(url.hostname==='yheogmeaosuigyaxkwth.supabase.co'&&url.pathname==='/functions/v1/estate-emergency'){
   const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'content-type, apikey, authorization'};
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
   const action=route.request().postDataJSON()?.action;actions.push(action);
   if(!['status','publish'].includes(action))return route.fulfill({status:400,headers,json:{error:'Unexpected fixture action'}});
   return route.fulfill({headers,json:{status:'normal',version:1,notifications:false}});
  }
  outbound.push(url.href);
  return route.abort();
 });
 return {outbound,actions};
}
module.exports={origin,tools,isolated,isolatedWishlist,isolatedEstate,isolatedEstateDraft};
