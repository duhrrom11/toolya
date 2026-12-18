import { createClient } from 'npm:@supabase/supabase-js@2.57.0';
import { createClaimHandler } from './handler.mjs';

export function createClaimEdge(env:(name:string)=>string|undefined){
  const url=env('SUPABASE_URL')!;
  const auth={persistSession:false,autoRefreshToken:false};
  const admin=createClient(url,env('SUPABASE_SERVICE_ROLE_KEY')!,{auth});
  const sender=()=>env('TOOLYA_PASS_FROM');
  const apiKey=()=>env('BREVO_API_KEY');

  return createClaimHandler({
    enabled:()=>env('TOOLYA_PASSES_ENABLED')==='true',
    receiptKey:()=>env('TOOLYA_RECEIPT_KEY'),
    mailReady:()=>Boolean(sender()&&apiKey()&&env('TOOLYA_PASS_MAIL')==='true'),
    salesEnabled:()=>env('TOOLYA_PASS_SALES')==='true',
    catalog:()=>env('TOOLYA_PASS_PRODUCTS'),
    connect(token:string){
      const caller=createClient(url,env('SUPABASE_ANON_KEY')!,{
        auth,global:{headers:{Authorization:'Bearer '+token}},
      });
      return {
        async identity(){
          const {data,error}=await caller.auth.getUser(token);
          return error?null:data.user;
        },
        async sessionValid(){
          const {data,error}=await caller.schema('toolya_premium_api').rpc('session_valid');
          if(error)throw error;
          return data;
        },
      };
    },
    pending:(args:Record<string,unknown>)=>admin.rpc('toolya_pending_pass',args),
    rpc:(args:Record<string,unknown>)=>admin.rpc('toolya_pass_code',args),
    async cancelDelivery(args:Record<string,unknown>){
      const {error}=await admin.rpc('toolya_pass_delivery_failed',args);
      if(error)throw Error('Delivery status unavailable');
    },
    async send(email:string,code:string){
      const from=sender(),key=apiKey();
      if(!from||!key||env('TOOLYA_PASS_MAIL')!=='true')throw Error('Delivery unavailable');
      const result=await fetch('https://api.brevo.com/v3/smtp/email',{
        method:'POST',signal:AbortSignal.timeout(8000),
        headers:{'api-key':key,'Content-Type':'application/json'},
        body:JSON.stringify({sender:{email:from,name:'Toolya'},to:[{email}],
          subject:'Toolya Premium · Einmalcode / One-time code',
          textContent:'Dein Code für Toolya Premium gilt 10 Minuten. Gib ihn nur auf toolya.app ein. Niemals weitergeben.\n\n'+code+
            '\n\nThis code expires in 10 minutes. Enter it only on toolya.app. Never share it. If you did not request it, ignore this email.'})
      });
      if(!result.ok)throw Error('Delivery unavailable');
    },
  });
}
