import {createIdentifyHandler} from './handler.ts';
Deno.serve(createIdentifyHandler({url:Deno.env.get('SUPABASE_URL')!,key:Deno.env.get('SUPABASE_ANON_KEY')!,providerKey:Deno.env.get('PLANTNET_ENABLED')==='true'?(Deno.env.get('PLANTNET_API_KEY')||''):''}));
