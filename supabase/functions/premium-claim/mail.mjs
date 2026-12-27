// Server-only Brevo transport. Accepting a request is not proof of inbox
// delivery. Never expose provider response bodies, credentials or codes.
export function createPassMailer(env,fetcher=fetch){
  const configuration=()=>{
    const from=env('TOOLYA_PASS_FROM'),key=env('BREVO_API_KEY');
    return typeof from==='string'&&from.trim()&&typeof key==='string'&&key.trim()&&
      env('TOOLYA_PASS_MAIL')==='true'?{from,key}:null;
  };
  return {
    ready:()=>Boolean(configuration()),
    async send(email,code){
      const config=configuration();
      if(!config)throw Error('Delivery unavailable');
      try{
        const result=await fetcher('https://api.brevo.com/v3/smtp/email',{
          method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
          headers:{'api-key':config.key,'Content-Type':'application/json',Accept:'application/json'},
          body:JSON.stringify({sender:{email:config.from,name:'Toolya'},to:[{email}],
            subject:'Toolya Premium · Einmalcode / One-time code',
            textContent:'Dein Code für Toolya Premium gilt 10 Minuten. Gib ihn nur auf toolya.app ein. Niemals weitergeben.\n\n'+code+
              '\n\nThis code expires in 10 minutes. Enter it only on toolya.app. Never share it. If you did not request it, ignore this email.'})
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
    }
  };
}
