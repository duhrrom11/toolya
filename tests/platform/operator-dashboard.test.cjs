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
 const quick=document.querySelectorAll('.operator-quick button');assert.equal(quick.length,3);
 quick[2].click();assert.match(document.querySelector('.operator-panel').textContent,/Listenfinder/);
 quick[0].click();assert.match(document.querySelector('.operator-panel').textContent,/Social-Media-Statistiken/);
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
 assert.equal(new Set(sections.map(s=>s[0])).size,26);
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
