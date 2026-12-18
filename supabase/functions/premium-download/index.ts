import { createClient } from 'npm:@supabase/supabase-js@2.57.0';
import { createDownloadHandler } from './access.mjs';

const url = Deno.env.get('SUPABASE_URL')!;
const auth = { persistSession:false, autoRefreshToken:false };
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {auth});
Deno.serve(createDownloadHandler({
  released(format:unknown){
    const list=format==='html' ? 'TOOLYA_RELEASED_PLANS' : 'TOOLYA_RELEASED_DOWNLOADS';
    return (Deno.env.get(list) || '').split(',');
  },
  connect(token:string){
    const client=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{
      auth,global:{headers:{Authorization:'Bearer '+token}},
    });
    return {
      async identity(){
        const {data,error}=await client.auth.getUser(token);
        return error ? null : data.user;
      },
      async status(){
        const {data,error}=await client.schema('toolya_premium_api').rpc('download_pass');
        if (error) throw error;
        return data;
      },
    };
  },
  async read(path:string){
    const {data,error}=await admin.storage.from('premium-private').download(path);
    if (error) throw error;
    return data;
  },
}));
