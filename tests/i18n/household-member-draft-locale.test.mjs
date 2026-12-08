import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';

const source=readFileSync(new URL('../../tools/housemates/index.html',import.meta.url),'utf8');

test('household locale render leaves private member choices and split controls intact',()=>{
 const start=source.indexOf('function renderApp({ preserveMemberInputs = false } = {})');
 const end=source.indexOf('/* Sticky Notes */',start);
 assert.ok(start>=0&&end>start);
 const ids=['receiptPaymentPayer','cleanTaskAssignee','contractPayer','eventOwner','noteAuthorInput'];
 const stats=['statIncome','statExpense','statBalance','statFixRatio','statNoteCount','categoryChartSummary','cashflowChartSummary','budgetProgressList'];
 const {document}=parseHTML(ids.map(id=>'<select id="'+id+'"><option value="A">A</option><option value="Privat Löschen" selected>Privat Löschen</option></select>').join('')+'<div id="splitCheckboxes"><input name="splitMate" value="A" type="checkbox"><input name="splitMate" value="Privat Löschen" type="checkbox"></div>'+stats.map(id=>'<div id="'+id+'"></div>').join(''));
 const names=['A','Privat Löschen'],options=ids.map(id=>document.getElementById(id).lastElementChild),boxes=[...document.querySelectorAll('[name="splitMate"]')];
 boxes[0].checked=false;boxes[1].checked=true;
 const snapshot=JSON.stringify(names);
 let memberRebuilds=0,displayRenders=0;
 const noOp=()=>{};
 const ctx={document,window:{__toolyaUILocale:'de'},getFlatmateNames:()=>names,getData:()=>[],getBudgets:()=>({}),getNotes:()=>[],defaultCategories:[],categoryChartInstance:null,cashflowChartInstance:null,formatHouseholdDisplayAmount:n=>String(n),formatHouseholdCategoryLabel:n=>n,escapeUserHtml:n=>n,replaceMateOptions:()=>{memberRebuilds++;},renderStickyNotes:()=>{displayRenders++;},renderEvents:noOp,renderInventory:noOp,renderDietMatrix:noOp,renderSavingsGoals:noOp,renderSettlementAndExpenses:noOp,renderCleaningPlan:noOp,renderShoppingList:noOp,renderCookingPlan:noOp,renderContracts:noOp,renderInfoBoard:noOp,renderFlatmateModalList:noOp,saveData:()=>assert.fail('locale render must not write')};
 const render=runInNewContext(source.slice(start,end)+'\nrenderApp',ctx);
 for(const lang of ['en','de','en']){
  ctx.window.__toolyaUILocale=lang;render({preserveMemberInputs:true});
  ids.forEach((id,i)=>assert.equal(document.getElementById(id).lastElementChild,options[i]));
  assert.ok(options.every(option=>option.hasAttribute('selected')));
  assert.deepEqual([...document.querySelectorAll('[name="splitMate"]')],boxes);
  assert.equal(boxes[0].checked,false);assert.equal(boxes[1].checked,true);
  assert.equal(document.getElementById('categoryChartSummary').textContent,lang==='en'?'No expenses this month.':'Keine Ausgaben in diesem Monat.');
 }
 assert.equal(memberRebuilds,0);assert.equal(displayRenders,3);assert.equal(JSON.stringify(names),snapshot);
 render();
 assert.equal(memberRebuilds,5,'normal data render still refreshes members');
 assert.equal(document.querySelectorAll('[name="splitMate"]').length,2);
 assert.ok([...document.querySelectorAll('[name="splitMate"]')].every(box=>box.checked));
 assert.match(source,/if \(!householdReadyForLocaleRefresh\) return;\s*renderApp\(\{ preserveMemberInputs: true \}\);/);
});
