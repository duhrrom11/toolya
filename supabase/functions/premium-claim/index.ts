import { createClient } from 'npm:@supabase/supabase-js@2.57.0';
import { createClaimHandler } from './handler.mjs';

const url=Deno.env.get('SUPABASE_URL')!;
const auth={persistSession:false,autoRefreshToken:false};
const admin=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth});
const sender=()=>Deno.env.get('TOOLYA_PASS_FROM');
const apiKey=()=>Deno.env.get('BREVO_API_KEY');

Deno.serve(createClaimHandler({
  enabled:()=>Deno.env.get('TOOLYA_PASSES_ENABLED')==='true',
  receiptKey:()=>Deno.env.get('TOOLYA_RECEIPT_KEY'),
  mailReady:()=>Boolean(sender()&&apiKey()&&Deno.env.get('TOOLYA_PASS_MAIL')==='true'),
  salesEnabled:()=>Deno.env.get('TOOLYA_PASS_SALES')==='true',
  catalog:()=>Deno.env.get('TOOLYA_PASS_PRODUCTS'),
  connect(token:string){
    const caller=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{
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
    if(!from||!key||Deno.env.get('TOOLYA_PASS_MAIL')!=='true')throw Error('Delivery unavailable');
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
}));
