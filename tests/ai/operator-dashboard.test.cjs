const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parseHTML}=require('linkedom');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'../..',p),'utf8');
const fixture={error:false,recovery:false,user:{id:'fixture-account',email_confirmed_at:'2026-01-01T00:00:00Z',app_metadata:{toolya_dashboard_variant:'operator-v1'}}};
test('operator view requires trusted account metadata, not ordinary role or editable metadata',async()=>{
 const {isOperatorDashboard}=await import('../../dashboard/modules/operator-dashboard.mjs');
 assert.equal(isOperatorDashboard(fixture),true);
 for(const state of [null,{}, {error:false,recovery:false,user:null},{...fixture,error:true},{...fixture,recovery:true},
  {...fixture,user:{...fixture.user,is_anonymous:true}},{...fixture,user:{...fixture.user,email_confirmed_at:null}},
  {...fixture,user:{...fixture.user,app_metadata:{role:'admin'}}},
  {...fixture,user:{...fixture.user,app_metadata:{},user_metadata:{toolya_dashboard_variant:'operator-v1'}}},
  {...fixture,user:{...fixture.user,app_metadata:{toolya_dashboard_variant:true}}}])assert.equal(isOperatorDashboard(state),false);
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
 assert.equal(document.getElementById('operator-dashboard-heading').textContent,'Admin-Dashboard');
 assert.equal(document.querySelectorAll('#toolya-operator-dashboard a[href^="https:"]').length,7);
 syncOperatorDashboard(document,fixture);assert.equal(document.querySelectorAll('#toolya-operator-dashboard').length,1);
 syncOperatorDashboard(document,fixture,'en');assert.equal(document.getElementById('operator-dashboard-heading').textContent,'Admin dashboard');
 syncOperatorDashboard(document,{...fixture,user:{...fixture.user,id:'different-account',app_metadata:{}}});
 assert.equal(main.outerHTML,original);
 syncOperatorDashboard(document,fixture);syncOperatorDashboard(document,null);
 assert.equal(main.outerHTML,original);
});
test('dashboard integrates scoped operator assets without replacing existing sections',()=>{
 const html=read('dashboard/index.html'),css=read('dashboard/operator-dashboard.css');
 assert.match(html,/modules\/operator-dashboard\.mjs/);
 assert.match(html,/operator-dashboard\.css/);
 for(const id of ['calendar-grid','calendar-agenda','favorites','recent','settingsModal'])assert.ok(html.includes('id="'+id+'"'));
 assert.doesNotMatch(css,/^\s*(?:body|main|a|button|:root)\s*\{/m);
});
