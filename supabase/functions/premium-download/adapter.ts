import { createClient } from 'npm:@supabase/supabase-js@2.57.0';
import { createDownloadHandler } from './access.mjs';

export function createDownloadEdge(env:(name:string)=>string|undefined){
  const url=env('SUPABASE_URL')!;
  const auth={persistSession:false,autoRefreshToken:false};
  const admin=createClient(url,env('SUPABASE_SERVICE_ROLE_KEY')!,{auth});
  return createDownloadHandler({
    released(format:unknown){
      const list=format==='html' ? 'TOOLYA_RELEASED_PLANS' : 'TOOLYA_RELEASED_DOWNLOADS';
      return (env(list) || '').split(',');
    },
    connect(token:string){
      const client=createClient(url,env('SUPABASE_ANON_KEY')!,{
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
  });
}
