const encoder = new TextEncoder();

function escapeText(value) {
  return String(value).replaceAll('\\', '\\\\').replace(/\r\n|\r|\n/g, '\\n')
    .replaceAll(',', '\\,').replaceAll(';', '\\;');
}

function foldLine(line) {
  let folded = '';
  let bytes = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (bytes + size > 75) {
      folded += '\r\n ';
      bytes = 1;
    }
    folded += character;
    bytes += size;
  }
  return folded;
}

export function buildAllDayCalendar({ title, date, description, uid, now = new Date() }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const day = new Date(date + 'T00:00:00Z');
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) return null;

  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Toolya//Calendar export//EN',
    'BEGIN:VEVENT',
    'UID:' + escapeText(uid),
    'DTSTAMP:' + stamp,
    'DTSTART;VALUE=DATE:' + date.replaceAll('-', ''),
    'SUMMARY:' + escapeText(title),
    'DESCRIPTION:' + escapeText(description),
    'END:VEVENT',
    'END:VCALENDAR',
    ''
  ].map(foldLine).join('\r\n');
}

function downloadCalendarFile(content, filename) {
  const file = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadAllDayCalendar(event) {
  const content = buildAllDayCalendar(event);
  if (content === null) return;
  downloadCalendarFile(content, `${event.title.replace(/\s+/g, '_')}.ics`);
}

// Local civil date, not UTC date: retain the existing last-Sunday monthly rule.
// UTC arithmetic is used only to avoid DST changing a calendar-day calculation.
export function buildMonthlyMeterCalendar({ english = false, now = new Date(), uid } = {}) {
  if (!(now instanceof Date) || !Number.isFinite(now.getTime()) ||
      typeof english !== 'boolean' || typeof uid !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uid)) return null;
  const year = now.getFullYear(), month = now.getMonth();
  if (year < 1900 || year > 2200) return null;
  const lastSunday = (y, m) => {
    const last = new Date(Date.UTC(y, m + 1, 0));
    last.setUTCDate(last.getUTCDate() - last.getUTCDay());
    return last;
  };
  let first = lastSunday(year, month);
  if (first.getUTCDate() < now.getDate()) first = lastSunday(year, month + 1);
  const base = buildAllDayCalendar({
    title: english ? '⚡ Read meters' : '⚡ Zählerstände ablesen',
    date: first.toISOString().slice(0, 10),
    description: english ? 'Monthly reminder to record electricity, water and gas.' : 'Monatlicher Stichtag zur Erfassung von Strom, Wasser und Gas.',
    uid: 'meter-reading-' + uid + '@toolya.app',
    now
  });
  if (base === null) return null;
  return base.replace('END:VEVENT\r\nEND:VCALENDAR\r\n', 'RRULE:FREQ=MONTHLY;BYDAY=-1SU\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n');
}

export function downloadMonthlyMeterCalendar(english) {
  const content = buildMonthlyMeterCalendar({ english, uid: crypto.randomUUID() });
  if (content === null) throw Error('Invalid meter calendar');
  downloadCalendarFile(content, english ? 'meter-reading-reminder.ics' : 'zaehler-ablesen-erinnerung.ics');
}
