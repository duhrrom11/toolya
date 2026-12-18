import { parseCents, decimalCents } from './budget-domain.mjs';
import { laterPurchaseDate, paydayReportHtml, previewPurchase, purchaseWithoutExpectedIncome, shiftDay, spendableOpening } from './payday.mjs';

export function renderPayday(root, snapshot, en, valid) {
  const t = (de, english) => (en ? english : de);
  const fmt = new Intl.NumberFormat(en ? 'en-GB' : 'de-DE', { style: 'currency', currency: 'EUR' });
  const money = (c) => fmt.format(c / 100);
  const date = (d) =>
    new Intl.DateTimeFormat(en ? 'en-GB' : 'de-DE', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(d + 'T00:00:00Z'));
  const el = (tag, txt = '') => {
    const x = document.createElement(tag);
    x.textContent = txt;
    return x;
  };
  const { today, end, items, reserve } = snapshot;
  const kinds = {
    plan: t('Regelmäßig', 'Recurring'),
    booking: t('Buchung', 'Booking'),
    bill: t('Rechnung', 'Bill'),
    overdue: t('Überfällig', 'Overdue'),
    trial: t('Testkauf', 'Trial purchase'),
  };
  const form = el('section'),
    out = el('section'),
    review = el('details'),
    history = el('details');
  const summary = el('summary');
  review.append(summary);
  const message = el('div');
  message.setAttribute('role', 'status');
  const container = el('div');
  container.style.cssText =
    'max-width:680px;margin:auto;padding:16px;overflow-wrap:anywhere;line-height:1.55;color:#f5f8ff';
  root.style.cssText =
    'flex:1;min-height:0;overflow:auto;color-scheme:dark;background:#101b33;color:#f5f8ff;font:16px system-ui';
  const period = el('p');
  container.append(
    el('h2', t('Bis zum Zahltag', 'Until payday')),
    period,
    form,
    review,
    out,
    history,
  );
  root.append(container);
  form.style.cssText =
    'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:12px';
  function field(key, title, value, type = 'text') {
    const label = el('label', title),
      node = el('input');
    node.dataset.field = key;
    node.type = type;
    if (type === 'text') {
      node.inputMode = 'decimal';
      node.maxLength = 18;
      node.autocomplete = 'off';
    } else {
      node.min = today;
      node.max = end;
    }
    node.value = value;
    node.style.cssText =
      'display:block;width:100%;min-width:0;box-sizing:border-box;font:inherit;background:#182b48;color:white;border:1px solid #769cb9;border-radius:10px;padding:10px';
    label.append(node);
    form.append(label);
    return node;
  }
  const opening = field('opening', t('Kontostand jetzt (€)', 'Current balance (€)'), '');
  const unavailable = field('unavailable', t('Davon nicht verfügbar (€)', 'Unavailable portion (€)'), '0');
  const buffer = field('buffer', t('Geld zurücklegen (€)', 'Set aside (€)'), '0');
  const cost = field('cost', t('Testkauf (€)', 'Trial purchase (€)'), '0');
  const when = field('when', t('Kaufdatum', 'Purchase date'), today, 'date');
  const payday = field(
    'payday',
    t('Nächster Zahltag', 'Next payday'),
    shiftDay(snapshot.defaultEnd ?? end, 1),
    'date',
  );
  payday.min = shiftDay(today, 1);
  payday.max = shiftDay(end, 1);
  if (snapshot.suggestedPaydays?.length) {
    const label = el('label', t('Oder aus geplanten Eingängen wählen', 'Or choose a date from expected income'));
    const select = el('select');
    select.dataset.field = 'suggested-payday';
    select.style.cssText = payday.style.cssText;
    const placeholder = el('option', t('Datum auswählen', 'Select a date'));
    placeholder.value = '';
    select.append(placeholder);
    for (const day of snapshot.suggestedPaydays) {
      const option = el('option', date(day));
      option.value = day;
      select.append(option);
    }
    select.addEventListener('change', () => {
      if (!select.value) return;
      payday.value = select.value;
      select.value = '';
      update();
    });
    label.append(select);
    form.append(label);
  }
  const jump = el('button', t('Zum Ergebnis ↓', 'View result ↓'));
  jump.type = 'button';
  jump.style.cssText =
    'cursor:pointer;min-height:46px;background:#95eafa;color:#10243b;border:0;border-radius:12px;font:inherit;font-weight:bold';
  out.tabIndex = -1;
  jump.onclick = () => {
    out.focus();
    out.scrollIntoView({ block: 'start' });
  };
  form.append(jump);
  if (Number.isSafeInteger(snapshot.recorded)) {
    const hint = el('div');
    const use = el('button', t('Kontensumme übernehmen · ', 'Use account total · ') + money(snapshot.recorded));
    use.type = 'button';
    use.style.cssText = jump.style.cssText;
    use.onclick = () => {
      if (!valid()) { root.replaceChildren(); return; }
      opening.value = decimalCents(snapshot.recorded).replace('.', en ? '.' : ',');
      update();
      opening.focus();
    };
    hint.append(use, el('p',t(
      'Alle Konten einschließlich Standardkonto, mit Buchungen bis heute. Prüfe den Betrag. Trage nicht verfügbares Geld in das eigene Feld ein. Zähle Rücklagen nur einmal.',
      'All accounts including the default account, with entries through today. Check the amount. Enter unavailable funds in the separate field. Count reserves only once.'
    )));
    form.append(hint);
  }
  if (reserve) {
    const btn = el(
      'button',
      t('Monatsrücklage übernehmen · ', 'Use monthly reserve · ') + money(reserve),
    );
    btn.type = 'button';
    btn.style.cssText =
      'min-height:44px;background:#95eafa;color:#10243b;border-radius:10px;font:inherit';
    btn.onclick = () => {
      buffer.value = decimalCents(reserve).replace('.', en ? '.' : ',');
      update();
    };
    form.append(btn);
  }
  for (const box of [review, history, out])
    box.style.cssText = 'margin-top:16px;padding:14px;background:#192a46;border-radius:14px';
  for (const head of [summary]) head.style.cssText = 'cursor:pointer;color:#a6eaff;font-weight:700';
  const caution = el(
    'p',
    t(
      'Offene Ausgaben sind ausgewählt. Prüfe gleiche Beträge und überfällige Rechnungen. Erwartete Einnahmen nur bei Bedarf auswählen.',
      'Open expenses are selected. Check equal amounts and overdue bills. Include expected income only if appropriate.',
    ),
  );
  const incomeSummary = el('p');
  review.append(caution, incomeSummary);
  const checks = items.map((x) => {
    const label = el('label'),
      check = el('input');
    check.type = 'checkbox';
    check.checked = x.cents < 0;
    check.style.cssText = 'width:20px;height:20px;vertical-align:middle;margin:0 10px 0 0';
    label.style.cssText = 'display:block;padding:12px 0;border-top:1px solid #466185';
    label.append(
      check,
      document.createTextNode(
        [x.title || kinds[x.kind], money(x.cents), date(x.date), kinds[x.kind]].join(' · '),
      ),
    );
    if (x.review)
      label.append(
        el('strong', t(' · Gleicher Betrag am selben Tag', ' · Same amount on the same day')),
      );
    review.append(label);
    return check;
  });
  let lastEnd;
  const help = el(
    'p',
    t(
      'Am selben Tag zählen Ausgaben vor Einnahmen. Bereits gebuchtes Geld bis heute gehört in den Kontostand.',
      'Same-day expenses come before income. Include all posted transactions through today in your opening balance.',
    ),
  );
  const laterActions = el('div');
  out.append(message, laterActions, help);
  function amount(field) {
    const value = field.value.trim();
    if (!/^[+-]?\d{1,9}(?:[.,]\d{1,2})?$/.test(value)) throw Error('amount');
    return parseCents(value.replace(',', '.'), 'en');
  }
  function report() {
    if (!valid()) { root.replaceChildren(); return; }
    try {
      if (!payday.value || !payday.validity.valid || !opening.value.trim()) throw Error('invalid-report');
      const through = shiftDay(payday.value, -1);
      const scenario = { ...snapshot, end: through, items: items.filter((x,i) => x.date <= through && checks[i].checked) };
      const html = paydayReportHtml(scenario, amount(opening), amount(unavailable), amount(buffer), amount(cost), when.value, en);
      const url = URL.createObjectURL(new Blob([html], {type:'text/html;charset=utf-8'}));
      const link = el('a');
      link.href = url;
      link.download = en ? 'Toolya-Purchase-Preview.html' : 'Toolya-Kaufvorschau.html';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch { update(); }
  }
  function update() {
    if (!valid()) {
      root.replaceChildren();
      return;
    }
    const ok = payday.value && payday.validity.valid;
    const through = ok ? shiftDay(payday.value, -1) : '';
    period.textContent = ok
      ? t('Bis einschließlich ', 'Through ') +
        date(through) +
        t(' · Deine Buchungen bleiben unverändert.', ' · Your transactions stay unchanged.')
      : t(
          'Wähle einen Zahltag innerhalb der nächsten 35 Tage.',
          'Choose a payday within the next 35 days.',
        );
    when.max = through;
    const visible = items.filter((x, i) => {
      checks[i].parentNode.hidden = x.date > through;
      checks[i].parentNode.style.display = x.date > through ? 'none' : 'block';
      return x.date <= through;
    });
    if (lastEnd !== through && visible.some((x) => x.review || x.kind === 'overdue'))
      review.open = true;
    lastEnd = through;
    const picked = items.filter((x, i) => x.date <= through && checks[i].checked);
    summary.textContent =
      t('Zahlungen prüfen', 'Review payments') +
      ' · ' +
      picked.length +
      '/' +
      visible.length +
      (items.some((x, i) => x.date <= through && x.cents > 0 && !checks[i].checked)
        ? t(' · Einnahmen ausgenommen', ' · Income excluded')
        : '');
    const expectedIncome = visible.filter(x => x.cents > 0);
    const selectedIncome = picked.filter(x => x.cents > 0);
    incomeSummary.textContent = t('Erwartete Einnahmen ausgewählt: ', 'Expected income selected: ') + selectedIncome.length + '/' + expectedIncome.length + ' · ' + money(selectedIncome.reduce((sum,x)=>sum+x.cents,0)) + t(' (noch nicht verfügbar)', ' (not yet available)');
    history.replaceChildren();
    history.hidden = true;
    message.replaceChildren();
    laterActions.replaceChildren();
    if (!ok) {
      message.textContent = period.textContent;
      return;
    }
    if (!opening.value.trim()) {
      message.textContent = t(
        'Gib deinen aktuellen Kontostand ein.',
        'Enter your current balance.',
      );
      return;
    }
    try {
      const scenario = { ...snapshot, end: through, items: picked };
      const total = amount(opening), excluded = amount(unavailable), reserveAmount = amount(buffer), purchase = amount(cost);
      const start = spendableOpening(total, excluded);
      const result = previewPurchase(scenario, start, reserveAmount, purchase, when.value);
      const main = el('strong', money(result.trial));
      main.style.cssText =
        'display:block;font-size:1.8em;color:' + (result.low < 0 ? '#ffd3af' : '#95eafa');
      message.append(
        el('span', t('Nach dem Testkauf am Ende übrig', 'Remaining at the end after purchase')),
        main,
        el('p', t('Ohne Kauf · ', 'Without purchase · ') + money(result.base)),
        el('p', t('Verfügbar vor der Rücklage · ', 'Available before reserve · ') + money(start)),
        el(
          'p',
          t('Tiefster Stand nach Abzug der Rücklage · ', 'Lowest amount after reserve · ') +
            money(result.low),
        ),
        el(
          'strong',
          result.first
            ? t('Erstmals unter der Rücklage am ', 'First below reserve on ') + date(result.first)
            : t('Deine Rücklage bleibt erhalten.', 'Your reserve stays intact.'),
        ),
      );
      const noIncome=purchaseWithoutExpectedIncome(scenario,start,reserveAmount,purchase,when.value);
      if(noIncome)message.append(el('p',t('Wenn erwartete Einnahmen nicht kommen: ','If expected income does not arrive: ')+
        t('am Ende ','at end ')+money(noIncome.trial)+' · '+t('tiefster Stand ','lowest amount ')+money(noIncome.low)+
        (noIncome.first ? t(' · Erstmals unter der Rücklage am ', ' · First below reserve on ')+date(noIncome.first) : '')+
        (noIncome.purchaseLimit === null
          ? t(' · Schon ohne Kauf fehlt Geld.', ' · There is a shortfall even without the purchase.')
          : t(' · Kaufgrenze ohne erwartete Einnahmen: ', ' · Limit without expected income: ')+money(noIncome.purchaseLimit))));
      if (result.baseLow < 0)
        message.append(
          el(
            'p',
            t(
              'Schon ohne Kauf fehlen zeitweise ',
              'Even without the purchase, the shortfall reaches ',
            ) +
              money(-result.baseLow) +
              '.',
          ),
        );
      else {
        message.append(
          el(
            'p',
            t('Höchstbetrag am gewählten Kaufdatum · ', 'Purchase limit on the selected date · ') +
              money(result.purchaseLimit),
          ),
        );
        if (result.low < 0)
          message.append(
            el(
              'p',
              t(
                'Bei diesen Zahlungen müsste der Kauf um ',
                'With these payments, reduce the purchase by ',
              ) +
                money(-result.low) +
                t(' günstiger sein, damit die Rücklage reicht.', ' to keep the reserve.'),
            ),
          );
        const later = laterPurchaseDate(scenario, start, reserveAmount, purchase, when.value, result);
        if (later) {
          const preview = el('button', t('Kauf am ', 'Try buying on ') + date(later) + t(' prüfen', ''));
          preview.type = 'button';
          preview.dataset.field = 'later-purchase';
          preview.style.cssText = 'min-height:44px;max-width:100%;padding:.55rem .85rem;color:#071627;background:#95eafa;border-radius:.65rem;white-space:normal';
          preview.onclick = () => {
            if (!valid()) { root.replaceChildren(); return; }
            when.value = later;
            update();
            when.focus();
          };
          message.append(el('p', t('Mit den aktuell ausgewählten Zahlungen könnte es später reichen. Das Datum gilt nur für diese Vorschau.', 'With the payments selected here, a later date may fit. This changes only the preview.')));
          laterActions.append(preview);
        }
      }
      history.hidden = false;
      history.append(
        el('summary', t('Wie entsteht der Betrag?', 'How is this calculated?')),
        el('p', t('Kontostand − nicht verfügbar − Rücklage', 'Current balance − unavailable − reserve')),
        el(
          'p',
          money(total) + ' − ' + money(excluded) + ' − ' + money(reserveAmount) + ' = ' + money(start - reserveAmount),
        ),
      );
      for (const x of result.steps)
        history.append(
          el(
            'p',
            [date(x.date), x.title, kinds[x.kind], money(x.cents), '→ ' + money(x.after)]
              .filter(Boolean)
              .join(' · '),
          ),
        );
      const download = el('button', t('Kaufvorschau herunterladen', 'Download purchase preview'));
      download.type = 'button';
      download.dataset.field = 'download-report';
      download.style.cssText = jump.style.cssText + ';max-width:100%;white-space:normal';
      download.onclick = report;
      laterActions.append(el('p',t('Druckbare Datei mit Geldbeträgen, ohne Konto- und Buchungsnamen. Bitte sicher aufbewahren.',
        'Printable file with financial amounts, without account or transaction names. Please keep it secure.')),download);
    } catch {
      message.textContent = t(
        'Prüfe Datum und Beträge. Nur der Kontostand darf negativ sein.',
        'Check the date and amounts. Only the opening balance may be negative.',
      );
    }
  }
  root.addEventListener('input', update);
  update();
}
