import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {wishesText} from '../../shared/toolya/i18n/wishes-copy.mjs';
const source=readFileSync(new URL('../../tools/wishes/app.mjs',import.meta.url),'utf8');
function fixture(){
 const start=source.indexOf('function wishExtrasDraft()'),end=source.indexOf('function updateWishExtrasPreview()',start);
 assert.ok(start>=0&&end>start);
 const fields=Object.fromEntries([['wishImageUrl','https://example.invalid/a'],['wishTargetPrice','42'],['wishQuantity','2'],['wishStatus','planned']].map(([id,value])=>[id,{value,dataset:{cloudEdited:'true'}}]));
 let renders=0;
 const api=new Function('$','updateWishExtrasPreview',source.slice(start,end)+'return {wishExtrasDraft,clearConfirmedWishExtras};')(id=>fields[id],()=>renders++);
 return {...api,fields,renders:()=>renders};
}
test('confirmed cloud save clears only the submitted unchanged draft',()=>{
 const f=fixture(),draft=f.wishExtrasDraft();
 assert.equal(f.clearConfirmedWishExtras(draft),true);
 assert.equal(f.fields.wishTargetPrice.value,'');assert.equal(f.fields.wishQuantity.value,'1');assert.equal(f.fields.wishStatus.value,'open');assert.equal(f.renders(),1);
});
test('newer cloud edits survive a delayed confirmation',()=>{
 const f=fixture(),draft=f.wishExtrasDraft();f.fields.wishTargetPrice.value='99';
 assert.equal(f.clearConfirmedWishExtras(draft),false);assert.equal(f.fields.wishTargetPrice.value,'99');assert.equal(f.renders(),0);
});
test('cloud and gift save messages translate reversibly',()=>{
 for(const [de,en] of [['Cloud-Speicherbestätigung fehlt. Bitte Cloud-Stand prüfen.','Cloud save confirmation is missing. Check the cloud data.'],['Eingaben wurden geändert. Bitte Cloud-Aktualisierung erneut starten.','Inputs changed. Start the cloud update again.'],['Geschenk gespeichert. Die Abstimmung konnte nicht aktualisiert werden.','Gift saved. Coordination could not be refreshed.'],['Anlassbudget gespeichert.','Occasion budget saved.']]){
 assert.equal(wishesText(de,'en'),en);assert.equal(wishesText(en,'de'),de);
 }
});
