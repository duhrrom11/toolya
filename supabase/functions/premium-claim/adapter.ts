import { createClient } from 'npm:@supabase/supabase-js@2.57.0';
import { createClaimHandler } from './handler.mjs';
import { createPassMailer } from './mail.mjs';

export function createClaimEdge(env:(name:string)=>string|undefined,mailFetch:typeof fetch=fetch){
  const url=env('SUPABASE_URL')!;
  const auth={persistSession:false,autoRefreshToken:false};
  const admin=createClient(url,env('SUPABASE_SERVICE_ROLE_KEY')!,{auth});
  const mail=createPassMailer(env,mailFetch);

  return createClaimHandler({
    enabled:()=>env('TOOLYA_PASSES_ENABLED')==='true',
    receiptKey:()=>env('TOOLYA_RECEIPT_KEY'),
    mailReady:mail.ready,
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
    send:mail.send,
    confirmAccess:mail.confirmAccess,
  });
}
