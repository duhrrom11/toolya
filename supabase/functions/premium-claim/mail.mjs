// Server-only Brevo transport. Accepting a request is not proof of inbox
// delivery. Never expose provider response bodies, credentials or codes.
export function createPassMailer(env,fetcher=fetch){
  const configuration=()=>{
    const from=env('TOOLYA_PASS_FROM'),key=env('BREVO_API_KEY');
    return typeof from==='string'&&from.trim()&&typeof key==='string'&&key.trim()&&
      env('TOOLYA_PASS_MAIL')==='true'?{from,key}:null;
  };
  const deliver=async(email,subject,textContent)=>{
    const config=configuration();
    if(!config)throw Error('Delivery unavailable');
    try{
      const result=await fetcher('https://api.brevo.com/v3/smtp/email',{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
        headers:{'api-key':config.key,'Content-Type':'application/json',Accept:'application/json'},
        body:JSON.stringify({sender:{email:config.from,name:'Toolya'},to:[{email}],subject,textContent})
      });
      // Brevo's single-recipient contract is HTTP 201 + messageId.
      // Do not retry an uncertain send; the caller cancels its challenge.
      if(result.status!==201){
        void result.body?.cancel().catch(()=>{});
        throw Error('Delivery unavailable');
      }
      const data=await result.json();
      if(!data||typeof data.messageId!=='string'||!data.messageId.trim()||
         data.messageId.length>512||/[\r\n]/.test(data.messageId))throw Error('Delivery unavailable');
    }catch{throw Error('Delivery unavailable');}
  };
  return {
    ready:()=>Boolean(configuration()),
    send:(email,code)=>deliver(email,'Toolya Premium · Einmalcode / One-time code',
      'Dein Code für Toolya Premium gilt 10 Minuten. Gib ihn nur auf toolya.app ein. Niemals weitergeben.\n\n'+code+
      '\n\nThis code expires in 10 minutes. Enter it only on toolya.app. Never share it. If you did not request it, ignore this email.'),
    // Records the choice made before access starts. It adds no terms of its own.
    confirmAccess:email=>{
      const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin'}).format(new Date());
      return deliver(email,'Toolya Premium · Freischaltung bestätigt / Access confirmed',
        'Dein Toolya-Premium-Zugang ist seit '+day+' mit deinem Konto verbunden.\n\n'+
        'Du hast vor der Freischaltung ausdrücklich zugestimmt, dass Toolya sofort beginnt. Du hast außerdem bestätigt: Mit dem Beginn erlischt dein Widerrufsrecht, soweit das Gesetz dies vorsieht.\n\n'+
        'Bitte bewahre diese E-Mail auf. Fragen beantwortet info@toolya.app.\n\n'+
        'Your Toolya Premium access has been linked to your account since '+day+'.\n\n'+
        'Before access started, you expressly agreed that Toolya begins right away. You also confirmed: once access starts, you lose your right of withdrawal where the law provides for this.\n\n'+
        'Please keep this email. Questions? Write to info@toolya.app.');
    }
  };
}
