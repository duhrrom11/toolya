const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parseHTML}=require('linkedom');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'../..',p),'utf8');
// Synthetic account state; no live identity, token or network calls.
const fixture={error:false,recovery:false,user:{id:'fixture-account',email:'info@toolya.app',email_confirmed_at:'2026-01-01T00:00:00Z',app_metadata:{toolya_stats_admin:true}}};
test('operator view requires verified email and trusted admin metadata, not editable metadata',async()=>{
 const {isOperatorDashboard}=await import('../../dashboard/modules/operator-dashboard.mjs');
 assert.equal(isOperatorDashboard(fixture),true);
 for(const state of [null,{}, {error:false,recovery:false,user:null},{...fixture,error:true},{...fixture,recovery:true},
  {...fixture,user:{...fixture.user,is_anonymous:true}},{...fixture,user:{...fixture.user,email_confirmed_at:null}},
  {...fixture,user:{...fixture.user,email:'other@example.invalid'}},
  {...fixture,user:{...fixture.user,app_metadata:{role:'admin'}}},
  {...fixture,user:{...fixture.user,app_metadata:{},user_metadata:{toolya_stats_admin:true}}},
  {...fixture,user:{...fixture.user,app_metadata:{toolya_stats_admin:'true'}}}])assert.equal(isOperatorDashboard(state),false);
});
test('standard dashboard DOM remains unchanged; operator surface is reversible and localized',async()=>{
 const {syncOperatorDashboard}=await import('../../dashboard/modules/operator-dashboard.mjs');
 const {document}=parseHTML('<html><body><main id="main"><h1 id="welcome-heading">Mein Dashboard</h1><section id="calendar-heading">calendar</section><section id="fav-heading">favorites</section></main></body></html>');
 const main=document.getElementById('main'),original=main.outerHTML;
 syncOperatorDashboard(document,null);assert.equal(main.outerHTML,original);
 syncOperatorDashboard(document,{...fixture,user:{...fixture.user,app_metadata:{}}});assert.equal(main.outerHTML,original);
 syncOperatorDashboard(document,fixture);
 assert.ok(document.getElementById('toolya-operator-dashboard'));
 assert.equal(document.querySelectorAll('#toolya-operator-dashboard').length,1);
 assert.equal(document.getElementById('calendar-heading').textContent,'calendar');
 assert.equal(document.getElementById('operator-dashboard-heading').textContent,'Toolya Control Center');
 const quick=document.querySelectorAll('.operator-quick button');assert.equal(quick.length,1);
 [...document.querySelectorAll('.operator-nav button')].find(b=>b.textContent==='Amazon').click();assert.match(document.querySelector('.operator-panel').textContent,/Listenfinder/);
 ([...document.querySelectorAll('.operator-nav button')].find(b=>b.textContent==='Social Media')).click();assert.match(document.querySelector('.operator-panel').textContent,/Social-Media-Statistiken/);
 syncOperatorDashboard(document,fixture);assert.equal(document.querySelectorAll('#toolya-operator-dashboard').length,1);
 syncOperatorDashboard(document,fixture,'en');assert.match(document.querySelector('.operator-panel').textContent,/Daily briefing/);
 syncOperatorDashboard(document,{...fixture,user:{...fixture.user,id:'different-account',email:'different@example.invalid',app_metadata:{}}});
 assert.equal(main.outerHTML,original);
 syncOperatorDashboard(document,fixture);syncOperatorDashboard(document,null);
 assert.equal(main.outerHTML,original);
});
test('finder pagination, filtering, CSV import and formula-safe export',async()=>{
 const {compactResults,parseCsv,normalizeImport,csvExport,sections,validateWorkspace}=await import('../../dashboard/modules/operator-control-center.mjs');
 const rows=Array.from({length:123},(_,i)=>({name:'List '+i,country:i%2?'DE':'FR',status:'new'}));
 assert.equal(compactResults(rows,'',25,0).rows.length,25);
 assert.equal(compactResults(rows,'',25,99).rows.length,23);
 assert.equal(compactResults(rows,'DE',10,0).count,61);
 assert.equal(compactResults(rows,'missing',50,2).rows.length,0);
 assert.equal(compactResults(rows,'',999,0).rows.length,25);
 assert.deepEqual(parseCsv('name,views\r\n"one, two",12\r\n'),[{name:'one, two',views:'12'}]);
 assert.deepEqual(parseCsv('Name;Likes\nA;10'),[{Name:'A',Likes:'10'}]);
 assert.throws(()=>parseCsv('a,b\n"unclosed'));
 assert.throws(()=>normalizeImport({}));
 assert.equal(normalizeImport([{views:0}])[0].views,'0');
 assert.match(csvExport([{name:'=1+1'}]),/"'=1\+1"/);
 assert.equal(new Set(sections.map(s=>s[0])).size,28);
 assert.deepEqual(validateWorkspace({records:[],social:{Instagram:[{views:0,likes:null}]}}),{records:[],social:{Instagram:[{views:'0',likes:''}]}});
 assert.throws(()=>validateWorkspace({records:[{section:'invalid',text:'x',type:'note',done:false}],social:{}}));
});
test('dashboard integrates scoped operator assets without replacing existing sections',()=>{
 const html=read('dashboard/index.html'),css=read('dashboard/operator-dashboard.css');
 assert.match(html,/modules\/operator-dashboard\.mjs/);
 assert.match(html,/operator-dashboard\.css/);
 for(const id of ['calendar-grid','calendar-agenda','favorites','recent','settingsModal'])assert.ok(html.includes('id="'+id+'"'));
 assert.doesNotMatch(css,/^\s*(?:body|main|a|button|:root)\s*\{/m);
});

test('social summaries use provider aggregation, dated windows and observed values only',async()=>{
 const {summarizeEvolution,groupSocialRows,numeric,isoDay,METRIC_CATALOG}=await import('../../dashboard/modules/operator-social-analytics.mjs');
 const v='Instagram Evolution > Views',f='Instagram Evolution > Followers',a='Instagram Evolution > Feed Posts Engagement timeline';
 const row=(day,values)=>({Bereich:'evolution',Status:'ok',Zeitraum:'2026-11-03 – 2026-12-02','Provider dimension':day,...values});
 const rows=[row('20261103',{[v]:'100',[f]:1}),row('20261129',{[v]:'0',[f]:'2',[a]:4}),row('20261201',{[v]:'5',[f]:'3',[a]:8}),row('20261202',{[v]:null,[f]:''}),row('20261201',{[v]:'5'}),{...row('20261201',{[v]:900}),Bereich:'posts'}];
 const result=summarizeEvolution(rows,'Instagram',7);
 assert.deepEqual(result.period,{start:'2026-11-26',end:'2026-12-02',days:7,sourceStart:'2026-11-03',sourceEnd:'2026-12-02'});
 const metric=(k,r=result)=>r.metrics.find(m=>m.key===k);
 assert.equal(metric(v).value,5);assert.equal(metric(v).observations,2);assert.equal(metric(f).value,3);assert.equal(metric(a).value,6);
 assert.equal(metric(v,summarizeEvolution(rows,'Instagram',30)).value,105);
 assert.equal(metric(v,summarizeEvolution([...rows,row('20261201',{[v]:6})],'Instagram',7)).value,null);
 assert.equal(metric('Instagram Evolution > Feed Posts Saved').value,null);
 assert.equal(numeric(''),null);assert.equal(numeric(null),null);assert.equal(numeric('0'),0);assert.equal(numeric('1,2'),null);assert.equal(isoDay('20260230'),null);
 assert.equal(groupSocialRows(rows,'900','posts')[0].rows.length,1);
 assert.equal(Object.keys(METRIC_CATALOG).length,7);
 assert.deepEqual(summarizeEvolution([{views:3}],'Other',7),{period:null,metrics:[]});
});
test('verified admin automatically loads existing private snapshot and renders charts from mock cloud',async()=>{
 const {syncOperatorDashboard}=await import('../../dashboard/modules/operator-dashboard.mjs');
 const {document,window}=parseHTML('<html><body><main id="main"><h1 id="welcome-heading">Dashboard</h1></main></body></html>');
 const row={user_id:fixture.user.id,tool:'operator-control-center',revision:1,data:{records:[],social:{Facebook:[{Bereich:'evolution',Status:'ok',Zeitraum:'2026-11-03 – 2026-12-02','Provider dimension':'20261201','Facebook Evolution > Page Views':'17'}]}}};
 const query={select(){return this;},eq(){return this;},async maybeSingle(){return {data:row,error:null};}};
 let reads=0;
 window.toolyaAccountClient={auth:{getUser:async()=>({data:{user:fixture.user},error:null})},from(name){assert.equal(name,'user_data');reads++;return query;},rpc(){throw Error('No writes in read test');}};
 syncOperatorDashboard(document,fixture);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(reads,6); // Workspace plus five owner-verified saved reports.
 ([...document.querySelectorAll('.operator-nav button')].find(b=>b.textContent==='Social Media')).click();
 assert.match(document.querySelector('.operator-social-summary').textContent,/Page Views/);
 assert.match(document.querySelector('.operator-social-summary').textContent,/17/);
 assert.ok(document.querySelector('.operator-trend svg'));
 assert.match(document.querySelector('.operator-social-summary').textContent,/2026-12-02/);
 syncOperatorDashboard(document,null);
 assert.equal(document.getElementById('toolya-operator-dashboard'),null);
});

test('structured private registers validate amounts, currencies, goals, newsletter metrics and affiliate URLs',async()=>{
 const {validateRegisterRow,validateRegisters,financeSummary,goalProgress,affiliateProductLink,safeHttps,datedEntries,approvalEntries,searchRegisters,moneyCents}=await import('../../dashboard/modules/operator-registers.mjs');
 const row=(id,amount,direction,currency='EUR')=>({id,title:'Fixture '+id,date:'2026-12-01',direction,amount,currency,category:'test'});
 const finance=[validateRegisterRow('finance',row('a','10,50','income')),validateRegisterRow('finance',row('b','2.25','expense')),validateRegisterRow('finance',row('c','3','income','USD'))];
 assert.deepEqual(financeSummary(finance),[{currency:'EUR',income:1050,expense:225,net:825},{currency:'USD',income:300,expense:0,net:300}]);
 assert.equal(moneyCents('1,005'),null);assert.equal(moneyCents('0.01'),1);
 assert.throws(()=>validateRegisterRow('finance',row('d','-5','income')));
 assert.throws(()=>validateRegisterRow('finance',row('d','0','expense')));
 assert.throws(()=>validateRegisterRow('finance',{...row('d','5','income'),date:'2026-02-30'}));
 assert.equal(affiliateProductLink('b007459mh6'),'https://www.amazon.de/dp/B007459MH6?tag=duhrrom-21');
 assert.equal(affiliateProductLink('javascript:'),'');assert.equal(safeHttps('https://user:pass@example.org/'),'');assert.equal(safeHttps('javascript:alert(1)'),'');
 const goal=validateRegisterRow('goals',{id:'g',title:'Fixture goal',unit:'views',target:'100',current:'35',status:'review',date:'2026-12-15'});
 assert.deepEqual(goalProgress(goal),{target:100,current:35,percent:35});
 assert.throws(()=>validateRegisterRow('goals',{...goal,target:'0'}));
 assert.throws(()=>validateRegisterRow('newsletter',{id:'n',title:'Fixture campaign',language:'en',status:'draft',delivered:'3',opened:'4'}));
 const registers=validateRegisters({finance,goals:[goal]});
 assert.equal(approvalEntries(registers).length,1);assert.equal(datedEntries(registers).length,4);assert.equal(searchRegisters(registers,'fixture goal').length,1);
 assert.throws(()=>validateRegisters({goals:[goal,goal]}));assert.throws(()=>validateRegisters({other:[]}));
 const {validateWorkspace}=await import('../../dashboard/modules/operator-control-center.mjs');
 assert.deepEqual(validateWorkspace({records:[],social:{}}),{records:[],social:{}});
 assert.deepEqual(validateWorkspace({records:[],social:{},registers}).registers,registers);
});
test('structured finance and goals render without provider requests',async()=>{
 const {syncOperatorDashboard}=await import('../../dashboard/modules/operator-dashboard.mjs');
 const {document,window}=parseHTML('<html><body><main id="main"><h1 id="welcome-heading">Dashboard</h1></main></body></html>');
 const row={user_id:fixture.user.id,tool:'operator-control-center',revision:1,data:{records:[],social:{},registers:{
  finance:[{id:'a',title:'Fixture income',date:'2026-12-01',direction:'income',amount:'10.00',currency:'EUR',category:'test'}],
  goals:[{id:'g',title:'Fixture goal',unit:'views',target:'100',current:'25',status:'review',date:'2026-12-15'}]}}};
 const query={select(){return this;},eq(){return this;},async maybeSingle(){return {data:row,error:null};}};
 window.toolyaAccountClient={auth:{getUser:async()=>({data:{user:fixture.user},error:null})},from(){return query;},rpc(){throw Error('No writes');}};
 syncOperatorDashboard(document,fixture);await new Promise(resolve=>setImmediate(resolve));
 const open=title=>[...document.querySelectorAll('.operator-nav button')].find(b=>b.textContent===title).click();
 open('Finanzen');assert.match(document.querySelector('.operator-panel').textContent,/Einnahmen & Ausgaben/);assert.match(document.querySelector('.operator-panel').textContent,/Fixture income/);
 open('Ziele');assert.ok(document.querySelector('.operator-goal-progress'));assert.match(document.querySelector('.operator-panel').textContent,/25.0%/);
 open('Freigaben');assert.match(document.querySelector('.operator-panel').textContent,/Fixture goal/);
 syncOperatorDashboard(document,null);assert.equal(document.getElementById('toolya-operator-dashboard'),null);
});

test('automatic feed is validated and isolated from manual workspace',async()=>{
 const {validateAutomationFeed}=await import('../../dashboard/modules/operator-control-center.mjs');
 const {syncOperatorDashboard}=await import('../../dashboard/modules/operator-dashboard.mjs');
 const channels=Object.fromEntries(['Facebook','Instagram','TikTok','YouTube','Pinterest','Threads','Bluesky'].map(x=>[x,[]]));
 channels.Facebook=[{Bereich:'evolution',Status:'ok',Zeitraum:'2026-11-03 – 2026-12-02','Provider dimension':'20261201','Facebook Evolution > Page Views':'17'}];
 const feed={format:'toolya-automation-feed-v1',generatedAt:'2026-12-02T08:00:00Z',period:{from:'2026-11-03',to:'2026-12-02'},channels,briefing:['Synthetic briefing']};
 assert.equal(validateAutomationFeed(feed).channels.Facebook[0]['Facebook Evolution > Page Views'],'17');
 assert.throws(()=>validateAutomationFeed({...feed,period:{from:'2026-10-01',to:'2026-12-02'}}));
 assert.throws(()=>validateAutomationFeed({...feed,channels:{Facebook:[]}}));
 const {document,window}=parseHTML('<html><body><main id="main"><h1 id="welcome-heading">Dashboard</h1></main></body></html>');
 const rows={
  'operator-control-center':{user_id:fixture.user.id,tool:'operator-control-center',revision:1,data:{records:[],social:{Facebook:[{name:'Manual fixture'}]}}},
  'operator-automation-feed':{user_id:fixture.user.id,tool:'operator-automation-feed',revision:1,data:feed}
 };
 window.toolyaAccountClient={auth:{getUser:async()=>({data:{user:fixture.user},error:null})},from(){return {tool:'',select(){return this;},eq(k,v){if(k==='tool')this.tool=v;return this;},async maybeSingle(){return {data:rows[this.tool]||null,error:null};}};},rpc(){throw Error('Feed must never be written by dashboard');}};
 syncOperatorDashboard(document,fixture);await new Promise(resolve=>setImmediate(resolve));
 assert.match(document.querySelector('.operator-panel').textContent,/Synthetic briefing/);
 ([...document.querySelectorAll('.operator-nav button')].find(b=>b.textContent==='Social Media')).click();
 assert.match(document.querySelector('.operator-social-summary').textContent,/Page Views/);
 assert.match(document.querySelector('.operator-social-summary').textContent,/17/);
 assert.doesNotMatch(document.querySelector('.operator-results').textContent,/Manual fixture/);
 syncOperatorDashboard(document,null);assert.equal(document.getElementById('toolya-operator-dashboard'),null);
});

test('period comparison requires complete coverage or closing observations and never invents missing values',async()=>{
 const {compareSocialPeriods}=await import('../../dashboard/modules/operator-insights.mjs');
 const key='Instagram Evolution > Views',stock='Instagram Evolution > Followers';
 const rows=Array.from({length:14},(_,i)=>({Bereich:'evolution',Status:'ok',Zeitraum:'2026-11-19 – 2026-12-02','Provider dimension':new Date(Date.UTC(2026,10,19+i)).toISOString().slice(0,10),[key]:i<7?1:2,[stock]:i+1}));
 const r=compareSocialPeriods(rows,'Instagram',7);
 assert.equal(r.period.available,true);
 const v=r.metrics.find(m=>m.key===key);assert.equal(v.previous,7);assert.equal(v.current,14);assert.equal(v.delta,7);assert.equal(v.percent,100);
 assert.equal(r.metrics.find(m=>m.key===stock).delta,7);
 assert.equal(compareSocialPeriods(rows.slice(1),'Instagram',7).metrics.find(m=>m.key===key).delta,null);
 assert.equal(compareSocialPeriods(rows,'Instagram',14).period.available,false);
});
test('campaign links stay on public Toolya pages and calendar exports cannot inject fields',async()=>{
 const {buildCampaignUrl,exportProjectCalendar,operationalAlerts}=await import('../../dashboard/modules/operator-insights.mjs');
 const fields={source:'instagram',medium:'social',campaign:'launch'};
 assert.equal(buildCampaignUrl('/tools/wishes/',fields),'https://toolya.app/tools/wishes/?utm_source=instagram&utm_medium=social&utm_campaign=launch');
 for(const url of ['https://example.org/','https://toolya.app.evil.test/','/dashboard/','/tools/wishes/?profile=secret','/tools/wishes/#private'])assert.throws(()=>buildCampaignUrl(url,fields));
 assert.throws(()=>buildCampaignUrl('/',{...fields,campaign:'name@example.org'}));
 const registers={social:[{id:'a',title:'Fixture,\r\nATTENDEE:bad;test',date:'2026-12-02',status:'review'},{id:'b',title:'Done',date:'2026-12-03',status:'done'}]};
 const ics=exportProjectCalendar(registers,new Date('2026-12-02T10:00:00Z'));
 assert.match(ics,/DTSTART;VALUE=DATE:20261202/);assert.match(ics,/DTEND;VALUE=DATE:20261203/);assert.match(ics,/SUMMARY:Fixture\\,\\nATTENDEE:bad\\;test/);assert.doesNotMatch(ics,/\r\nATTENDEE:|\r\nSUMMARY:Done/);
 assert.equal(operationalAlerts({registers,now:new Date('2026-12-03T10:00:00Z')}).filter(a=>a.kind==='approval').length,1);
});

test('private planner validates and groups provider records, never writes the planning feed',async()=>{
 const {validatePlannerFeed}=await import('../../dashboard/modules/operator-insights.mjs');
 const {syncOperatorDashboard}=await import('../../dashboard/modules/operator-dashboard.mjs');
 const planner={format:'toolya-planner-feed-v1',generatedDate:'2026-12-02',period:{from:'2026-12-02',to:'2026-12-08'},timezone:'Europe/Berlin',posts:[{id:'p1',date:'2026-12-03',time:'09:30',title:'Fixture planned post',draft:false,autoPublish:true,networks:[{network:'instagram',status:'PENDING'},{network:'facebook',status:'PUBLISHED'}],creatorUserMail:'private fixture omitted'}]};
 const clean=validatePlannerFeed(planner);assert.equal(clean.posts.length,1);assert.equal(Object.hasOwn(clean.posts[0],'creatorUserMail'),false);
 assert.throws(()=>validatePlannerFeed({...planner,posts:[...planner.posts,...planner.posts]}));
 assert.throws(()=>validatePlannerFeed({...planner,posts:[{...planner.posts[0],time:'25:00'}]}));
 const {document,window}=parseHTML('<html><body><main id="main"><h1 id="welcome-heading">Dashboard</h1></main></body></html>');
 const rows={'operator-control-center':{user_id:fixture.user.id,tool:'operator-control-center',revision:1,data:{records:[],social:{}}},'operator-planning-feed':{user_id:fixture.user.id,tool:'operator-planning-feed',revision:1,data:planner}};
 window.toolyaAccountClient={auth:{getUser:async()=>({data:{user:fixture.user},error:null})},from(){return {tool:'',select(){return this;},eq(k,v){if(k==='tool')this.tool=v;return this;},async maybeSingle(){return {data:rows[this.tool]||null,error:null};}};},rpc(){throw Error('Read-only planner');}};
 syncOperatorDashboard(document,fixture);await new Promise(resolve=>setImmediate(resolve));
 ([...document.querySelectorAll('.operator-nav button')].find(b=>b.textContent==='Social Media')).click();assert.match(document.querySelector('.operator-panel').textContent,/Fixture planned post/);assert.match(document.querySelector('.operator-panel').textContent,/PENDING/);assert.doesNotMatch(document.querySelector('.operator-panel').textContent,/private fixture omitted/);
 syncOperatorDashboard(document,null);assert.equal(document.getElementById('toolya-operator-dashboard'),null);
});

test('reporting preserves SEO gaps, source separation and exact GA4 tool event counts',async()=>{
 const {seoSeries,toolRanking,monthlyReport,notificationSummary}=await import('../../dashboard/modules/operator-reporting.mjs');
 const stats={metrics:[{label:'Tool-Start: wishes',value:8},{label:'Tool-Start: budget',value:4},{label:'GA4-Tool-Open-Gesamt',value:20},{label:'Tool-Ranking-Diagnose',value:0,detail:'Fixture diagnostic'}],seoTrends:[{source:'google',status:'ok',points:[{date:'2026-12-01',clicks:0,impressions:4},{date:'2026-12-03',clicks:2,impressions:10},{date:'2026-12-03',clicks:3,impressions:10},{date:'2026-02-30',clicks:2,impressions:4}]},{source:'bing',status:'unavailable',points:[]}]};
 assert.deepEqual(toolRanking(stats).rows,[{name:'wishes',value:8},{name:'budget',value:4}]);assert.equal(toolRanking(stats).total,20);
 const series=seoSeries(stats);assert.equal(series[0].points.length,1);assert.equal(series[0].points[0].clicks,0);assert.equal(series[0].conflicts,1);assert.equal(series[1].status,'unavailable');
 const registers={finance:[{id:'a',title:'Fixture',date:'2026-12-01',amount:'10.50',direction:'income',currency:'EUR'}],goals:[{id:'b',title:'Fixture goal',date:'2026-12-04',status:'review'}]};
 const r=monthlyReport(registers,stats,'2026-12');assert.equal(r.finance[0].net,1050);assert.equal(r.projects,1);assert.equal(r.seo[0].observedDays,1);assert.equal(r.seo[0].clicks,0);assert.equal(r.seo[1].clicks,null);assert.throws(()=>monthlyReport(registers,stats,'2026-13'));
 assert.equal(notificationSummary({registers,now:new Date('2026-12-02T10:00:00Z')}).soon.length,1);
});
test('finder favourites are canonical, duplicate-safe and confined to the admin register',async()=>{
 const {canonicalWishlistUrl,addListFavourite}=await import('../../dashboard/modules/operator-reporting.mjs');
 const raw='https://amazon.de/hz/wishlist/ls/ABC12345?ref_=abc';
 assert.equal(canonicalWishlistUrl(raw),'https://www.amazon.de/hz/wishlist/ls/ABC12345');
 for(const url of ['https://amazon.de.evil.test/hz/wishlist/ls/ABC12345','https://www.amazon.de/dp/ABC12345','http://www.amazon.de/hz/wishlist/ls/ABC12345','https://user:pass@amazon.de/hz/wishlist/ls/ABC12345'])assert.equal(canonicalWishlistUrl(url),'');
 const r=addListFavourite({}, {name:'Fixture list',wishlist_url:raw},'fixture-id');assert.equal(r.added,true);assert.equal(r.registers.amazon.length,1);
 assert.equal(addListFavourite(r.registers,{name:'Other title',wishlist_url:'https://www.amazon.de/hz/wishlist/ls/ABC12345'},'another-id').added,false);
 assert.throws(()=>addListFavourite({}, {name:'Bad',wishlist_url:'https://example.org/'},'fixture-id'));
});

test('reports and notices render only in the verified operator surface',async()=>{
 const {syncOperatorDashboard}=await import('../../dashboard/modules/operator-dashboard.mjs');
 const {document,window}=parseHTML('<html><body><main id="main"><h1 id="welcome-heading">Dashboard</h1></main></body></html>');
 const row={user_id:fixture.user.id,tool:'operator-control-center',revision:1,data:{records:[],social:{},registers:{goals:[{id:'review1',title:'Fixture private review',unit:'visits',target:'100',current:'10',status:'review',date:'2026-12-03'}]}}};
 window.toolyaAccountClient={auth:{getUser:async()=>({data:{user:fixture.user},error:null})},from(){return {tool:'',select(){return this;},eq(k,v){if(k==='tool')this.tool=v;return this;},async maybeSingle(){return {data:this.tool==='operator-control-center'?row:null,error:null};}};},rpc(){throw Error('No writes');}};
 syncOperatorDashboard(document,fixture);await new Promise(resolve=>setImmediate(resolve));
 assert.match(document.querySelector('.operator-panel').textContent,/Persönliche KPI-Übersicht/);
 assert.match(document.querySelector('.operator-panel').textContent,/Benachrichtigungszentrale/);
 assert.match(document.querySelector('.operator-panel').textContent,/Fixture private review/);
 const open=title=>[...document.querySelectorAll('.operator-nav button')].find(b=>b.textContent===title).click();
 open('Erfolgsmessung');assert.match(document.querySelector('.operator-panel').textContent,/Monatsbericht/);assert.match(document.querySelector('.operator-panel').textContent,/SEO-Tagesverläufe/);assert.match(document.querySelector('.operator-panel').textContent,/Werkzeug-Rangliste/);
 syncOperatorDashboard(document,{...fixture,user:{...fixture.user,email:'other@example.invalid'}});assert.equal(document.getElementById('toolya-operator-dashboard'),null);
});
test('CSV exports guard formula-like full-width prefixes and legacy wishlist links normalize',async()=>{
 const {csvExport}=await import('../../dashboard/modules/operator-control-center.mjs');
 const {canonicalWishlistUrl}=await import('../../dashboard/modules/operator-reporting.mjs');
 assert.match(csvExport([{title:'  ＝1+1'}]),/"'  ＝1\+1"/);
 assert.equal(canonicalWishlistUrl('https://amazon.de/gp/registry/wishlist/abc12345'),'https://www.amazon.de/hz/wishlist/ls/ABC12345');
});

test('live operations use only fixed public GETs with no credentials, and distinguish errors',async()=>{
 const {fetchPublicDevelopment,checkPublicPages,SITE_TARGETS}=await import('../../dashboard/modules/operator-live-operations.mjs');
 const calls=[];
 const fetcher=async(url,o)=>{calls.push({url,o});assert.equal(o.method,'GET');assert.equal(o.credentials,'omit');assert.equal(o.referrerPolicy,'no-referrer');assert.equal(o.redirect,'error');assert.equal(o.headers,undefined);
  if(url.includes('/pulls?'))return {ok:true,status:200,json:async()=>[{number:1,title:'Fixture',state:'open',draft:true,html_url:'https://evil.invalid',updated_at:'2026-12-02T08:00:00Z'}]};
  if(url.includes('/actions/runs?'))return {ok:true,status:200,json:async()=>({workflow_runs:[{id:2,name:'Fixture CI',head_branch:'main',status:'completed',conclusion:'success',html_url:'https://evil.invalid'}]})};
  const item=SITE_TARGETS.find(t=>url==='https://toolya.app'+t.path);assert.ok(item);
  if(item.path==='/dashboard/')return {ok:true,status:200,text:async()=>'<html>wrong page</html>'};
  if(item.path==='/tools/budget/')return {ok:false,status:503};
  return {ok:true,status:200,text:async()=>item.marker};
 };
 const r=await fetchPublicDevelopment(fetcher);assert.equal(r.pulls.rows[0].url,'https://github.com/duhrrom11/toolya/pull/1');assert.equal(r.runs.rows[0].url,'https://github.com/duhrrom11/toolya/actions/runs/2');assert.equal(r.runs.rows[0].conclusion,'success');
 const site=await checkPublicPages(fetcher);assert.equal(site.rows.length,5);assert.equal(site.rows.find(r=>r.path==='/dashboard/').status,'unexpected');assert.equal(site.rows.find(r=>r.path==='/tools/budget/').http,503);assert.equal(calls.length,7);
 let requests=0;const limit=await fetchPublicDevelopment(async()=>{requests++;return {ok:false,status:429};});assert.equal(requests,1);assert.equal(limit.pulls.status,'limited');assert.equal(limit.runs.status,'limited');
 const controller=new AbortController();controller.abort();const cancelled=await fetchPublicDevelopment(async()=>{throw Error('must not fetch')},controller.signal);assert.equal(cancelled.pulls.status,'unavailable');
});
test('public live requests automatically start only for verified admin accounts',async()=>{
 const {syncOperatorDashboard}=await import('../../dashboard/modules/operator-dashboard.mjs');
 const {document,window}=parseHTML('<html><body><main id="main"><h1 id="welcome-heading">Dashboard</h1></main></body></html>');
 let calls=0;window.fetch=async(url,options)=>{assert.equal(options.method,'GET');assert.equal(options.credentials,'omit');calls++;throw Error('Synthetic unavailable public request')};
 window.toolyaAccountClient={auth:{getUser:async()=>({data:{user:fixture.user},error:null})},from(){return {select(){return this;},eq(){return this;},async maybeSingle(){return {data:null,error:null}}};},rpc(){throw Error('No writes');}};
 syncOperatorDashboard(document,fixture);await new Promise(resolve=>setImmediate(resolve));assert.equal(calls,7);
 [...document.querySelectorAll('.operator-nav button')].find(b=>b.textContent==='Entwicklung').click();
 assert.match(document.querySelector('.operator-panel').textContent,/GitHub · öffentliche Live-Daten/);assert.equal(calls,7);
 syncOperatorDashboard(document,{...fixture,user:{...fixture.user,email:'other@example.invalid'}});assert.equal(document.getElementById('toolya-operator-dashboard'),null);assert.equal(calls,7);
});

test('provider snapshot rejects invalid scores and drops unexpected secret fields',async()=>{
 const {validateProviderFeed}=await import('../../dashboard/modules/operator-provider-feed.mjs');
 const v={format:'toolya-provider-feed-v1',generatedDate:'2026-12-02',bestTimes:{timezone:'Europe/Berlin',from:'2026-12-02',to:'2026-12-08',networks:{facebook:{status:'ok',rows:[{day:3,hour:12,score:10}]},instagram:{status:'no_positive_scores',rows:[]},tiktok:{status:'unavailable',rows:[]},youtube:{status:'unavailable',rows:[]}}},supabase:{functions:[{name:'fixture',status:'ACTIVE',version:1,secret:'synthetic-secret'}]},openseo:{status:'ok',savedCount:3},drive:{status:'ok',items:[{name:'Fixture.mp4',type:'file',url:'https://example.invalid'}]},amplitude:{status:'no_matching_content'},ahrefs:{status:'ok',rating:0}};
 const r=validateProviderFeed(v);assert.equal(r.ahrefs.rating,0);assert.equal(r.openseo.savedCount,3);assert.equal(r.bestTimes.networks.facebook.rows[0].hour,12);assert.equal(Object.hasOwn(r.supabase.functions[0],'secret'),false);assert.equal(Object.hasOwn(r.drive.items[0],'url'),false);
 assert.throws(()=>validateProviderFeed({...v,ahrefs:{status:'ok',rating:101}}));
 assert.throws(()=>validateProviderFeed({...v,bestTimes:{...v.bestTimes,to:'2026-12-10'}}));
 assert.throws(()=>validateProviderFeed({...v,drive:{status:'unavailable',items:v.drive.items}}));
 const bad=structuredClone(v);bad.bestTimes.networks.facebook.rows[0].score=0;assert.throws(()=>validateProviderFeed(bad));
});

test('monitoring validates observations, missing data, stale reports and private projection',async()=>{
 const {validateMonitoringFeed,monitoringState}=await import('../../dashboard/modules/operator-monitoring.mjs');
 const time='2026-12-02T12:00:00Z',latest='2026-12-02T11:59:00Z';
 const fixture={format:'toolya-monitoring-feed-v1',generatedAt:time,dispatcher:{samples:2,ok:2,errors:0,earliest:'2026-12-02T11:58:00Z',latest,max_ms:500,mean_ms:300,secret:'synthetic'},cron:['dashboard-monitor-watchdog','dashboard-push-dispatch'].map(name=>({name,active:true,samples:2,succeeded:2,failed:0,latest})),alerts:[{kind:'missing_dispatch',pending:false,attempts:1,last_sent_at:'2026-12-01T22:15:00Z',token:'synthetic'}]};
 const r=validateMonitoringFeed(fixture);assert.equal(r.dispatcher.ok,2);assert.equal(Object.hasOwn(r.dispatcher,'secret'),false);assert.equal(Object.hasOwn(r.alerts[0],'token'),false);assert.equal(monitoringState(r,Date.parse(time)),'observed');assert.equal(monitoringState(r,Date.parse(time)+37*3600000),'stale');
 assert.throws(()=>validateMonitoringFeed({...fixture,dispatcher:{...fixture.dispatcher,ok:3}}));
 assert.throws(()=>validateMonitoringFeed({...fixture,cron:[fixture.cron[0],fixture.cron[0]]}));
 assert.equal(monitoringState(validateMonitoringFeed({...fixture,alerts:[{...fixture.alerts[0],pending:true}]}),Date.parse(time)),'attention');
 const empty=validateMonitoringFeed({...fixture,dispatcher:{samples:0,ok:0,errors:0,earliest:null,latest:null,max_ms:null,mean_ms:null}});assert.equal(monitoringState(empty,Date.parse(time)),'incomplete');
});

test('plain report is the visible default and complete details remain available',async()=>{
 const {syncOperatorDashboard}=await import('../../dashboard/modules/operator-dashboard.mjs');
 const {document}=parseHTML('<html><body><main id="main"><h1 id="welcome-heading">Dashboard</h1></main></body></html>');
 syncOperatorDashboard(document,fixture);
 assert.equal(document.querySelectorAll('.operator-plain-report').length,1);
 assert.equal(document.querySelector('.operator-advanced').open,false);
 assert.match(document.querySelector('.operator-plain-report').textContent,/Dein Bericht/);
 assert.match(document.querySelector('.operator-plain-report').textContent,/noch nicht abgerufen/);
 ([...document.querySelectorAll('.operator-nav button')].find(b=>b.textContent==='Social Media')).click();
 assert.equal(document.querySelectorAll('.operator-plain-report').length,1);
 assert.equal(document.querySelector('.operator-advanced').open,false);
 assert.match(document.querySelector('.operator-advanced').textContent,/Social-Media-Statistiken/);
 assert.match(document.querySelector('.operator-plain-report').textContent,/noch keine bestätigten Social-Media-Zahlen/);
 syncOperatorDashboard(document,null);assert.equal(document.querySelector('.operator-plain-report'),null);
});
test('plain reports distinguish observed numbers, missing data and actual plan statuses',async()=>{
 const {buildPlainReport}=await import('../../dashboard/modules/operator-plain-report.mjs');
 const now=new Date('2026-12-03T08:00:00Z');
 const m={generatedAt:'2026-12-02T12:00:00Z',dispatcher:{samples:2,ok:2,errors:0,latest:'2026-12-02T11:59:00Z'},cron:[],alerts:[]};
 const report=buildPlainReport({active:'security',cloudLoaded:true,monitoring:m,now});
 assert.match(report.paragraphs.join(' '),/2 von 2/);assert.match(report.paragraphs.join(' '),/keine Bestätigung der durchgehenden/);
 assert.match(buildPlainReport({active:'security',cloudLoaded:true,now}).attention.join(' '),/fehlt noch/);
 const plan={generatedDate:'2026-12-02',period:{from:'2026-12-02',to:'2026-12-08'},posts:[{draft:false,networks:[{status:'PENDING'},{status:'PUBLISHED'}]}]};
 const social=buildPlainReport({active:'social',cloudLoaded:true,planning:plan,now});assert.match(social.paragraphs.join(' '),/1 Veröffentlichungen auf einzelnen Kanälen als ausstehend und 1 als veröffentlicht/);
 const money=buildPlainReport({active:'finance',cloudLoaded:true,registers:{finance:[]},now});assert.match(money.paragraphs.join(' '),/noch keine Einnahmen oder Ausgaben eingetragen/);
 assert.match(buildPlainReport({active:'overview',en:true,now}).attention.join(' '),/not confirmed/);
});

test('all 28 areas have a German and English plain report without data',async()=>{const {sections}=await import('../../dashboard/modules/operator-control-center.mjs');const {buildPlainReport}=await import('../../dashboard/modules/operator-plain-report.mjs');for(const [active] of sections)for(const en of [false,true]){const r=buildPlainReport({active,en,cloudLoaded:true});assert.ok(r.paragraphs.length);assert.ok(r.next);assert.ok(r.paragraphs.every(x=>typeof x==='string'));}});

test('growth radar strictly validates private research, canonicalizes sources and never publishes',async()=>{
 const {validateGrowthFeed,GROWTH_SOURCES,growthReport}=await import('../../dashboard/modules/operator-growth-radar.mjs');
 const generatedAt='2026-12-03T08:00:00Z';
 const sources=Object.keys(GROWTH_SOURCES).map(source=>({source,status:source==='reddit'?'partial':'not_checked',note:'Synthetic source check'}));
 const item={source:'reddit',url:'https://www.reddit.com/r/fixture/comments/abc123/example/',observedAt:generatedAt,publishedDate:'2026-12-02',tool:'budget',kind:'question',priority:'high',title:'Synthetic budget question',reason:'Synthetic reason',next:'Review community rules',draft:'Try tracking expenses by category.',secret:'must not appear'};
 const value={format:'toolya-growth-feed-v1',generatedAt,sources,items:[item]};
 const clean=validateGrowthFeed(value);
 assert.equal(clean.items[0].url,'https://www.reddit.com/r/fixture/comments/abc123/');
 assert.equal(Object.hasOwn(clean.items[0],'secret'),false);
 assert.deepEqual(validateGrowthFeed(clean),clean);
 assert.equal(clean.items[0].draft,item.draft);
 assert.throws(()=>validateGrowthFeed({...value,items:[{...item,draft:'See https://toolya.app/'}]}));
 assert.throws(()=>validateGrowthFeed({...value,items:[{...item,kind:'content'}]}));
 const seo=validateGrowthFeed({...value,sources:sources.map(x=>x.source==='seo'?{...x,status:'checked'}:x),items:[{...item,source:'seo',url:'https://toolya.app/tools/baking/',kind:'seo',draft:null}]});assert.deepEqual(validateGrowthFeed(seo),seo);
 for(const invalid of [{...item,url:'javascript:alert(1)'},{...item,url:'https://www.reddit.com.evil.invalid/r/a/comments/abc/'},{...item,url:item.url+'?token=secret'},{...item,source:'bluesky'},{...item,tool:'unknown'},{...item,observedAt:'2026-11-01T08:00:00Z'},{...item,publishedDate:'2026-12-04'}])assert.throws(()=>validateGrowthFeed({...value,items:[invalid]}));
 assert.throws(()=>validateGrowthFeed({...value,items:[item,{...item,url:'https://reddit.com/r/fixture/comments/abc123/other/'}]}));
 assert.throws(()=>validateGrowthFeed({...value,sources:sources.slice(1)}));
 assert.match(growthReport(clean,false,new Date('2026-12-05T08:00:00Z')).attention.join(' '),/veraltet/);
 const {syncOperatorDashboard}=await import('../../dashboard/modules/operator-dashboard.mjs');
 const {document,window}=parseHTML('<html><body><main id="main"><h1 id="welcome-heading">Dashboard</h1></main></body></html>');
 const rows={'operator-control-center':{user_id:fixture.user.id,tool:'operator-control-center',revision:1,data:{records:[],social:{}}},'operator-growth-feed':{user_id:fixture.user.id,tool:'operator-growth-feed',revision:1,data:value}};
 window.toolyaAccountClient={auth:{getUser:async()=>({data:{user:fixture.user},error:null})},from(){return {tool:'',select(){return this;},eq(k,v){if(k==='tool')this.tool=v;return this;},async maybeSingle(){return {data:rows[this.tool]||null,error:null};}};},rpc(){throw Error('Growth Radar must never write');}};
 window.fetch=()=>{throw Error('No external network on mount');};
 syncOperatorDashboard(document,fixture);await new Promise(resolve=>setImmediate(resolve));
 [...document.querySelectorAll('.operator-nav button')].find(x=>x.textContent==='Growth Radar').click();
 assert.match(document.querySelector('.operator-plain-report').textContent,/Synthetic budget question/);
 assert.match(document.querySelector('.operator-advanced').textContent,/Keine automatischen Kommentare/);
 assert.doesNotMatch(document.querySelector('.operator-panel').textContent,/must not appear/);
 assert.ok([...document.querySelectorAll('.operator-advanced a')].some(a=>a.getAttribute('href')===clean.items[0].url));
 syncOperatorDashboard(document,null);assert.equal(document.getElementById('toolya-operator-dashboard'),null);
});

require('../dashboard-kofi-webhook.test.cjs');
