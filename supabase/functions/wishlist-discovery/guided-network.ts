import { get } from 'node:https';
import { Readable } from 'node:stream';
import ipaddr from 'npm:ipaddr.js@2.2.0';
import { amazonHost, amazonShort, listLink, sameSite, sourceUrl } from './guided-model.mjs';
import { robotsAllowed } from './model.mjs';
import { officialHost } from './guided-source.mjs';

export class FinderHttpError extends Error {
 status: number;
 constructor(status: number) {
  super('HTTP '+status);
  this.status=status;
 }
}

const redirectStatuses=[301,302,303,307,308];

export function networkForStep() {
 const budget=AbortSignal.timeout(10500);
 const robots=new Map<string,Promise<string>>();

 async function request(url: string) {
  const signal=AbortSignal.any([budget,AbortSignal.timeout(3800)]);
  const host=new URL(url).hostname;
  const dns=Promise.allSettled([Deno.resolveDns(host,'A'),Deno.resolveDns(host,'AAAA')]);
  const answers=await Promise.race([dns,new Promise<never>((_,reject)=>{
   signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
   if(signal.aborted)reject(signal.reason);
  })]);
  const ips=answers.flatMap(result=>result.status==='fulfilled'?result.value:[]);
  if(!ips.length||ips.some(ip=>!ipaddr.isValid(ip)||ipaddr.process(ip).range()!=='unicast'))throw Error('Netzwerkadresse nicht erlaubt.');
  const target=new URL(url);
  const connect=(ip:string)=>new Promise<Response>((resolve,reject)=>{
   // The socket connects to the validated IP. TLS and HTTP still use the original hostname.
   const request=get({hostname:ip,servername:host,port:443,path:target.pathname+target.search,
    agent:false,signal,headers:{Host:host,'User-Agent':'ToolyaWishlistFinder/1.0 (+https://toolya.app)',
     Accept:'text/html,text/plain','Accept-Encoding':'identity'}},
   response=>{
    try {
     const status=response.statusCode||502;
     const headers=new Headers();
     for(const [name,value] of Object.entries(response.headers)){
      for(const entry of [value].flat())if(entry!==undefined)headers.append(name,String(entry));
     }
     if([204,205,304].includes(status)){response.resume();resolve(new Response(null,{status,headers}));return;}
     const stream=Readable.toWeb(response) as ReadableStream<Uint8Array>;
     resolve(new Response(stream,{status,headers}));
    }catch(error){response.destroy();reject(error);}
   });
   request.once('error',reject);
  });
  const primary=ips.find(ip=>ipaddr.parse(ip).kind()==='ipv4')||ips[0];
  const secondary=ips.find(ip=>ip!==primary);
  try {return await connect(primary);}
  catch(error){if(!secondary||signal.aborted)throw error;return await connect(secondary);}
 }

 async function body(response: Response, limit: number) {
  const reader=response.body?.getReader();
  if(!reader)throw Error('Antwort ohne Inhalt.');
  const decoder=new TextDecoder();
  let length=0, text='';
  try {
   while(true){
    const chunk=await reader.read();
    if(chunk.done)break;
    length+=chunk.value.byteLength;
    if(length>limit)throw Error('Seite zu groß.');
    text+=decoder.decode(chunk.value,{stream:true});
   }
   return text+decoder.decode();
  } finally {await reader.cancel().catch(()=>{});}
 }

 function redirect(response: Response,url: string) {
  const location=response.headers.get('location');
  return location?sourceUrl(new URL(location,url).href):'';
 }

 async function robotsText(origin: string) {
  let url=origin+'/robots.txt';
  for(let i=0;i<2;i++){
   const response=await request(url);
   if(redirectStatuses.includes(response.status)){
    const next=redirect(response,url);await response.body?.cancel();
    if(!next||!sameSite(new URL(next),new URL(origin)))throw Error('robots.txt nicht erreichbar.');
    url=next;continue;
   }
   if(response.status===404||response.status===410){await response.body?.cancel();return '';}
   if(response.ok)return await body(response,100000);
   await response.body?.cancel();throw new FinderHttpError(response.status);
  }
  throw Error('robots.txt nicht erreichbar.');
 }

 async function permitted(url: string) {
  const address=new URL(url);
  if(!robots.has(address.origin))robots.set(address.origin,robotsText(address.origin));
  if(!robotsAllowed(await robots.get(address.origin)!,address.pathname+address.search))throw Error('robots.txt schließt die Seite aus.');
 }

 async function page(value: string, kind: 'source'|'list') {
  let url=sourceUrl(value);
  if(!url)throw Error('Ungültige Quelladresse.');
  const original=new URL(url);
  const originalList=kind==='list'?listLink(url,true):null;
  for(let i=0;i<3;i++){
   await permitted(url);
   const response=await request(url);
   if(redirectStatuses.includes(response.status)){
    const next=redirect(response,url);await response.body?.cancel();
    if(!next)throw Error('Weiterleitung fehlt.');
    const nextList=listLink(next,true);
    const allowed=kind==='list'
     ?nextList?.key===originalList?.key
     :sameSite(new URL(next),original)&&!amazonHost(next);
    if(!allowed)throw Error('Weiterleitung außerhalb der erwarteten Seite.');
    url=next;continue;
   }
   if(!response.ok){await response.body?.cancel();throw new FinderHttpError(response.status);}
   if(!/^(?:text\/html|application\/xhtml\+xml)\b/i.test(response.headers.get('content-type')||'')){
    await response.body?.cancel();throw Error('Kein HTML-Dokument.');
   }
   return {html:await body(response,850000),url};
  }
  throw Error('Zu viele Weiterleitungen.');
 }

 async function resolveAlias(value: string, base: string) {
  let url=value;
  for(let i=0;i<3;i++){
   if(!amazonShort(url)&&!sameSite(new URL(url),new URL(base)))return null;
   await permitted(url);
   const response=await request(url);
   const next=redirectStatuses.includes(response.status)?redirect(response,url):'';
   await response.body?.cancel();
   if(!next||next===url)return null;
   if(listLink(next,true))return next;
   url=next;
  }
  return null;
 }

 return {page,resolveAlias,officialHost};
}
