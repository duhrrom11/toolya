const {test,expect}=require('playwright/test');
const {readFile}=require('node:fs/promises');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block',viewport:{width:360,height:900}});
const cases=[
 {tool:'meters',empty:{readings:[],tarifs:{}},incoming:{readings:[{id:7,type:'Strom',name:'Fixture meter',date:'2026-12-01',value:42,location:'Keller'}],tarifs:{}},view:'#readingsList',name:'Fixture meter'},
 {tool:'moving',empty:{locations:[],boxes:[]},incoming:{locations:[{id:7,name:'Fixture room'}],boxes:[]},view:'#inventoryContainer',name:'Fixture room'},
 {tool:'pet-health',empty:{pets:[],events:[],meds:[]},incoming:{pets:[{id:7,name:'Fixture pet',species:'Hund'}],events:[],meds:[]},view:'#petsList',name:'Fixture pet'}
];
for(const config of cases)for(const lang of ['de','en']){
 test(config.tool+' '+lang+' real backup input rejects obsolete file reads and permits a fresh import',async({page})=>{
  const {tool,empty,incoming,view,name}=config;
  await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
  await isolated(page,true,true,empty);
  await page.goto(origin+'/tools/'+tool+'/index.html?lang='+lang);
  await expect.poll(()=>page.evaluate(tool=>tool==='meters'?metersCloudReady:tool==='moving'?movingCloudReady:petCloudReady,tool)).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await page.evaluate(()=>{
   window.backupAlerts=[];window.backupConfirms=[];
   window.alert=message=>window.backupAlerts.push(String(message));
   window.confirm=message=>{window.backupConfirms.push(String(message));return true};
   const OriginalReader=window.FileReader;
   // Native FileReader reads the real chosen synthetic file; delay application delivery only.
   window.FileReader=class extends OriginalReader{
    readAsText(file,...args){
     const deliver=this.onload;
     this.onload=event=>{
      const result=event.target.result;
      window.finishBackup=async()=>{window.finishBackup=null;await deliver.call(this,{target:{result}});};
     };
     return super.readAsText(file,...args);
    }
   };
  });
  const input=page.locator('input[onchange="importBackup(event)"]');
  const begin=async()=>{
   await input.setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(incoming))});
   await expect.poll(()=>page.evaluate(()=>typeof window.finishBackup==='function')).toBe(true);
  };
  const finish=()=>page.evaluate(()=>window.finishBackup());
  const read=()=>page.evaluate(()=>({records:getData(),writes:window.__toolyaMock.writes,alerts:window.backupAlerts,confirms:window.backupConfirms}));
  const stale=lang==='en'?'Account or data changed. Please select the backup again.':'Konto oder Datenstand geändert. Bitte wähle die Sicherung erneut aus.';
  await begin();
  // Same owner, same revision, but an invalidated/reloaded controller session.
  await page.evaluate(async tool=>{const c=tool==='meters'?metersCloudController:tool==='moving'?movingCloudController:petCloudController;c.invalidate();await c.load();},tool);
  await finish();
  expect(await read()).toEqual({records:empty,writes:[],alerts:[stale],confirms:[]});
  await expect(input).toHaveValue('');
  await begin();
  // An unrelated confirmed save advances the revision while the old file is still being read.
  expect(await page.evaluate(data=>saveData(data),empty)).toBe(true);
  await finish();
  let state=await read();
  expect(state.records).toEqual(empty);expect(state.writes.map(w=>w.p_data)).toEqual([empty]);
  expect(state.alerts).toEqual([stale,stale]);expect(state.confirms).toEqual([]);
  await expect(input).toHaveValue('');
  await begin();
  if(tool==='moving'){
   const [backup]=await Promise.all([page.waitForEvent('download'),finish()]);
   expect(JSON.parse(await readFile(await backup.path(),'utf8'))).toEqual(empty);
  }else await finish();
  state=await read();
  expect(state.records).toEqual(incoming);
  expect(state.writes.map(w=>w.p_data)).toEqual([empty,incoming]);
  expect(state.confirms).toHaveLength(tool==='moving'?3:1);
  expect(state.alerts).toHaveLength(3);
  expect(state.alerts[2]).toMatch(/Backup (erfolgreich importiert|imported successfully)/i);
  await expect(input).toHaveValue('');
  await expect(page.locator(view)).toContainText(name);
 });
}
