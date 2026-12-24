import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../../tools/budget/index.html',import.meta.url),'utf8');
const start=html.indexOf('function parseReceiptAmount(raw)');
const end=html.indexOf('async function saveReceiptInternal()',start);
assert.ok(start>=0 && end>start);
const parse=vm.runInNewContext(html.slice(start,end)+';parseReceiptAmount');
test('receipt amount accepts explicit decimal separators without locale dependence',()=>{
 for(const [raw,expected] of [['42,80',42.8],['42.80',42.8],['1.234,56',1234.56],['1,234.56',1234.56],['42',42],['0.01',0.01],[' 42,8 ',42.8]]) assert.equal(parse(raw),expected,raw);
});
test('receipt amount rejects ambiguous, invalid and nonpositive values',()=>{
 for(const raw of ['1.234','1,234','','0','-5','1e3','1.2.3','42,800','1 234','Infinity','9007199254740992']) assert.ok(Number.isNaN(parse(raw)),raw);
});
test('receipt input preserves raw text and save uses validated parser',()=>{
 assert.match(html,/<input type="text" inputmode="decimal" id="receiptPrice"/);
 assert.match(html,/const price = parseReceiptAmount\(priceInput.value\);/);
});
