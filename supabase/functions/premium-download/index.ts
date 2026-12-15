import { createClient } from 'npm:@supabase/supabase-js@2.57.0';
import { authorizedArchive } from './access.mjs';

const origin = 'https://toolya.app';
const headers = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
};
const url = Deno.env.get('SUPABASE_URL')!;
const auth = { persistSession:false, autoRefreshToken:false };
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {auth});
Deno.serve(async request => {
  const fail = (status: number) => new Response(null,{status,headers});
  if (request.headers.get('origin') !== origin) return fail(403);
  if (request.method === 'OPTIONS') return fail(204);
  if (request.method !== 'POST') return fail(405);
  const authorization = request.headers.get('authorization') || '';
  if (!/^Bearer \S+$/i.test(authorization)) return fail(401);
  if (!/^\d{1,3}$/.test(request.headers.get('content-length') ?? '')) return fail(413);
  const client = createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{
    auth,global:{headers:{Authorization:authorization}},
  });
  try {
    const body = await request.json().catch(()=>null);
    const tool = body?.tool;
    const format = body?.format ?? 'zip';
    const list = format === 'html' ? 'TOOLYA_RELEASED_PLANS' : 'TOOLYA_RELEASED_DOWNLOADS';
    const result = await authorizedArchive({
      tool, format, enabled:(Deno.env.get(list) || '').split(','),
      async identity(){return (await client.auth.getUser(authorization.slice(7))).data.user;},
      async status(){
        const {data,error} = await client.rpc('toolya_my_pass');
        if (error) throw error;
        return data;
      },
      async read(path:string){
        return (await admin.storage.from('premium-private').download(path)).data;
      },
    });
    if (!result.file) return fail(result.status);
    return new Response(result.file,{headers:{...headers,'Content-Type':'application/octet-stream',
      'Content-Disposition':'attachment; filename="Toolya-'+tool+'.'+format+'"'}});
  } catch {return fail(503);}
});
