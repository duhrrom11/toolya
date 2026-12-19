import test from 'node:test';
import assert from 'node:assert/strict';
import { laterPurchaseDate, paydayItems, paydayWindow, previewPurchase, purchaseWithoutExpectedIncome, spendableOpening, paydayReportHtml } from '../../tools/budget/payday.mjs';
const today = '2026-12-15',
  due = '2026-12-17';
const bill = { id: 'rent', title: 'Rent', due, cents: 42000 };
const plan = {
  id: 'wage',
  title: 'Wage',
  start: '2026-12-20',
  cents: 10000,
  direction: 'income',
  interval: 'monthly',
};
const sample = () => paydayItems([], { bills: [bill] }, today);
test('trial changes exactly one line and exposes the first shortfall', () => {
  const snapshot = sample();
  const result = previewPurchase(snapshot, 100000, 10000, 8600, due);
  assert.deepEqual(
    [result.base, result.trial, result.low, result.first],
    [48000, 39400, 39400, null],
  );
  assert.equal(result.steps.filter((r) => r.kind === 'trial').length, 1);
  assert.equal(previewPurchase(snapshot, 100000, 10000, 50000, due).first, due);
  assert.equal(snapshot.items.length, 1);
});
test('today is posted, valid links count once, transfers and private fields stay out', () => {
  const entries = [
    { id: 1, date: today, price: 420, note: 'secret' },
    { id: 2, date: due, price: 50, title: 'Dinner', photos: ['secret'] },
    { id: 3, date: due, price: 100, transferId: 4 },
    { id: 4, date: due, price: 100, transferId: 3, category: 'Einnahme' },
    {
      id: 5,
      date: plan.start,
      planOccurrence: 'wage:' + plan.start,
      entryType: 'einnahme',
      price: 100,
    },
  ];
  const x = paydayItems(entries, { bills: [{ ...bill, paidBookingId: 1 }], plans: [plan] }, today);
  assert.deepEqual(
    x.items.map((i) => i.cents),
    [-5000, 10000],
  );
  assert(!JSON.stringify(x).includes('secret'));
  entries[0].date = due;
  assert.equal(
    paydayItems(entries, { bills: [{ ...bill, paidBookingId: 1 }] }, today).items.filter(
      (x) => x.cents === -42000,
    ).length,
    1,
  );
});
test('overdue bills stay visible and the next payday is excluded, even in February', () => {
  const x = paydayItems(
    [],
    { payday: 31, bills: [bill, { ...bill, id: 'b', due: '2028-02-29' }] },
    '2028-02-28',
  );
  assert.equal(x.end, '2028-02-28');
  assert.equal(x.items.length, 1);
  assert.equal(x.items[0].kind, 'overdue');
  assert.equal(previewPurchase(x, 0, 0, 0, x.end).first, x.today);
  assert.throws(() => previewPurchase(x, 0, 0, 0, '2028-02-29'));
});
test('equal amounts flagged, same-day income does not hide a temporary shortfall', () => {
  const x = paydayItems(
    [{ date: due, price: 420 }],
    { bills: [bill], plans: [{ ...plan, start: due, cents: 90000 }] },
    today,
  );
  assert.equal(x.items.filter((i) => i.review).length, 2);
  const result = previewPurchase(x, 50000, 0, 0, due);
  assert.equal(result.low, -34000);
  assert.equal(result.trial, 56000);
  assert.equal(result.first, due);
});
test('invalid amounts and stale dates do not produce a reassuring result', () => {
  for (const bad of [-1, 0.5, NaN]) assert.throws(() => previewPurchase(sample(), 0, 0, bad, due));
  assert.throws(() => paydayItems([{ date: due, price: 'invalid' }], {}, today));
  assert.throws(() => previewPurchase(sample(), 1, 1, 1, '2026-01-01'));
});
test('a same-day booking flags an unlinked bill without silently dropping it', () => {
  const x = paydayItems([{ date: today, price: 420 }], { bills: [{ ...bill, due: today }] }, today);
  assert.equal(x.items.length, 1);
  assert.equal(x.items[0].review, true);
});
test('a gap before purchase cannot be solved by lowering the purchase price', () => {
  const x = paydayItems([], { bills: [bill], plans: [{ ...plan, cents: 90000 }] }, today);
  const result = previewPurchase(x, 40000, 0, 5000, '2026-12-22');
  assert.equal(result.baseLow, -2000);
  assert.equal(result.trial, 83000);
});
test('a shifted payday spans a year boundary with a 35-day preview window', async () => {
  const { shiftDay, paydayWindow } = await import('../../tools/budget/payday.mjs');
  const window = paydayWindow([], { bills: [{ ...bill, due: '2027-01-03' }] }, today);
  assert.equal(window.defaultEnd, '2026-12-31');
  assert.equal(window.end, '2027-01-18');
  assert.equal(window.items.length, 1);
  assert.equal(shiftDay('2028-03-01', -1), '2028-02-29');
});

test('purchase limit is available before entering a price and ignores lows before the purchase', () => {
  const x = paydayItems([], {
    bills: [{ ...bill, cents: 80000 }, { ...bill, id: 'later', due: '2026-12-26', cents: 30000 }],
    plans: [{ ...plan, cents: 60000 }],
  }, today);
  const pickedDate = '2026-12-22';
  const zero = previewPurchase(x, 100000, 10000, 0, pickedDate);
  assert.equal(zero.baseLow, 10000);
  assert.equal(zero.purchaseLimit, 40000);
  assert.equal(previewPurchase(x, 100000, 10000, zero.purchaseLimit, pickedDate).low, 0);
  assert.equal(previewPurchase(x, 100000, 10000, zero.purchaseLimit + 1, pickedDate).low, -1);
  assert.equal(previewPurchase(x, 80000, 10000, 0, pickedDate).purchaseLimit, null);
});
test('a same-day income does not raise the purchase limit before it arrives', () => {
  const x = paydayItems([], { bills: [bill], plans: [{ ...plan, start: due, cents: 90000 }] }, today);
  assert.equal(previewPurchase(x, 50000, 0, 0, due).purchaseLimit, 8000);
});

test('planned income dates can be chosen without changing the saved default or projection', () => {
  const opening = [
    { date: today, entryType: 'einnahme', price: 99 },
    { date: '2026-12-20', entryType: 'einnahme', price: 12 },
    { date: '2027-01-19', entryType: 'einnahme', price: 34 },
    { date: '2027-01-20', entryType: 'einnahme', price: 56 },
  ];
  const recurring = { bills: [bill], plans: [plan] };
  const x = paydayWindow(opening, recurring, today);
  assert.deepEqual(x.suggestedPaydays, ['2026-12-20', '2027-01-19']);
  assert.equal(x.defaultEnd, '2026-12-31');
  assert.equal(x.items.some((item) => item.date === '2027-01-19'), false);
  assert.equal(recurring.plans[0].start, '2026-12-20');
  assert.equal(opening.length, 4);
});

test('suggests the first day after opt-in income only when the reserve stays intact', () => {
  const selected = { today, end:'2026-12-22', items:[
    {date:'2026-12-16', cents:-2000, kind:'bill'},
    {date:'2026-12-17', cents:5000, kind:'plan'},
    {date:'2026-12-21', cents:-1500, kind:'bill'},
  ] };
  assert.equal(laterPurchaseDate(selected, 14000, 10000, 5000, today), '2026-12-18');
  assert.equal(laterPurchaseDate({...selected,items:selected.items.filter(x=>x.cents<0)}, 14000, 10000, 5000, today), null);
  assert.equal(laterPurchaseDate({...selected,end:'2026-12-17'}, 14000, 10000, 5000, today), null);
  assert.equal(laterPurchaseDate(selected, 11000, 10000, 5000, today), null);
  assert.equal(laterPurchaseDate(selected, 14000, 10000, 100, today), null);
});

test('recorded balance omits future income, rejects broken transfers and is never assumed',async()=>{
 const {recordedOpening}=await import('../../tools/budget/payday.mjs');
 const today='2026-12-16';
 const accounts=[{id:'one',name:'One',openingCents:120000}];
 const rows=[{id:1,date:today,price:200,accountId:'one'},
  {id:2,date:'2026-12-17',price:50,entryType:'einnahme'}];
 assert.equal(recordedOpening(rows,accounts,today),100000);
 assert.equal(recordedOpening(rows,[],today),null);
 assert.equal(recordedOpening([{...rows[0],accountId:'gone'}],accounts,today),null);
 assert.equal(recordedOpening([{...rows[0],price:'unknown'}],accounts,today),null);
 const transfer=[{id:3,transferId:4,date:today,price:70},
  {id:4,transferId:3,date:today,price:70,accountId:'one',entryType:'einnahme'}];
 assert.equal(recordedOpening([...rows,...transfer],accounts,today),100000);
 assert.equal(recordedOpening([...rows,transfer[0]],accounts,today),null);
});

test('irregular income is counted only when selected, and posted income stays in opening balance',()=>{
 const entries=[{id:1,date:today,price:200,entryType:'einnahme'},
 {id:2,date:'2026-12-19',price:120,entryType:'einnahme'},
 {id:3,date:'2026-12-23',price:80,entryType:'einnahme'}];
 const snapshot=paydayItems(entries,{bills:[bill]},today);
 assert.deepEqual(snapshot.items.map(x=>x.cents),[-42000,12000,8000]);
 const expenses={...snapshot,items:snapshot.items.filter(x=>x.cents<0)};
 assert.equal(previewPurchase(expenses,100000,10000,8600,due).trial,39400);
 assert.equal(previewPurchase(expenses,100000,10000,50000,due).trial,-2000);
 assert.equal(previewPurchase(snapshot,100000,10000,8600,due).trial,59400);
 assert.equal(previewPurchase(snapshot,100000,10000,50000,due).first,due);
 assert.equal(entries.length,3);
});

test('unavailable funds are kept separate from the reserve and cannot increase spending',()=>{
 const snapshot=paydayItems([],{bills:[bill]},today);
 const opening=100000;
 const available=spendableOpening(opening,12000);
 assert.equal(available,88000);
 assert.equal(previewPurchase(snapshot,available,10000,8600,due).trial,27400);
 assert.equal(previewPurchase(snapshot,available,10000,8600,due).purchaseLimit,36000);
 assert.equal(opening,100000);
 assert.equal(spendableOpening(40000,50000),-10000); // Other accounts may already be overdrawn.
 assert.equal(spendableOpening(-1000,0),-1000);
 assert.equal(spendableOpening(opening),opening);
 for(const invalid of [-1,0.5,NaN,Infinity,'10'])assert.throws(()=>spendableOpening(opening,invalid));
});

test('printable purchase preview uses selected amounts, excludes sensitive details and never changes bookings',()=>{
 const entries=[{id:1,date:today,price:200,entryType:'einnahme',title:'PRIVATE POSTED'},
  {id:2,date:'2026-12-19',price:120,entryType:'einnahme',title:'PRIVATE INCOME'},
  {id:3,date:'2026-12-23',price:80,entryType:'einnahme',title:'PRIVATE NOT SELECTED'}];
 const snapshot=paydayItems(entries,{bills:[{...bill,title:'PRIVATE <img src=x>'}]},today);
 const selected={...snapshot,items:snapshot.items.filter(x=>x.cents!==8000)};
 const before=structuredClone(selected);
 for(const en of [false,true]){
  const html=paydayReportHtml(selected,100000,12000,10000,8600,due,en);
  assert.match(html,en?/<html lang="en">/:/<html lang="de">/);
  assert.match(html,en?/Expected income \(not yet available\)<\/th><td>€120\.00/:/Erwartete Einnahmen \(noch nicht verfügbar\)<\/th><td>120,00/);
  assert.match(html,en?/Remaining after purchase<\/th><td>€394\.00/:/Nach Testkauf am Ende übrig<\/th><td>394,00/);
  assert.match(html,en?/Lowest amount after reserve<\/th><td>€274\.00/:/Tiefster Stand nach Rücklage<\/th><td>274,00/);
  assert.match(html,/Content-Security-Policy/);
  assert.doesNotMatch(html,/PRIVATE|<script|<img|https?:|<iframe/);
 }
 assert.deepEqual(selected,before);
 const negative=paydayReportHtml({...selected,items:selected.items.filter(x=>x.cents<0)},100000,0,10000,50000,due,true);
 assert.match(negative,/Remaining after purchase<\/th><td>-€20\.00/);
 assert.match(negative,/First below reserve on/);
 for(const args of [[-1,10000,8600,due],[0,-1,8600,due],[0,10000,-1,due],[0,10000,8600,'2026-01-01']]){
  assert.throws(()=>paydayReportHtml(selected,100000,...args));
 }
 assert.throws(()=>paydayReportHtml({...selected,items:[{date:'2027-03-01',cents:10000}]},100000,0,10000,0,due));
});

test('expected-income downside retains the exact same expenses and purchase, no writes',()=>{
 const snapshot={today,end:'2026-12-24',items:[{date:due,cents:-42000,kind:'bill',title:'PRIVATE'},
 {date:'2026-12-19',cents:12300,kind:'booking',title:'PRIVATE INCOME'}]};
 const before=structuredClone(snapshot),when='2026-12-20';
 const withIncome=previewPurchase(snapshot,100000,10000,50000,when);
 const without=purchaseWithoutExpectedIncome(snapshot,100000,10000,50000,when);
 assert.equal(withIncome.trial,10300);assert.equal(withIncome.low,10300);
 assert.equal(without.trial,-2000);assert.equal(without.low,-2000);
 assert.equal(purchaseWithoutExpectedIncome({...snapshot,items:snapshot.items.slice(0,1)},100000,10000,50000,when),null);
 for(const en of [false,true]){
  const h=paydayReportHtml(snapshot,100000,0,10000,50000,when,en);
  assert.match(h,en?/Without expected income at end<\/th><td>-€20\.00/:/Ohne erwartete Einnahmen am Ende<\/th><td>-20,00/);
  assert.match(h,en?/Without expected income: lowest amount/:/Ohne erwartete Einnahmen: tiefster Stand/);
  assert.doesNotMatch(h,/PRIVATE/);
 }
 assert.deepEqual(snapshot,before);
});

test('fallback limit distinguishes zero spare cash from an unavoidable shortfall',()=>{
  const snapshot={today,end:due,items:[
    {date:today,cents:25000,title:'PRIVATE'},
    {date:due,cents:-42000,title:'PRIVATE'}
  ]};
  const before=structuredClone(snapshot);
  for(const en of [false,true]){
    const label=en?'Limit without expected income':'Kaufgrenze ohne erwartete Einnahmen';
    const report=total=>paydayReportHtml(snapshot,total,1000,10000,1,due,en);
    assert(report(53000).includes(label+'</th><td>'+(en?'€0.00':'0,00')));
    assert(!report(52999).includes(label));
    assert(report(52999).includes(en?'Shortfall even without purchase':'Lücke schon ohne Kauf'));
    assert(!report(52999).includes('PRIVATE'));
  }
  assert.deepEqual(snapshot,before);
});
