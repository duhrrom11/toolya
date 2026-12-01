import {createClient} from 'npm:@supabase/supabase-js@2.57.0';
import {createCalendarHandler} from '../_shared/calendar-feed-handler.mjs';
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
Deno.serve(createCalendarHandler({db,env:(name:string)=>Deno.env.get(name)}));
