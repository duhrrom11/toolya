// RFC 5545 serializer shared by download and subscription endpoint.
const encoder=new TextEncoder();
export const validDay=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
export function escapeText(value){
 return String(value??'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').replace(/;/g,'\\;').replace(/,/g,'\\,');
}
export function foldLine(line){
 let parts=[],part='',size=0;
 for(const char of line){const bytes=encoder.encode(char).length;if(size+bytes>75){parts.push(part);part=' ';size=1;}part+=char;size+=bytes;}
 parts.push(part);return parts.join('\r\n');
}
function utc(value){const date=new Date(value);if(!Number.isFinite(date.getTime()))throw Error('Invalid timestamp');return date.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');}
export function serializeCalendar(events,{stamp=new Date(),name='Toolya'}={}){
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Toolya//Calendar//DE','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:'+escapeText(name)];
 const seen=new Set();
 for(const event of events){
  if(typeof event.id!=='string'||!event.id||event.id.length>255||/[\r\n\x00-\x1f]/.test(event.id)||seen.has(event.id)||!validDay(event.date)||typeof event.title!=='string'||!event.title.trim())continue;
  const timed=typeof event.due==='string'&&Number.isFinite(Date.parse(event.due))&&/(Z|[+-]\d{2}:\d{2})$/i.test(event.due);
  seen.add(event.id);
  lines.push('BEGIN:VEVENT','UID:'+escapeText(event.id)+'@toolya.app','DTSTAMP:'+utc(stamp),timed?'DTSTART:'+utc(event.due):'DTSTART;VALUE=DATE:'+event.date.replace(/-/g,''),'SUMMARY:'+escapeText(event.title),'DESCRIPTION:'+escapeText(event.source||'Toolya'),'CLASS:PRIVATE');
  if(!timed&&event.repeatYearly===true)lines.push(event.date.endsWith('-02-29')?'RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1':'RRULE:FREQ=YEARLY');
  else if(!timed&&Number.isSafeInteger(event.repeatDays)&&event.repeatDays>=1&&event.repeatDays<=3650&&!event.done)lines.push('RRULE:FREQ=DAILY;INTERVAL='+event.repeatDays);
  lines.push('END:VEVENT');
 }
 lines.push('END:VCALENDAR');return lines.map(foldLine).join('\r\n')+'\r\n';
}
