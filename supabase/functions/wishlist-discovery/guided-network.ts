import ipaddr from 'npm:ipaddr.js@2.2.0';
import { amazonHost, amazonShort, listLink, sameSite, sourceUrl } from './guided-model.mjs';
import { robotsAllowed } from './model.mjs';

export class FinderHttpError extends Error {
 status: number;
 constructor(status: number) {
  super('HTTP '+status);
  this.status=status;
 }
}

const redirectStatuses=[301,302,303,307,308];

export function networkForStep({resolveDns=Deno.resolveDns, fetchPage=fetch}={}) {
 const budget=AbortSignal.timeout(10500);
 const robots=new Map<string,Promise<string>>();

 async function request(url: string) {
  const signal=AbortSignal.any([budget,AbortSignal.timeout(3800)]);
  const host=new URL(url).hostname;
  const dns=Promise.allSettled([resolveDns(host,'A'),resolveDns(host,'AAAA')]);
  const answers=await Promise.race([dns,new Promise<never>((_,reject)=>{
   signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
   if(signal.aborted)reject(signal.reason);
  })]);
  const ips=answers.flatMap(result=>result.status==='fulfilled'?result.value:[]);
  if(!ips.length||ips.some(ip=>!ipaddr.isValid(ip)||ipaddr.process(ip).range()!=='unicast'))throw Error('Netzwerkadresse nicht erlaubt.');
  return await fetchPage(url,{redirect:'manual',signal,credentials:'omit',
   headers:{'User-Agent':'ToolyaWishlistFinder/1.0 (+https://toolya.app)','Accept':'text/html,text/plain'}});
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
   if(response.status===204)return '';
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
   const mediaType=response.headers.get('content-type');
   if(mediaType&&!/^(?:text\/html|application\/xhtml\+xml|text\/plain)\b/i.test(mediaType)){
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

 return {page,resolveAlias};
}
