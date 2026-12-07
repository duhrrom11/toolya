import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {wishesText} from '../../shared/toolya/i18n/wishes-copy.mjs';
const source=readFileSync(new URL('../../tools/wishes/occasions.mjs',import.meta.url),'utf8');
function fixture(kind='save',accept=true){
 const fields=Object.fromEntries(['title','person','date','repeat','remind','notes','save','status','form'].map(id=>[id,{value:'',checked:false,disabled:false,textContent:''}]));
 Object.assign(fields.title,{value:'Fixture'});fields.date.value='2027-01-01';fields.remind.value='14';
 let handler,resolve,reject,calls=0,resets=0,renders=0;
 const pending=new Promise((a,b)=>{resolve=a;reject=b});
 const item={id:'fixture'},card={isConnected:true},remove={disabled:false,addEventListener(_,fn){handler=fn}};fields.form.addEventListener=(_,fn)=>handler=fn;
 const chain={update(){calls++;return this},insert(){calls++;return this},delete(){calls++;return this},eq(){return this},select(){return kind==='delete'?pending:this},single(){return pending}};
 const start=source.indexOf(kind==='save'?"$('form').addEventListener('submit'":"remove.addEventListener('click',async()=>");
 const end=source.indexOf(kind==='save'?"\n$('cancel').addEventListener":"\n  controls.append",start);
 assert.ok(start>=0&&end>start);
 const draft=source.slice(source.indexOf('const draft='),source.indexOf('\nconst today='));
 const api=new Function('$','db','item','card','remove','confirm','reset','render',"let user={id:'owner'},items=[item],editing='fixture',mutationBusy=false,editorRevision=0;"+draft+';'+source.slice(start,end)+";return {items:()=>items,busy:()=>mutationBusy,edit:()=>editorRevision++,setUser:v=>user=v}")(id=>fields[id],{from:()=>chain},item,card,remove,()=>accept,()=>resets++,()=>renders++);
 return {...api,fields,remove,card,resolve,reject,click:()=>handler({preventDefault(){}}),calls:()=>calls,resets:()=>resets,renders:()=>renders};
}
test('occasion save blocks duplicate submission and preserves new draft',async()=>{
 const f=fixture(),p=f.click();await f.click();assert.equal(f.calls(),1);f.fields.title.value='new private draft';f.resolve({data:{id:'fixture',title:'Fixture'},error:null});await p;
 assert.equal(f.resets(),0);assert.equal(f.fields.title.value,'new private draft');assert.equal(f.renders(),1);assert.equal(f.busy(),false);assert.equal(f.fields.save.disabled,false);
});
test('occasion save confirmed unchanged draft resets editor',async()=>{
 const f=fixture(),p=f.click();f.resolve({data:{id:'fixture'},error:null});await p;assert.equal(f.resets(),1);assert.equal(f.renders(),1);
});
test('occasion delete requires confirmation and confirmed matching row',async()=>{
 const cancelled=fixture('delete',false);await cancelled.click();assert.equal(cancelled.calls(),0);
 const f=fixture('delete'),p=f.click();await f.click();assert.equal(f.calls(),1);f.resolve({data:[],error:null});await p;assert.equal(f.items().length,1);assert.equal(f.remove.disabled,false);assert.equal(f.fields.status.textContent,'Löschen fehlgeschlagen.');
});
test('occasion delete rejection restores controls and retains row',async()=>{
 const f=fixture('delete'),p=f.click();f.reject(Error('offline'));await p;assert.equal(f.items().length,1);assert.equal(f.busy(),false);assert.equal(f.remove.disabled,false);assert.notEqual(wishesText(f.fields.status.textContent,'en'),f.fields.status.textContent);
});
test('occasion delete confirmed preserves newer editor draft',async()=>{
 const f=fixture('delete'),p=f.click();f.edit();f.resolve({data:[{id:'fixture'}],error:null});await p;assert.equal(f.items().length,0);assert.equal(f.resets(),0);assert.equal(f.renders(),1);
});
test('occasion save response after owner change does not reset or render',async()=>{
 const f=fixture(),p=f.click();f.setUser({id:'other'});f.resolve({data:{id:'fixture'},error:null});await p;assert.equal(f.resets(),0);assert.equal(f.renders(),0);assert.equal(f.busy(),false);
});
