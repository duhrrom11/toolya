import {createClient} from 'npm:@supabase/supabase-js@2.57.0';
import {createMonitorWatchdog} from '../_shared/calendar-dispatch-monitor.mjs';
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
Deno.serve(createMonitorWatchdog({db,env:(name:string)=>Deno.env.get(name)}));
