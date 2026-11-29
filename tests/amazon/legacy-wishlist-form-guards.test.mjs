import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=name=>readFileSync(new URL('../../tools/wishes/'+name,import.meta.url),'utf8');
test('gift finder reset is synchronous and retains community search',()=>{
 const s=source('gift-finder.mjs'),start=s.indexOf("$('giftFinderReset').addEventListener"),end=s.indexOf("\n});",start)+4;
 assert.ok(start>=0&&end>start);
 let reset=0,cleared=0,handler;
 const fields={giftFinderReset:{addEventListener:(_,fn)=>handler=fn},giftFinderForm:{reset:()=>reset++},giftFinderResults:{replaceChildren:()=>cleared++},giftFinderStatus:{textContent:''}};
 new Function('$',s.slice(start,end))(id=>fields[id]);handler();
 assert.equal(reset,1);assert.equal(cleared,1);assert.match(s,/function getCandidates/);
});
test('Amazon import clears preview only after confirmed current-owner response',()=>{
 const s=source('amazon-import.mjs'),start=s.indexOf('commit.onclick=async()=>'),end=s.indexOf('return reset;',start),code=s.slice(start,end);
 assert.ok(start>=0&&end>start);
 const guard=code.indexOf('if(error)throw error;if(s.uid!==getUser()?.id||s.gen!==generation)return;');
 assert.ok(guard>=0);for(const token of ["input.value=''","name.value=''","visibility.value='private'","previewInfo.length=0","results.replaceChildren()"])assert.ok(code.indexOf(token)>guard,token);
});
test('list creation resets only unchanged submitted controls',()=>{
 const s=source('lists-dashboard.mjs'),start=s.indexOf("if($('listTitle').value===submittedTitle)"),end=s.indexOf('const refresh=',start);
 assert.ok(start>=0&&end>start);
 const fields={listTitle:{value:'new title'},listDescription:{value:'old'},listVisibility:{value:'public'},listIcon:{value:'new icon',selectedIndex:4},listColor:{value:'old color',selectedIndex:3}};
 new Function('$','submittedTitle','submittedDescription','visibility','submittedIcon','submittedColor',s.slice(start,end))(id=>fields[id],'old title','old','private','old icon','old color');
 assert.equal(fields.listTitle.value,'new title');assert.equal(fields.listDescription.value,'');assert.equal(fields.listVisibility.value,'public');assert.equal(fields.listIcon.selectedIndex,4);assert.equal(fields.listColor.selectedIndex,0);
});
