// Fixed provider endpoint; no customer data or provider response logging.
const messages={
 three_failed_runs:'Drei aufeinanderfolgende Dispatcher-Fehler.',
 overdue_pending:'Versandwarteschlange seit mehr als 15 Minuten überfällig.',
 stalled_scan:'Terminerkennung kommt nicht voran.',
 slow_dispatch:'Dispatcher-Laufzeit mindestens 60 Sekunden.',
 missing_dispatch:'Seit fünf Minuten kein Dispatcher-Lauf registriert.'
};
const email=v=>typeof v==='string'&&v.length<=254&&/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(v);
export function createBrevoAlertSender(env,send=fetch){
 const key=env('BREVO_API_KEY')?.trim(),from=(env('DASHBOARD_MONITOR_EMAIL_FROM')||env('ESTATE_MAIL_FROM'))?.trim(),to=env('DASHBOARD_MONITOR_EMAIL_TO')?.trim();
 if(!key||!email(from)||!email(to))return null;
 return async job=>{
  if(!Object.hasOwn(messages,job.kind)||typeof job.event_id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(job.event_id))return false;
  const response=await send('https://api.brevo.com/v3/smtp/email',{method:'POST',redirect:'error',signal:AbortSignal.timeout(3000),headers:{'api-key':key,'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({sender:{email:from,name:'Toolya Monitoring'},to:[{email:to}],subject:'Toolya Dashboard: '+job.kind,textContent:messages[job.kind]+'\nEreignis: '+job.event_id,headers:{idempotencyKey:job.event_id}})});
  if(response.status!==201)return false;
  const receipt=await response.json();
  return typeof receipt.messageId==='string'&&receipt.messageId.length>0;
 };
}
