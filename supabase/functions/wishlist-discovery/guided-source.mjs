import { amazonHost, amazonShort, categories, classify, compact, countryCode, regions, linkLanguage, listLink, occasions, sameSite, sourceUrl, domainCountry, homepageUrl, isoCountry } from './guided-model.mjs';
import { upgradeAmazon } from './model.mjs';
import { addressLocation, helpPages, imprintLink, inferOwnerType, namedOrganisation, pageOwner } from './finder-quality.mjs';

const secureLink=(value,base)=>{
 try {return value?sourceUrl(upgradeAmazon(new URL(value,base).href)):''} catch {return ''}
};
const content=(doc, selector, attribute='content')=>doc.querySelector(selector)?.getAttribute(attribute)||'';
const rawText=(node)=>node?.textContent||'';
const proofText=(value,limit)=>compact(String(value||'').replace(/[^\s<>]+@[^\s<>]+\.[^\s<>]+/gu,'[Kontakt]').replace(/https?:\/\/\S+/gu,' '),limit);
const socialHosts=new Set(['linktr.ee','beacons.ai','bsky.app','twitch.tv','youtube.com','instagram.com','github.com','podcasts.apple.com','open.spotify.com','bio.link']);
export const officialHost=value=>socialHosts.has(new URL(value).hostname.replace(/^www\./u,''));
const followLink=/\b(?:about|über uns|über mich|impressum|contact|kontakt|support|unterstütz\w*|wishlist|wunschliste|faq|partners?|partnerseiten?|podcasts?|press|presse)\b/iu;

function entities(doc) {
 const result=[];
 const walk=(value,depth)=>{
  if(!value||typeof value!=='object'||depth>3)return;
  if(Array.isArray(value)){for(const item of value.slice(0,20))walk(item,depth+1);return}
  if(value['@type'])result.push(value);
  walk(value['@graph'],depth+1);
  walk(value.mainEntity,depth+1);
 };
 for (const script of [...doc.querySelectorAll('script[type="application/ld+json"]')].slice(0,18)){
  const text=rawText(script);if(text.length>100000)continue;
  try {walk(JSON.parse(text),0)} catch { /* Invalid metadata on the source. */ }
 }
 return result;
}
const isOwner=value=>[value['@type']].flat().some(type=>/^(?:Person|Organization|School|EducationalOrganization|Corporation|NGO|SportsOrganization|SportsTeam|LocalBusiness|Library|AnimalShelter|PreSchool|ElementarySchool|MiddleSchool|HighSchool|CollegeOrUniversity|Church|FireStation|Museum)$/iu.test(type));
const asImage=value=>typeof value==='string'?value:value?.url||value?.contentUrl||'';

export function websiteDetails(doc,base) {
 const info=entities(doc),owners=info.filter(isOwner);
 const owner=owners.length===1?owners[0]:null;
 const addressNode=doc.querySelector('address');
 const addressLines=addressNode?rawText(addressNode).split(/[\n,·|]/u).map(line=>compact(line,100)):[];
 const labeledCountry=addressLines.map(line=>line.match(/^(?:land|country|pays|paese|país)\s*:\s*(.+)$/iu)?.[1]).find(value=>countryCode(value));
 const addressCountry=addressLines.map(line=>countryCode(line)).filter(Boolean);
 const explicitAddress=owner?.address?.addressCountry||content(doc,'meta[itemprop="addressCountry"]')
  ||doc.querySelector('address [itemprop="addressCountry"]')?.textContent||labeledCountry
  ||(new Set(addressCountry).size===1?addressLines.find(line=>countryCode(line)):'');
 const declared=countryCode(explicitAddress)||isoCountry(typeof explicitAddress==='object'?explicitAddress?.name:explicitAddress);
 const domain=new URL(base).hostname.split('.').at(-1)?.toUpperCase();
 const country=declared||domainCountry(base);
 const countryEvidence=declared?{kind:'address',value:compact(typeof explicitAddress==='object'?explicitAddress.name:explicitAddress,100),source:base}
  :country?{kind:'domain',value:'.'+domain.toLowerCase(),source:base}:null;
 const candidates=[];
 const add=(raw,kind,evidence)=>{
  const url=secureLink(asImage(raw),base);
  if(!url||url===base||candidates.some(image=>image.url===url))return;
  if(/(?:^|[\/_-])(?:banner|sprite|tracking|pixel|youtube-icon|facebook-icon|twitter-icon|default-avatar)(?:[\/_\-.]|$)/iu.test(new URL(url).pathname))return;
  candidates.push({url,kind,source:base,evidence});
 };
 if(owner){
  add(owner.logo,'logo','Strukturierte Angabe der Website');
  add(owner.image,'profile','Strukturierte Angabe zum Profil');
 }
 for(const img of [...doc.querySelectorAll('header img, img[itemprop="logo"], img[itemprop="image"]')].slice(0,15)){
  const alt=img.getAttribute('alt')||'', id=img.getAttribute('itemprop')||'';
  if (/\b(?:logo|profilbild|profile picture|avatar)\b/iu.test(alt)||['logo','image'].includes(id)){
   const size=Number(img.getAttribute('width')||0);
   if(!size||size>=24)add(img.getAttribute('src'),id==='image'?'profile':'logo','Bild im Profil oder Header');
  }
 }
 for(const icon of [...doc.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="apple-touch-icon-precomposed"]')].slice(0,8)){
  const href=secureLink(icon.getAttribute('href'),base);
  if(href&&sameSite(new URL(href),new URL(base)))add(href,'icon','Icon der Website');
 }
 if (/^profile$/iu.test(content(doc,'meta[property="og:type"]'))&&officialHost(base))add(content(doc,'meta[property="og:image"]'),'profile','Vorschaubild des offiziellen Profils');
 add(new URL('/favicon.ico',base).href,'icon','Standard-Favicon');
 const ownerUrl=secureLink(owner?.url||owner?.['@id'],base);
 const official=owner?[owner.sameAs].flat().map(x=>secureLink(x,base)).filter(x=>x&&officialHost(x)).slice(0,3):[];
 const identity=owner?.name&&ownerUrl&&(sameSite(new URL(base),new URL(ownerUrl))||official.includes(ownerUrl))?ownerUrl:'';
 const addressText=addressNode?rawText(addressNode):'';
 const place=addressLocation(addressText,country),placeCountry=!country&&place?.country||'';
 return {
  name:compact(owner?.name||content(doc,'meta[property="og:site_name"]')||pageOwner(rawText(doc.querySelector('title')),rawText(doc.querySelector('h1')),base),160),
  ownerType:owner?([owner['@type']].flat().includes('Person')?'person':'organization'):'unknown',
  identity, explicitOwner:!!owner?.name, countryCode:country||placeCountry,countryEvidence:placeCountry?{kind:'address',value:place.city+' '+place.postcode,source:base}:countryEvidence,
  language:compact(doc.documentElement?.getAttribute('lang')||'',18),
  imageOptions:candidates.slice(0,8), official,
  homepage:homepageUrl(ownerUrl||base), description:proofText(owner?.description||content(doc,'meta[name="description"]')||content(doc,'meta[property="og:description"]'),500), city:compact(owner?.address?.addressLocality||doc.querySelector('[itemprop="addressLocality"]')?.textContent||place?.city,80),
  postcode:compact(owner?.address?.postalCode||doc.querySelector('[itemprop="postalCode"]')?.textContent||place?.postcode,16),
 };
}

export async function inspectSource({ document:doc, base, filters, resolveRedirect }) {
 const profile=websiteDetails(doc,base);
 const links=new Map(), pending=[],related=[],anchors=[];
 let imprint='';
 const context=proofText([rawText(doc.querySelector('title')),rawText(doc.querySelector('h1')),content(doc,'meta[name="description"]'),rawText(doc.querySelector('main')||doc.body).slice(0,3000)].join(' '),3500);
 const remember=(raw,label,proof)=>{
  const list=listLink(raw,filters.alternatives);
  if(list){
   if(!links.has(list.key))links.set(list.key,{...list,label:proofText(label,140),evidence:proofText(proof||label,240)});
  }else if(raw&&(amazonShort(raw)||(!amazonHost(raw)&&linkLanguage(label)&&sameSite(new URL(base),new URL(raw))))) {
   if(pending.length<3&&!pending.some(x=>x.raw===raw))pending.push({raw,label,proof});
  }
 };
 for(const a of [...doc.querySelectorAll('a[href], button[data-href], button[data-url]')].slice(0,800)){
  const url=secureLink(a.getAttribute('href')||a.getAttribute('data-href')||a.getAttribute('data-url'),base);
  if(!url)continue;
  const label=compact(a.getAttribute('aria-label')||a.getAttribute('title')||rawText(a),180);
  anchors.push({url,label});
  if(!imprint&&url!==base&&sameSite(new URL(url),new URL(base))&&imprintLink.test(label+' '+new URL(url).pathname.replace(/[\/_-]+/gu,' ')))imprint=url;
  const proof=rawText(a.closest('p,li,blockquote')||a);
  remember(url,label,proof);
  const site=sameSite(new URL(url),new URL(base));
  if(url!==base&&related.length<6&&!related.includes(url)
    &&((site&&followLink.test(label+' '+new URL(url).pathname))||(!site&&officialHost(url)&&(profile.official.includes(url)||followLink.test(label)))))related.push(url);
 }
 const text=rawText(doc.querySelector('main')||doc.body).slice(0,42000);
 for(const match of [...text.matchAll(/https?:\/\/[^\s<>"']+/gu)].slice(0,40)){
  const index=match.index??0;
  const nearby=text.slice(Math.max(0,index-90),index+match[0].length+90);
  remember(secureLink(match[0].replace(/[),.;!?]+$/u,''),base),nearby,nearby);
 }
 if(links.size<10&&pending.length){
  const redirects=await Promise.all(pending.map(async item=>({...item,url:await resolveRedirect(item.raw,base).catch(()=>null)})));
  for(const item of redirects)if(item.url)remember(item.url,item.label,item.proof);
 }
 const candidates=[...links.values()].slice(0,10).map(list=>{
  const ownerMatch=/(?:wunschliste|wunschzettel|wishlist|wish list)\s+(?:von|of|de)\s+([^.;:!?]{2,65})/iu.exec(list.label);
  const name=compact(ownerMatch?.[1]||profile.name,160);
  const namedOther=!!ownerMatch&&name.toLowerCase()!==profile.name.toLowerCase();
  const combined=[name,list.evidence,context].join(' ');
  const declaredType=namedOther?'unknown':profile.ownerType;
  const ownerType=namedOrganisation(name)?'organization':declaredType!=='unknown'?declaredType:inferOwnerType(name,list.label+' '+list.evidence,namedOther?'':profile.description);
  // A town is kept for organisations only; for persons it could reveal a home address.
  const placed=!namedOther&&ownerType==='organization';
  return {...list,...profile,name,source:base,context,identity:namedOther?'':profile.identity,
   ownerType,explicitOwner:!namedOther&&profile.explicitOwner,
   countryCode:namedOther?'':profile.countryCode,countryEvidence:namedOther?null:profile.countryEvidence,
   imageOptions:namedOther?[]:profile.imageOptions,official:namedOther?[]:profile.official,homepage:namedOther?'':profile.homepage,description:namedOther?'':profile.description,city:placed?profile.city:'',postcode:placed?profile.postcode:'',
   categories:classify(combined,categories),occasions:classify(combined,occasions),items:[]};
 });
 return {candidates,related:[...new Set([...profile.official,...related])].slice(0,5),help:helpPages(anchors,base),imprint};
}

/** Town from an imprint or contact page of an organisation. */
export function imprintLocation(doc,base,country) {
 const details=websiteDetails(doc,base);
 if(details.city)return {city:details.city,postcode:details.postcode};
 for(const node of doc.querySelectorAll('br,p,div,li,tr,h1,h2,h3,h4'))node.append?.(doc.createTextNode('\n'));
 return addressLocation(rawText(doc.querySelector('main')||doc.body).slice(0,12000),country||details.countryCode);
}

export function inspectList(doc,platform) {
 const title=compact(rawText(doc.querySelector('h1'))||rawText(doc.querySelector('title')),150);
 const heading=[title,rawText(doc.querySelector('h2')),rawText(doc.querySelector('#non-list-error-message'))].join(' ');
 if(/private wish\s*list|this list is private|liste ist privat|nicht öffentlich|page not found|sorry, we couldn.t find|list does not exist|not currently available|zugriff verweigert/iu.test(heading))return {health:'unavailable',items:[],listTitle:title};
 if(doc.querySelector('form[action*="captcha"], input#captchacharacters, form[action*="signin"]')||/robot check|captcha|\bsign in\b|\banmelden\b|age verification|altersverifizierung|verify your age|access denied/iu.test(title))return {health:'unknown',items:[],listTitle:title};
 const selectors=platform==='Amazon'?'#g-items [id^="itemName_"], [data-itemid] [id^="itemName_"]':'[itemprop="itemListElement"] [itemprop="name"]';
 const items=[...new Set([...doc.querySelectorAll(selectors)].map(x=>proofText(rawText(x),100)).filter(Boolean))].slice(0,24);
 const ogTitle=content(doc,'meta[property="og:title"]');
 const rendered=platform==='Amazon'
  ?!!doc.querySelector('#g-items, #wl-list-entry-title, #list-name')
  :items.length>0 || (
   !!doc.querySelector('h1') && !!title
   && (platform==='Giftster'?/\blist\b|wishlist/iu.test(title+' '+ogTitle)
    :/wishlist|wish list/iu.test(ogTitle+' '+rawText(doc.querySelector('title'))))
  );
 return {health:rendered?'public':'unknown',items,listTitle:title};
}

/** Conservative HTML eligibility preflight; a renderer must also verify the visible screenshot. */
export function inspectHomepage(doc,url){
 if(!homepageUrl(url))return false;
 const title=compact(rawText(doc.querySelector('title')),200);
 const heading=compact(rawText(doc.querySelector('h1')),200);
 const main=compact(rawText(doc.querySelector('main')||doc.body),5000);
 const challenge=/captcha|robot check|access denied|zugriff verweigert|age verification|altersverifizierung|verify your age|domain (?:for sale|parked)|page not found|seite nicht gefunden|checking your browser|just a moment|\b404\b|\b403\b|^sign in$|^log in$|^anmelden$/iu;
 const path=new URL(url).pathname;
 if(/\/(?:login|signin|sign-in|anmelden|captcha|age[-_]?verification|verify[-_]?age|auth)(?:\/|$)/iu.test(path))return false;
 if(challenge.test(title)||challenge.test(heading)||doc.querySelector('input[type="password"], input#captchacharacters, form[action*="captcha"], form[action*="age-verif"]'))return false;
 return !!title&&main.length>=80&&!/^(?:enable javascript|please enable cookies|cookie consent|bitte javascript aktivieren)/iu.test(main);
}
