import {summarizeForecast,roundedLocation} from './forecast.mjs';
export function createWeatherHandler({url,key,request=fetch,clock=Date.now}:{url:string,key:string,request?:typeof fetch,clock?:()=>number}){
const cache=new Map<string,{payload:unknown,expires:number,modified:string|null}>();
const pending=new Map<string,Promise<unknown>>();
const users=new Map<string,number>();
let lastRequest=0;
return async (req:Request)=>{
 const origin=req.headers.get('origin')||'';
 const allowed=origin==='https://toolya.app'||origin==='https://www.toolya.app';
 const headers={'Access-Control-Allow-Origin':allowed?origin:'','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Vary':'Origin','Cache-Control':'no-store','Content-Type':'application/json'};
 const reply=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers});
 if(origin&&!allowed)return reply(403,{error:'origin'});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply(405,{error:'method'});
 try{
  const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if(!token)return reply(401,{error:'auth'});
  const auth=await request(new URL('/auth/v1/user',url),{headers:{apikey:key,Authorization:'Bearer '+token},signal:AbortSignal.timeout(5000),redirect:'error'});
  if(!auth.ok)return reply(auth.status===401||auth.status===403?401:503,{error:'auth'});
  const user=await auth.json();
  if(typeof user?.id!=='string'||!user.id||user.is_anonymous)return reply(401,{error:'auth'});
  const now=clock();
  for(const [id,time] of users)if(now-time>60000)users.delete(id);
  if(users.size>=5000||now-(users.get(user.id)||0)<10000)return reply(429,{error:'rate'});
  users.set(user.id,now);
  let loc;
  try{const body=await req.text();if(body.length>256)throw Error();const {lat,lon}=JSON.parse(body);loc=roundedLocation(lat,lon);}catch{return reply(400,{error:'coordinates'});}
  const id=loc.lat.toFixed(2)+','+loc.lon.toFixed(2);
  const old=cache.get(id);
  let payload=old?.payload;
  if(!old||old.expires<=now){
   let job=pending.get(id);
   if(!job){
    if(now-lastRequest<250||pending.size>=10)return reply(429,{error:'rate'});
    lastRequest=now;
    job=(async()=>{
     const endpoint=new URL('https://api.met.no/weatherapi/locationforecast/2.0/compact');
     endpoint.searchParams.set('lat',loc.lat.toFixed(2));endpoint.searchParams.set('lon',loc.lon.toFixed(2));
     const h:Record<string,string>={'User-Agent':'Toolya/2.0 https://toolya.app','Accept':'application/json'};
     if(old?.modified)h['If-Modified-Since']=old.modified;
     const res=await request(endpoint,{headers:h,signal:AbortSignal.timeout(10000),redirect:'error'});
     if(!res.ok&&res.status!==304)throw Error('upstream');
     const value=res.status===304?old?.payload:await res.json();
     summarizeForecast(value,clock());
     const expiry=Math.max(clock()+3600000,Date.parse(res.headers.get('expires')||'')||0);
     if(cache.size>=256)cache.delete(cache.keys().next().value!);
     cache.set(id,{payload:value,expires:expiry,modified:res.headers.get('last-modified')||old?.modified||null});
     return value;
    })().finally(()=>pending.delete(id));
    pending.set(id,job);
   }
   payload=await job;
  }
  return reply(200,summarizeForecast(payload,clock()));
 }catch{return reply(503,{error:'weather_unavailable'});}
};
}
