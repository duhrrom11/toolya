import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateBudgetSnapshot} from '../../shared/toolya/cloud-controller.mjs';
import {confirmCloudReplacement} from '../../shared/toolya/cloud-backup.mjs';
import {validateCapture} from '../../tools/budget/budget-capture.mjs';
import {validatePlanning} from '../../tools/budget/budget-planning.mjs';
import {createTransfer} from '../../tools/budget/budget-accounts.mjs';

// Exercise the actual page handlers and production validators, with only the browser
// file/dialog interfaces and cloud repository replaced. No external requests.
const html=fs.readFileSync(new URL('../../tools/budget/index.html',import.meta.url),'utf8');
function section(start,end){const from=html.indexOf(start),to=html.indexOf(end,from);assert.ok(from>=0&&to>from);return html.slice(from,to);}
const backupSource=section(html.includes('function buildHaushaltsbuchBackup(snapshot)')?'function buildHaushaltsbuchBackup(snapshot)':'function exportBackup() {','async function exportPDF()');
const safeSource=section('async function toolyaSafeCloudImport(snapshot) {','function toolyaCloudBlock(').replaceAll('await import(','await loadModule(');
const accounts=[{id:'travel',name:'Synthetic travel',openingCents:13500}];
const entries=createTransfer(accounts,[],{from:'default',to:'travel',cents:2000,date:'2028-02-29'},100);
const original={accounts,entries,budgets:{Food:50},goals:[],cleverSparen:{},bankPreferences:{profiles:[],rules:[]},planning:validatePlanning({}),capture:validateCapture({})};
function fixture(initial=original,lang='en',decisions=[]){
 let data=structuredClone(initial),revision=1,writes=0,pending;
 const downloads=[],safety=[],messages=[],confirmations=[];
 const controller={ready:true,sessionGeneration:1,get revision(){return revision},snapshot:()=>structuredClone(data),replace:async(next,options)=>{assert.equal(options.expectedRevision,revision);data=structuredClone(validateBudgetSnapshot(next));revision++;writes++;return data;}};
 const confirm=message=>{confirmations.push(message);return decisions.length?decisions.shift():true;};
 const window={__toolyaUILocale:lang,toolyaBudgetValidateCapture:validateCapture,toolyaBudgetValidatePlanning:validatePlanning,confirm};
 const loadModule=async path=>path.endsWith('cloud-backup.mjs')?{confirmCloudReplacement,exportJsonBackup:(data,filename)=>safety.push({data:JSON.parse(JSON.stringify(data)),filename})}:{validateBudgetSnapshot};
 const document={createElement(tag){assert.equal(tag,'a');return {click(){downloads.push({blob:this.href,filename:this.download});}};}};
 const URL={createObjectURL:blob=>blob,revokeObjectURL(){}};
 const FileReader=class{readAsText(file){pending=Promise.resolve().then(()=>this.onload({target:{result:file.text}}));}};
 const run=Function('controller','window','loadModule','document','URL','FileReader','confirm','alert','console','setTimeout',`
 const toolyaCloudReady=true,toolyaCloudUserId='synthetic',toolyaCloudController=controller;
 const toolyaCloudSnapshot=()=>controller.snapshot(),getData=()=>toolyaCloudSnapshot().entries,getBudgets=()=>toolyaCloudSnapshot().budgets,getSavingsGoals=()=>toolyaCloudSnapshot().goals;
 const renderApp=()=>{};
 ${safeSource}\n${backupSource}\nreturn {exportBackup,importBackup};`)(controller,window,loadModule,document,URL,FileReader,confirm,m=>messages.push(m),{error(){}},()=>{});
 return {state:()=>structuredClone(data),writes:()=>writes,downloads,safety,messages,confirmations,async download(){run.exportBackup();return JSON.parse(await downloads.at(-1).blob.text());},async restore(value){const input={files:[{size:JSON.stringify(value).length,text:JSON.stringify(value)}],value:'synthetic.json'};run.importBackup({target:input});await pending;assert.equal(input.value,'');}};
}
for(const lang of ['de','en']){
 test(`${lang}: actual backup handler retains account IDs, balances and transfer links`,async()=>{
  const f=fixture(original,lang),backup=await f.download();
  assert.equal(backup.format,'helferlein-haushaltsbuch');assert.equal(backup.version,1);
  assert.deepEqual(backup.accounts,accounts);assert.deepEqual(backup.data,entries);assert.equal(f.writes(),0);
  const empty=fixture({...original,accounts:[],entries:[]},lang);
  await empty.restore(backup);assert.deepEqual(empty.state(),original);assert.equal(empty.writes(),1);
  assert.equal(empty.safety[0].data.format,'helferlein-haushaltsbuch');assert.deepEqual(empty.safety[0].data.accounts,[]);
  assert.ok(empty.confirmations[0].includes(lang==='en'?'Accounts: 0 → 1':'Konten: 0 → 1'));
 });
 test(`${lang}: legacy partial backup without accounts preserves current accounts`,async()=>{
  const f=fixture(original,lang);await f.restore({format:'helferlein-haushaltsbuch',version:1,budgets:{Food:75}});
  assert.equal(f.writes(),1);assert.deepEqual(f.state().accounts,accounts);assert.deepEqual(f.state().entries,entries);assert.deepEqual(f.state().budgets,{Food:75});
 });
 test(`${lang}: raw old safety snapshot restores accounts and entries together`,async()=>{
  const f=fixture({...original,accounts:[],entries:[]},lang);await f.restore(original);
  assert.equal(f.writes(),1);assert.deepEqual(f.state(),original);assert.equal(f.safety[0].data.format,'helferlein-haushaltsbuch');
 });
 test(`${lang}: invalid account section and orphaned transfer never overwrite data`,async()=>{
  for(const payload of [{accounts:null},{accounts:[{id:'travel',name:'Synthetic',openingCents:1.5}]},{accounts:[]},{data:entries,accounts:[]}]){
   const f=fixture(original,lang);await f.restore({format:'helferlein-haushaltsbuch',version:1,...payload});
   assert.equal(f.writes(),0);assert.deepEqual(f.state(),original);assert.equal(f.safety.length,0);assert.equal(f.messages.length,1);
  }
 });
 test(`${lang}: declining restore preserves existing accounts, entries and balances`,async()=>{
  const f=fixture(original,lang,[false]);await f.restore({format:'helferlein-haushaltsbuch',version:1,data:[],accounts:[]});
  assert.equal(f.writes(),0);assert.deepEqual(f.state(),original);assert.equal(f.safety.length,0);
 });
}
