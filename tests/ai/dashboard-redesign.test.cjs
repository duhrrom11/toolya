const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'../..',p),'utf8');
test('shopping controls removed without removing calendar and source tasks',()=>{
 const html=read('dashboard/index.html'),js=read('dashboard/dashboard.js');
 assert.doesNotMatch(html,/id="(?:unified-shopping|shopping-form|shopping-print)"/);
 assert.doesNotMatch(js,/renderShopping|shopping-form|shopping-print/);
 for(const id of ['calendar-grid','calendar-agenda','watering-connect-form','favorites','recent','push-enable','ics-create'])assert.ok(html.includes('id="'+id+'"'),id);
 assert.match(js,/tasksOnly:true/);
});
test('task-only adapter rejects shopping mutations before authentication or database access',async()=>{
 const {createUnifiedShopping}=await import('../../dashboard/modules/unified-shopping.mjs');
 const client={auth:{getUser:async()=>{throw Error('unexpected auth')}},from:()=>{throw Error('unexpected database')}};
 const adapter=createUnifiedShopping(client,{tasksOnly:true});
 for(const action of [()=>adapter.add('fixture'),()=>adapter.remove({}),()=>adapter.setDone({kind:'shopping'},true)])await assert.rejects(action,/Shopping disabled/);
});
test('calendar mascot uses shared selected-character renderer and respects hidden preference',()=>{
 assert.match(read('dashboard/index.html'),/id="dashboard-calendar-mascot"/);
 const platform=read('shared/toolya/platform.mjs');
 assert.match(platform,/attach\(dashboardMascot,'outfit',context.role\)/);
 assert.match(platform,/dashboardMascot\.closest\('\.calendar-mascot'\)\.hidden=buddy.hidden/);
 assert.match(platform,/buddy.character==='purple'\?1:0/);
});
