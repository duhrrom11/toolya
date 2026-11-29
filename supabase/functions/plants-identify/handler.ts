export function createIdentifyHandler({url,key,providerKey,request=fetch}:{url:string,key:string,providerKey:string,request?:typeof fetch}){
 const recent=new Map<string,number>();let busy=0;
 return async(req:Request)=>{
 const origin=req.headers.get('origin')||'',allowed=['https://toolya.app','https://www.toolya.app'].includes(origin);
 const headers={'Access-Control-Allow-Origin':allowed?origin:'','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info, accept-language','Vary':'Origin','Cache-Control':'no-store','Content-Type':'application/json'};
 const reply=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers});
 if(origin&&!allowed)return reply(403,{error:'origin'});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply(405,{error:'method'});
 try{
 const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];if(!token)return reply(401,{error:'auth'});
 const auth=await request(new URL('/auth/v1/user',url),{headers:{apikey:key,Authorization:'Bearer '+token},signal:AbortSignal.timeout(5000),redirect:'error'});
 if(!auth.ok)return reply(auth.status===401||auth.status===403?401:503,{error:'auth'});
 const user=await auth.json();if(typeof user?.id!=='string'||!user.id||user.is_anonymous)return reply(401,{error:'auth'});
 if(!providerKey)return reply(503,{error:'not_configured'});
 const now=Date.now();for(const [id,t] of recent)if(now-t>60000)recent.delete(id);
 if(recent.size>=5000||now-(recent.get(user.id)||0)<15000||busy>=4)return reply(429,{error:'rate'});
 const type=req.headers.get('content-type');if(type!=='image/jpeg'&&type!=='image/png')return reply(415,{error:'image'});
 const reader=req.body?.getReader();if(!reader)return reply(400,{error:'image'});
 let size=0;const chunks:Uint8Array<ArrayBuffer>[]=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>5000000){await reader.cancel();return reply(413,{error:'size'});}chunks.push(new Uint8Array(value));}}finally{reader.releaseLock();}
 const image=new Uint8Array(size);let offset=0;for(const c of chunks){image.set(c,offset);offset+=c.length;}
 const valid=type==='image/jpeg'?size>3&&image[0]===255&&image[1]===216&&image[2]===255:size>8&&[137,80,78,71,13,10,26,10].every((v,i)=>image[i]===v);
 if(!valid)return reply(400,{error:'image'});
 if(busy>=4||now-(recent.get(user.id)||0)<15000)return reply(429,{error:'rate'});
 recent.set(user.id,now);busy++;
 try{
 const endpoint=new URL('https://my-api.plantnet.org/v2/identify/all');endpoint.searchParams.set('api-key',providerKey);endpoint.searchParams.set('include-related-images','false');endpoint.searchParams.set('nb-results','5');endpoint.searchParams.set('lang',req.headers.get('accept-language')==='en'?'en':'de');
 const form=new FormData();form.append('images',new Blob([image],{type}),type==='image/jpeg'?'plant.jpg':'plant.png');form.append('organs','auto');
 const res=await request(endpoint,{method:'POST',body:form,signal:AbortSignal.timeout(20000),redirect:'error'});
 if(res.status===404)return reply(200,{matches:[],source:'Pl@ntNet'});
 if(res.status===429)return reply(429,{error:'provider_limit'});
 if(!res.ok)return reply(503,{error:'provider'});
 const data=await res.json();if(!Array.isArray(data.results))return reply(503,{error:'provider'});
 const matches=data.results.flatMap((r:any)=>{const name=r?.species?.scientificNameWithoutAuthor,score=r?.score;if(typeof name!=='string'||!name.trim()||name.length>200||!Number.isFinite(score)||score<0||score>1)return [];const common=(Array.isArray(r.species.commonNames)?r.species.commonNames:[]).find((n:unknown)=>typeof n==='string'&&n.length<=120);return [{name,score,common:common||''}];}).sort((a:any,b:any)=>b.score-a.score).slice(0,5);
 return reply(200,{matches,source:'Pl@ntNet'});
 }finally{busy--;}
 }catch{return reply(503,{error:'unavailable'});}
 };
}
