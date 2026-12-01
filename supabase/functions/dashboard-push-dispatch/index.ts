import {createClient} from 'npm:@supabase/supabase-js@2.57.0';
import webpush from 'npm:web-push@3.6.7';
import {createPushHandler} from '../_shared/calendar-push-handler.mjs';
import {createDispatchMonitor} from '../_shared/calendar-dispatch-monitor.mjs';
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
const env=(name:string)=>Deno.env.get(name);
const dispatch=createPushHandler({db,env,webpush});
const monitor=createDispatchMonitor({db,env});
Deno.serve(req=>monitor(req,dispatch));
