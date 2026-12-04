const paymentTypes = {
  Donation: ['Trinkgeld', 'Tip'],
  Subscription: ['Mitgliedschaft', 'Membership'],
  'Shop Order': ['Shop-Bestellung', 'Shop order'],
  Commission: ['Auftrag', 'Commission'],
  Other: ['Sonstige Zahlung', 'Other payment'],
};
const timezone = 'Europe/Paris';
const monthPattern = /^(?:19|20)[0-9]{2}-(?:0[1-9]|1[0-2])$/;
const formatMonthKey = new Intl.DateTimeFormat('sv-SE', { timeZone: timezone, year: 'numeric', month: '2-digit' });

export function currentKofiMonth() {
  return formatMonthKey.format(new Date());
}

export function validKofiMonth(month) {
  return typeof month === 'string' && monthPattern.test(month);
}

export function validateKofiReport(report, month) {
  const validDate = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
  const validAmount = row => row && typeof row.currency === 'string' && /^[A-Z]{3}$/.test(row.currency) &&
    typeof row.amount === 'string' && /^[0-9]{1,24}(?:\.[0-9]{1,8})?$/.test(row.amount);
  if (!report || report.month !== month || typeof report.configured !== 'boolean' ||
    ![report.firstReceivedAt, report.lastReceivedAt].every(value => value === null || validDate(value)) ||
    !Number.isSafeInteger(report.count) || report.count < 0 ||
    !Array.isArray(report.totals) || !report.totals.every(validAmount) ||
    !Array.isArray(report.payments) || report.payments.length !== Math.min(report.count, 30) ||
    !report.payments.every(row => validAmount(row) && validDate(row.paid_at) && Object.hasOwn(paymentTypes, row.payment_type))) {
    throw new Error('Invalid Ko-fi report');
  }
  return report;
}

export function renderKofi({ active, state, en, card, el, note, button, link, reload, open, onMonth, webhookUrl }) {
  if (active !== 'finance' && active !== 'connections') return;
  const t = (de, english) => en ? english : de;
  const locale = en ? 'en-GB' : 'de-DE';
  const date = new Intl.DateTimeFormat(locale, { timeZone: timezone, dateStyle: 'medium', timeStyle: 'short' });
  const money = row => new Intl.NumberFormat(locale, {
    style: 'currency', currency: row.currency, currencyDisplay: 'code', maximumFractionDigits: 8,
  }).format(row.amount);
  const c = card(active === 'finance' ? t('Ko-fi-Eingänge', 'Ko-fi payments') : 'Ko-fi');
  const controls = el('div', 'operator-links');
  const { report, busy, error, month } = state;
  if (active === 'finance') {
    const label = el('label', '', t('Monat', 'Month'));
    label.htmlFor = 'operator-kofi-month';
    const input = el('input', 'operator-input');
    input.type = 'month';
    input.id = label.htmlFor;
    input.min = '1900-01';
    input.max = '2099-12';
    input.value = month;
    input.addEventListener('change', () => { if (validKofiMonth(input.value)) onMonth(input.value); });
    controls.append(label, input);
  }
  const refresh = button(t('Ko-fi-Daten aktualisieren', 'Refresh Ko-fi data'), () => { if (!busy) reload(); });
  refresh.id = 'operator-kofi-refresh';
  refresh.setAttribute('aria-disabled', String(busy));
  controls.append(refresh);
  if (active === 'connections') controls.append(link(t('Webhook bei Ko-fi verwalten', 'Manage webhook on Ko-fi'), 'https://ko-fi.com/manage/webhooks'));
  controls.append(button(
    active === 'finance' ? t('Ko-fi-Verbindung öffnen', 'Open Ko-fi connection') : t('Ko-fi-Eingänge öffnen', 'Open Ko-fi payments'),
    () => open(active === 'finance' ? 'connections' : 'finance'),
  ));
  c.append(controls);

  if (active === 'connections' && webhookUrl) {
    const label = el('label', '', t('Webhook-URL', 'Webhook URL'));
    label.htmlFor = 'operator-kofi-url';
    const input = el('input', 'operator-input');
    input.id = label.htmlFor;
    input.readOnly = true;
    input.value = webhookUrl;
    input.addEventListener('focus', () => input.select());
    c.append(label, input);
  }

  if (busy) {
    note(c, t('Ko-fi-Daten werden geladen …', 'Loading Ko-fi data …'));
    return;
  }
  if (error || !report) {
    note(c, t('Ko-fi-Daten konnten nicht geladen werden.', 'Ko-fi data could not be loaded.'));
    return;
  }

  if (active === 'connections') {
    if (!report.configured) note(c, t('Das Verifizierungstoken fehlt im Backend.', 'The verification token is missing from the backend.'));
    if (report.lastReceivedAt) note(c, t('Zuletzt erfolgreich empfangen am ', 'Last successfully received on ') + date.format(new Date(report.lastReceivedAt)));
    else note(c, t('Noch kein Webhook empfangen.', 'No webhook received yet.'));
    return;
  }

  if (report.firstReceivedAt) note(c, t('Erster Webhook empfangen am ', 'First webhook received on ') + date.format(new Date(report.firstReceivedAt)));
  if (!report.count) {
    note(c, t('Für diesen Monat wurden keine Zahlungen erfasst.', 'No payments were recorded for this month.'));
    return;
  }
  c.append(el('h5', '', t('Monatssummen brutto', 'Gross totals for the month')));
  const totals = el('ul');
  for (const row of report.totals) totals.append(el('li', '', money(row)));
  c.append(totals, el('h5', '', t('Zahlungen', 'Payments')));
  const payments = el('ul');
  for (const row of report.payments) {
    payments.append(el('li', '', [
      date.format(new Date(row.paid_at)), paymentTypes[row.payment_type][en ? 1 : 0], money(row),
    ].join(' · ')));
  }
  c.append(payments);
  if (report.count > report.payments.length) note(c, t(
    'Die letzten 30 von ' + report.count + ' Zahlungen werden angezeigt.',
    'Showing the latest 30 of ' + report.count + ' payments.',
  ));
}
