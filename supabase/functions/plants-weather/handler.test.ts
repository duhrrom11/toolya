import {createWeatherHandler} from './handler.ts';
const now=Date.parse('2026-01-01T00:00:00Z');
function equal(a:unknown,b:unknown){if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify({actual:a,expected:b}));}
Deno.test('edge authorization, validation, rounding, rate limit, cache and upstream failure',async()=>{
 let time=now, met=0, auth=0, broken=false;
 const mock:typeof fetch=async(input,init)=>{
  const u=new URL(String(input));
  if(u.hostname==='auth.invalid'){auth++;const h=new Headers(init?.headers);equal(h.get('apikey'),'fake-key');return Response.json({id:h.get('authorization')?.slice(7),is_anonymous:h.get('authorization')==='Bearer anonymous'});}
  equal(u.hostname,'api.met.no');met++;equal(u.searchParams.get('lat'),'49.12');equal(u.searchParams.get('lon'),'6.54');if(broken)return new Response(null,{status:503});
  return Response.json({properties:{timeseries:Array.from({length:25},(_,i)=>({time:new Date(now+i*3600000).toISOString(),data:{instant:{details:{air_temperature:i===0?-2:i===24?32:10}},next_1_hours:{details:{precipitation_amount:0.5}}}}))}});
 };
 const handler=createWeatherHandler({url:'https://auth.invalid',key:'fake-key',request:mock,clock:()=>time});
 const call=(token:string,body:unknown={lat:49.12345,lon:6.54321},origin='https://toolya.app')=>handler(new Request('https://edge.invalid',{method:'POST',headers:{origin,authorization:token?'Bearer '+token:'','content-type':'application/json'},body:JSON.stringify(body)}));
 equal((await call('','')).status,401);equal((await call('anonymous')).status,401);equal((await call('a',{},'https://bad.invalid')).status,403);equal(met,0);
 equal((await call('bad',{lat:91,lon:0})).status,400);
 const res=await call('a');equal(res.status,200);const f=await res.json();equal([f.temperature,f.maximum,f.rain],[-2,32,12]);equal(met,1);equal((await call('a')).status,429);
 equal((await call('b')).status,200);equal(met,1);time+=3600001;broken=true;equal((await call('c')).status,503);equal(met,2);if(auth<5)throw Error('auth not checked');
});
