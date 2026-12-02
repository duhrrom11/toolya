import test from 'node:test';
import assert from 'node:assert/strict';
import {accountBalances,createTransfer} from '../tools/budget/budget-accounts.mjs';
import {cashflow} from '../tools/budget/budget-relations.mjs';
test('legacy entries and opening balances',()=>{const a=[{id:'cash',name:'Cash',openingCents:5000}];const r=accountBalances(a,[{price:10,entryType:'ausgabe'}]);assert.equal(r.totalCents,4000);assert.equal(r.accounts[0].balanceCents,-1000);});
test('transfer is neutral',()=>{const a=[{id:'cash',name:'Cash',openingCents:5000}];const e=createTransfer(a,[],{from:'cash',to:'default',cents:1000,date:'2026-12-02'},1);const r=accountBalances(a,e);assert.equal(r.totalCents,5000);assert.equal(r.accounts[0].balanceCents,1000);assert.equal(cashflow(e).income,0);assert.equal(cashflow(e).expense,0);});
test('reject same account',()=>assert.throws(()=>createTransfer([],[],{from:'default',to:'default',cents:100,date:'2026-12-02'})));
