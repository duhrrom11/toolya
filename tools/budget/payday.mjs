import { accountBalances } from './budget-accounts.mjs';
import { addCents, parseBankDate } from './budget-domain.mjs';
import { isIncome, signedBookingCents } from './budget-relations.mjs';
import { validatePlanning, forecast, payPeriod, billStatus } from './budget-planning.mjs';

const iso = (value) => parseBankDate(value, 'ISO');

export function shiftDay(day, offset) {
  const d = new Date(iso(day) + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

// A recorded balance is only a suggestion. The user must confirm that every
// account is available for spending. Never include a future booking twice.
export function recordedOpening(entries, accounts, today) {
  if (!Array.isArray(accounts) || !accounts.length) return null;
  try {
    const cutoff = iso(today);
    const posted = entries.filter(row => iso(row.date) <= cutoff);
    const transfers = new Map(posted.filter(row=>row.transferId!=null).map(row=>[row.id,row]));
    for (const row of transfers.values()) {
      const pair=transfers.get(row.transferId);
      if (!pair || pair.transferId!==row.id || pair.date!==row.date ||
          isIncome(pair)===isIncome(row) || signedBookingCents(pair)!==signedBookingCents(row)) return null;
    }
    const {totalCents,invalid}=accountBalances(accounts,posted);
    return invalid || Math.abs(totalCents)>99999999999 ? null : totalCents;
  } catch {
    return null;
  }
}

export function paydayWindow(entries, planning, today, accounts) {
  const defaultEnd = payPeriod(today, validatePlanning(planning).payday).end;
  const end = shiftDay(today, 34);
  // A suggested payday itself is excluded from spending through the preceding day.
  const snapshot = paydayItems(entries, planning, today, shiftDay(today, 35));
  const suggestedPaydays = [...new Set(snapshot.items.filter((item) =>
    item.date > snapshot.today && item.cents > 0
  ).map((item) => item.date))];
  return { ...snapshot, recorded:recordedOpening(entries,accounts,today), end, defaultEnd, suggestedPaydays, items: snapshot.items.filter((item) => item.date <= end) };
}

// The opening balance already includes posted transactions through today.
// Only named amounts and dates enter this local, disposable view.
export function paydayItems(entries, planning, today, through) {
  today = iso(today);
  const p = validatePlanning(planning);
  const end = through === undefined ? payPeriod(today, p.payday).end : iso(through);
  const { pending, actual, reserve } = forecast(entries, p, today, end);
  if (actual.invalid) throw Error('invalid-bookings');
  const items = [],
    postedToday = new Set();
  function append(date, title, cents, kind) {
    if (!Number.isSafeInteger(cents)) throw Error('invalid-money');
    items.push({ date, title: String(title ?? ''), cents, kind });
  }
  for (const entry of entries) {
    if (!entry || entry.transferId != null) continue;
    const date = iso(entry.date);
    if (date === today) postedToday.add(signedBookingCents(entry) * (isIncome(entry) ? 1 : -1));
    if (date <= today || date > end) continue;
    append(date, entry.title, signedBookingCents(entry) * (isIncome(entry) ? 1 : -1), 'booking');
  }
  for (const row of pending) {
    append(
      row.date,
      row.title,
      row.cents * (row.direction === 'income' ? 1 : -1),
      row.planId ? 'plan' : 'bill',
    );
  }
  for (const b of p.bills) {
    if (b.due < today && billStatus(entries, b, today, p.bills) === 'overdue') {
      append(b.due, b.title, -b.cents, 'overdue');
    }
  }
  items.sort((a, b) => a.date.localeCompare(b.date) || a.cents - b.cents);
  const counts = new Map();
  for (const x of items) {
    const key = x.date + '/' + x.cents;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  for (const x of items)
    x.review =
      (x.date === today && postedToday.has(x.cents)) || counts.get(x.date + '/' + x.cents) > 1;
  return { today, end, reserve, items };
}

// Exclude only funds already included in the recorded or manually entered balance.
export function spendableOpening(opening, unavailable = 0) {
  if (!Number.isSafeInteger(opening) || !Number.isSafeInteger(unavailable) || unavailable < 0)
    throw Error('invalid-unavailable-funds');
  return addCents(opening, -unavailable);
}

export function previewPurchase({ today, end, items }, opening, buffer, amount, when) {
  if (iso(when) < today || when > end || buffer < 0 || amount < 0) throw Error('invalid-scenario');
  let base = addCents(opening, -buffer),
    trial = base,
    low = base,
    first = base < 0 ? today : null;
  let baseLow = base;
  let afterPurchaseLow = null;
  const events = [...items, { date: when, kind: 'trial', title: '', cents: -amount }];
  // For uncertain same-day ordering, count outflows before income.
  events.sort((a, b) => a.date.localeCompare(b.date) || a.cents - b.cents);
  const steps = events.map((item) => {
    if (item.kind !== 'trial') base = addCents(base, item.cents);
    baseLow = Math.min(baseLow, base);
    if (item.kind === 'trial' || afterPurchaseLow !== null) {
      afterPurchaseLow = afterPurchaseLow === null ? base : Math.min(afterPurchaseLow, base);
    }
    trial = addCents(trial, item.cents);
    low = Math.min(low, trial);
    if (trial < 0 && !first) first = item.date < today ? today : item.date;
    return { ...item, after: trial };
  });
  // A smaller purchase cannot repair an existing shortfall. In that case there is no limit to offer.
  const purchaseLimit = baseLow < 0 ? null : afterPurchaseLow;
  return { base, trial, low, first, steps, baseLow, purchaseLimit };
}

// Show the downside when selected future receipts do not arrive. The same
// dates, outflows and purchase are retained; no saved plan is changed.
export function purchaseWithoutExpectedIncome(snapshot,opening,buffer,amount,when){
  if(!snapshot.items.some(item=>item.cents>0))return null;
  return previewPurchase({...snapshot,items:snapshot.items.filter(item=>item.cents<=0)},opening,buffer,amount,when);
}

// This is a local what-if, not advice to buy. Never assume unselected income or
// suggest a date outside the currently reviewed period.
export function laterPurchaseDate(snapshot, opening, buffer, amount, when, selectedResult) {
  const initial = selectedResult ?? previewPurchase(snapshot, opening, buffer, amount, when);
  if (amount <= 0 || initial.baseLow < 0 || initial.low >= 0) return null;
  // Because same-day payments precede income, only the day after a selected
  // inflow can improve the purchase limit. Test those days using the same model.
  const possible = [...new Set(snapshot.items.filter(item => item.cents > 0 && item.date >= when && item.date < snapshot.end)
    .map(item => shiftDay(item.date, 1)))].sort();
  for (const date of possible) {
    if (previewPurchase(snapshot, opening, buffer, amount, date).low >= 0) return date;
  }
  return null;
}

// Explicit local export: only aggregate values and scenario dates, never
// transaction titles, account identifiers, notes or individual payment rows.
export function paydayReportHtml(snapshot, total, unavailable, reserve, purchase, when, en = false) {
  const { today, end, items } = snapshot;
  if (iso(today) !== today || iso(end) !== end || iso(when) !== when || end < today ||
      end > shiftDay(today, 34) || !Array.isArray(items) ||
      items.some(x => iso(x.date) !== x.date || x.date > end || x.kind === 'trial'))
    throw Error('invalid-report');
  const available = spendableOpening(total, unavailable);
  const result = previewPurchase(snapshot, available, reserve, purchase, when);
  const noIncome = purchaseWithoutExpectedIncome(snapshot,available,reserve,purchase,when);
  const income = items.reduce((sum, item) => item.cents > 0 ? addCents(sum, item.cents) : sum, 0);
  const expenses = items.reduce((sum, item) => item.cents < 0 ? addCents(sum, -item.cents) : sum, 0);
  const t = (de, english) => en ? english : de;
  const money = c => new Intl.NumberFormat(en ? 'en-GB' : 'de-DE', {style:'currency',currency:'EUR'}).format(c / 100);
  const date = d => new Intl.DateTimeFormat(en ? 'en-GB' : 'de-DE', {dateStyle:'medium',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
  const line = (de, english, cents) => '<tr><th scope="row">'+t(de,english)+'</th><td>'+money(cents)+'</td></tr>';
  const title = t('Meine Kaufvorschau','My purchase preview');
  return '<!doctype html><html lang="'+(en?'en':'de')+'"><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;;style-src &apos;unsafe-inline&apos;">'+
    '<title>'+title+'</title><style>body{margin:1rem auto;padding:0 1rem;max-width:42rem;font:1rem/1.5 system-ui;color:#17233a;overflow-wrap:anywhere}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:.35rem;border-bottom:1px solid #8a9db7}td{text-align:right;font-variant-numeric:tabular-nums}tr{break-inside:avoid}@media print{body{margin:0;padding:0;font-size:10pt}h1{font-size:18pt}p{margin:.4em 0}}</style>'+
    '<body><strong>Toolya</strong><h1>'+title+'</h1><p>'+date(today)+' – '+date(end)+' · '+t('Testkauf am ','Trial purchase on ')+date(when)+'</p><p>'+
    t('Persönliche Momentaufnahme mit deinen ausgewählten Zahlungen. Erwartete Einnahmen sind noch nicht verfügbar; das Ergebnis ist keine Kaufempfehlung oder Zahlungsgarantie.',
      'Personal snapshot using your selected payments. Expected income is not yet available; this result is not purchase advice or a payment guarantee.')+'</p><table><tbody>'+
    line('Kontostand jetzt','Current balance',total)+line('Nicht verfügbar','Unavailable portion',unavailable)+
    line('Verfügbar vor der Rücklage','Available before reserve',available)+line('Rücklage','Reserve',reserve)+
    line('Ausgewählte Ausgaben','Selected expenses',expenses)+line('Erwartete Einnahmen (noch nicht verfügbar)','Expected income (not yet available)',income)+
    line('Testkauf','Trial purchase',purchase)+line('Ohne Kauf am Ende übrig','Remaining without purchase',result.base)+
    line('Nach Testkauf am Ende übrig','Remaining after purchase',result.trial)+
    line('Tiefster Stand nach Rücklage','Lowest amount after reserve',result.low)+
    (result.purchaseLimit === null ? '' : line('Höchstbetrag am gewählten Datum','Purchase limit on selected date',result.purchaseLimit))+
    (noIncome ? line('Ohne erwartete Einnahmen am Ende','Without expected income at end',noIncome.trial)+
      line('Ohne erwartete Einnahmen: tiefster Stand','Without expected income: lowest amount',noIncome.low)+
      (noIncome.purchaseLimit === null ? '<tr><th scope="row">'+t('Ohne Einnahmen','Without expected income')+'</th><td>'+
        t('Lücke schon ohne Kauf','Shortfall even without purchase')+'</td></tr>' :
        line('Kaufgrenze ohne erwartete Einnahmen','Limit without expected income',noIncome.purchaseLimit)) : '')+
    '</tbody></table><p><strong>'+
    (result.first ? t('Erstmals unter der Rücklage am ','First below reserve on ')+date(result.first) :
      t('In dieser Vorschau bleibt die Rücklage erhalten.','In this preview the reserve stays intact.'))+'</strong></p><p>'+
    t('Enthält persönliche Geldbeträge. Bewahre die Datei sicher auf. Keine Buchung wurde geändert.',
      'Contains personal financial amounts. Keep the file secure. No transactions were changed.')+'</p></body></html>';
}
