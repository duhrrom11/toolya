import {createWeatherHandler} from './handler.ts';
Deno.serve(createWeatherHandler({url:Deno.env.get('SUPABASE_URL')!,key:Deno.env.get('SUPABASE_ANON_KEY')!}));
