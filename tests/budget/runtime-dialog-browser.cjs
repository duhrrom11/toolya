// Real browser dialogs via actual tool-entry, original handlers extracted verbatim.
// No external requests, no real authentication, no persisted application data.
const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const cases=require('./runtime-dialog-candidates.json');
const root=path.resolve('.');
const source=fs.readFileSync(path.join(root,'tools/budget/index.html'),'utf8');
const section=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return source.slice(i,j);};
const chunks={
 auth:section('async function registerUser()','async function logoutUser()'),
 photo:section('function loadPhotosToCanvas(event) {','function clearReceiptPhotos() {'),
 filter:section('function tryApplyCanvasFilter() {','function extractReceiptTotal('),
 ocr:section('async function runOCR() {','function nextReceiptId('),
 save:section('function parseReceiptAmount(raw) {','function editReceipt('),
 remove:section('async function deleteReceipt(id) {','/* --- Render App, Stats, Charts & Budgets --- */'),
 list:section('function renderTransactionList() {','function openAddGoalModal() {'),
 goal:section('async function saveSavingsGoal() {','function openGalleryModal('),
 warranty:section('function openGoogleCalendar(id) {','/* --- Export & Import --- */'),
 csv:section('function exportAllBookingsCSV() {','function buildHaushaltsbuchBackup(snapshot) {'),
 backupFormat:section('function buildHaushaltsbuchBackup(snapshot) {','function exportBackup() {'),
 qr:section('async function openQRModal(id) {','function closeQRModal('),
 boot:section('async function toolyaCloudBoot(tool) {','// Supabase Konfiguration'),
 backup:section('async function toolyaSafeCloudImport(snapshot) {','function toolyaCloudBlock(')
};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1');
 if(u.pathname==='/tools/budget/')return res.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><html lang="de"><head><title>Fixture</title></head><body><main id="fixture"></main><script type="module" src="/shared/toolya/i18n/tool-entry.mjs"></script></body></html>');
 const p=path.resolve(root,'.'+u.pathname);
 if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();
 res.writeHead(200,{'content-type':'text/javascript'}).end(fs.readFileSync(p));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 const evidence=[];
 try{
 const page=await browser.newPage();await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await page.goto(origin+'/tools/budget/');
 await page.locator('[data-tool-locale="de"]').waitFor();
 await page.addScriptTag({path:require('node:path').resolve(__dirname,'../../shared/toolya/number-input.js')});
 for(const locale of ['de','en']){
  await page.locator('[data-tool-locale="'+locale+'"]').click();
  assert.equal(await page.locator('html').getAttribute('lang'),locale);
  for(const item of cases){
   const messages=[];
   const onDialog=async d=>{messages.push({kind:d.type(),text:d.message()});await d.dismiss();};
   page.on('dialog',onDialog);
   try{
    const result=await page.evaluate(async({id,chunks,locale})=>{
     const root=document.querySelector('#fixture');root.replaceChildren();
     const input=(key,value='')=>{const el=document.createElement('input');el.id=key;el.value=value;root.append(el);return el;};
     const div=key=>{const el=document.createElement('div');el.id=key;root.append(el);return el;};
     let writes=0,rows=[];
     const write=async()=>{writes++;throw Error('unexpected write');};
     const data=()=>structuredClone(rows);
     const make=(code,pre,bindings={},result)=>Function(...Object.keys(bindings),pre+'\n'+code+'\n'+result)(...Object.values(bindings));
     const noop=()=>{};
     if(id<=4){
      // Original cloud callbacks; substitute only imported adapters, never dialog logic.
      const controller={ready:true,revision:1,sessionGeneration:1,invalidate:noop};
      window.supabaseClient={auth:{getUser:async()=>({data:{user:{id:'fixture'}}})}};
      const loadModule=async()=>({prepareCloudTool:async options=>{
       if(id===2)await options.confirmMigration();if(id===3)await options.reviewExistingCloud();if(id===4)await options.exportBackup({});
       throw Error('fixture stop');
      },confirmCloudReplacement:async options=>{await options.exportBackup({entries:[],budgets:{},goals:[]});return {status:'cancelled'};},exportJsonBackup:noop,validateBudgetSnapshot:x=>x});
      const globals='let toolyaCloudReady=true,toolyaCloudController=controller,toolyaCloudUserId="fixture";';
      window.toolyaBudgetValidateCapture=value=>value;
      const code=(id===1?chunks.backupFormat+chunks.backup:chunks.boot).replaceAll('await import(','await loadModule(');
      await make(code,globals,{controller,loadModule,toolyaCloudBlock:noop},id===1?'return toolyaSafeCloudImport({});':'return toolyaCloudBoot("haushaltsbuch-kassenbon");');
     }else if(id<=8){
      input('loginEmail',id%2===0?'fixture@example.invalid':'');input('loginPassword',id%2===0?'fixture-password':'');
      window.supabaseClient={auth:{signUp:async()=>({error:true}),signInWithPassword:async()=>({error:true})}};
      await make(chunks.auth,'',{updateUserDisplay:noop,closeSettings:noop},id<=6?'return registerUser();':'return loginUser();');
     }else if(id<=17){
      div('uploadGalleryPreview');div('canvasEditor');
      const reader=class{
       constructor(){if(id===11)throw Error('constructor');}
       readAsDataURL(){if(id===17)throw Error('read');if(id===16)return this.onerror();this.onload({target:{result:id===12?'invalid':'data:image/png;base64,AAAA'}});}
      };
      const image=class{set src(v){if(id===15)throw Error('src');if(id===14)this.onerror();else this.onload();}};
      const run=make(chunks.photo,'let pendingInboxReceipt=null,currentUploadedPhotos=["existing"],photoReadGeneration=0,ocrGeneration=0,pendingPhotoReads=0,photoReadFailed=false,rawImage=null;',
       {FileReader:reader,Image:image,safeReceiptPhoto:v=>v!=='invalid',applyCanvasFilter:()=>{if(id===13)throw Error('filter');}},'return loadPhotosToCanvas;');
      run({target:{files:[{type:id===9?'text/plain':'image/png',size:id===10?4194305:1}],value:'selected'}});
     }else if(id===18){
      make(chunks.filter,'let photoReadFailed=false;',{applyCanvasFilter:()=>{throw Error('filter');}},'tryApplyCanvasFilter();');
     }else if(id===19){
      const el=input('receiptPhotoInput');el.type='file';await make(chunks.ocr,'',{},'return runOCR();');
     }else if(id<=26){
      for(const [key,value] of Object.entries({receiptAccount:'default',receiptTitle:id===22?'':'Fixture',receiptStore:'',receiptDate:'2026-01-01',receiptPrice:'10',receiptCategory:'Auto',receiptPaymentMethod:'Bar',receiptWarranty:id===23?'-1':'0',receiptReturnDays:'0',receiptLifespan:'1',receiptSN:'',receiptLocation:'',receiptIsFixkosten:'',receiptIsTax:'',receiptNote:''}))input(key,value);
      const radio=input('entryFixture','ausgabe');radio.type='radio';radio.name='entryType';radio.checked=true;
      if(id===25)rows=[{id:1,title:'Fixture',date:'2026-01-01',price:10,entryType:'ausgabe'}];
      const pre='let photoReadFailed='+String(id===20)+',pendingPhotoReads='+String(id===21?1:0)+',currentUploadedPhotos=[],editingReceiptId='+String(id===24?99:null)+',pendingInboxReceipt='+ (id===26?'{}':'null')+';';
      window.toolyaBudgetCaptureContext=()=>false;
      await make(chunks.save,pre,{parseReceiptDate:s=>new Date(s),getData:data,safeReceiptPhoto:()=>true,nextReceiptId:()=>2,saveData:write,toolyaCloudSave:write,resetForm:noop,renderApp:noop},'return saveReceiptInternal();');
     }else if(id===27||id===28){
      rows=[{id:1,refundOf:2}];
      // For linked-delete warning, accept only the first confirmation via a real dialog.
      if(id===28){const original=window.confirm;window.confirm=message=>{original(message);return true;};try{await make(chunks.remove,'let editingReceiptId=null;',{getData:data,saveData:write,renderApp:noop},'return deleteReceipt(1);');}finally{window.confirm=original;}}
      else await make(chunks.remove,'let editingReceiptId=null;',{getData:data,saveData:write,renderApp:noop},'return deleteReceipt(1);');
     }else if(id===29){
      input('filterType','All');input('filterCategory','All');div('receiptsList');
      make(chunks.list,'',{getData:data},'renderTransactionList();');return {writes,text:document.querySelector('#receiptsList').textContent};
     }else if(id===30||id===31){
      input('goalTitle','');input('goalTarget','0');input('goalCurrent','0');
      await make(chunks.goal,'',{getSavingsGoals:()=>[],toolyaNumberInput:window.toolyaNumberInput,saveSavingsGoals:write,renderApp:noop},id===30?'return saveSavingsGoal();':'return deleteSavingsGoal(1);');
     }else if(id===32){
      rows=[{id:1}];await make(chunks.qr.replaceAll('await import(','await loadModule('),'',{getData:data,loadModule:async()=>({loadQrGenerator:async()=>null})},'return openQRModal(1);');
     }else if(id===33||id===34){
      rows=[{id:1,date:'invalid',warrantyMonths:0}];make(chunks.warranty,'',{getData:data,parseReceiptDate:()=>new Date(NaN)},id===33?'openGoogleCalendar(1);':'downloadICS(1);');
     }else make(chunks.csv,'',{getData:data},id===35?'exportAllBookingsCSV();':'exportSteuerCSV();');
     return {writes};
    },{id:item.id,chunks,locale});
    assert.equal(result.writes,0,'unexpected fixture mutation');
    const expected=locale==='en'?item.en:item.de;
    if(item.id===29)assert.equal(result.text,expected);
    else {const actual=messages.at(-1);assert.deepEqual(actual,{kind:item.kind,text:expected});assert.equal(messages.length,item.id===28?2:1);}
    evidence.push({id:item.id,locale,status:'pass'});console.log('PASS candidate '+item.id+' '+locale);
   }catch(error){evidence.push({id:item.id,locale,status:'fail',error:String(error)});console.error('FAIL candidate '+item.id+' '+locale,error);}
   finally{page.off('dialog',onDialog);}
  }
 }
 }finally{await browser.close();await new Promise(r=>server.close(r));fs.mkdirSync('test-results/budget-runtime',{recursive:true});fs.writeFileSync('test-results/budget-runtime/evidence.json',JSON.stringify(evidence,null,2));}
 assert.equal(evidence.length,72);assert.equal(evidence.filter(x=>x.status==='pass').length,72);
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
