import { AMAZON, canonicalList, publicUrl } from './model.mjs';

export const regions = {
 DE:['Deutschland','de'], AT:['Österreich','de'], CH:['Schweiz','de','fr','it'], LI:['Liechtenstein','de'],
 LU:['Luxemburg','fr','de','lb'], FR:['France','fr'], BE:['Belgique','fr','nl'], NL:['Nederland','nl'],
 GB:['United Kingdom','en'], IE:['Ireland','en'], US:['United States','en'], CA:['Canada','en','fr'],
 AU:['Australia','en'], ES:['España','es'], IT:['Italia','it'], JP:['日本','ja'], SE:['Sverige','sv'], PL:['Polska','pl'],
 PT:['Portugal','pt'], BR:['Brasil','pt'], MX:['México','es'], AR:['Argentina','es'], DK:['Danmark','da'], NO:['Norge','no'],
 FI:['Suomi','fi'], CZ:['Česko','cs'], HU:['Magyarország','hu'], RO:['România','ro'], GR:['Ελλάδα','el'], TR:['Türkiye','tr'],
 IN:['India','en'], ZA:['South Africa','en'], NZ:['New Zealand','en'], SG:['Singapore','en'], AE:['United Arab Emirates','en'],
};
const phrases = {
 de:'Wunschliste', en:'wish list', fr:'liste de souhaits', nl:'verlanglijst', es:'lista de deseos',
 it:'lista desideri', ja:'ほしい物リスト', sv:'önskelista', pl:'lista życzeń', lb:'Wonschlëscht',
 pt:'lista de desejos', da:'ønskeliste', no:'ønskeliste', fi:'toivelista', cs:'seznam přání', hu:'kívánságlista',
 ro:'listă de dorințe', el:'λίστα επιθυμιών', tr:'dilek listesi',
};
export const categories = {
 creator:['Creator & Podcasts','Podcast','Creator','blog','streamer','YouTube','Twitch'],
 hobby:['Bücher & Hobby','Bücher','books','livres','hobby','crafts','DIY','Basteln','libros','libri'],
 education:['Schulen & Bibliotheken','Schule','school','classroom','library','Bibliothek','école','bibliothèque','scuola'],
 clubs:['Sport & Vereine','Sport','Verein','club','équipe','equipo','squadra'],
 occasions:['Hochzeit & Baby','Hochzeit','Geburtstag','baby','wedding','registry','mariage','boda','matrimonio'],
 charity:['Charity & Tierhilfe','Charity','Spenden','Tierheim','animal shelter','rescue','Tierschutz','refuge','association'],
 adult:['Erotik & Domina','Erotik','erotic','Domina','Dominatrix','mistress','findom','camgirl','adult creator','érotique','erótica','erotico'],
};
export const occasions = {
 wedding:['Hochzeit','wedding','mariage','boda','matrimonio'], baby:['Baby','baby shower','naissance','nascita'],
 birthday:['Geburtstag','birthday','anniversaire','cumpleaños','compleanno'],
 housewarming:['Einzug','housewarming','pendaison de crémaillère','inauguración de casa'],
 project:['Projektbedarf','Projekt','project','projet','proyecto','materialbedarf'],
};
const countryAliases = {
 DE:['Germany','Allemagne','Deutschland'], AT:['Austria','Autriche','Österreich','Oesterreich'],
 CH:['Switzerland','Suisse','Svizzera','Schweiz'], GB:['UK','Great Britain','England','United Kingdom','Vereinigtes Königreich','Großbritannien'],
 US:['USA','United States','Vereinigte Staaten'], FR:['France','Frankreich'], CA:['Kanada','Canada'],
 NL:['Netherlands','Nederland','Niederlande'], BE:['Belgium','Belgique','België','Belgien'],
 ES:['Spanien','Spain','España'], IT:['Italien','Italy','Italia'], JP:['Japan','日本'],
 AU:['Australia','Australien'], IE:['Ireland','Irland'], LU:['Luxembourg','Lëtzebuerg','Luxemburg'],
 LI:['Liechtenstein'], SE:['Sweden','Schweden','Sverige'], PL:['Poland','Polen','Polska'],
};
const lower = value => String(value ?? '').normalize('NFKC').toLowerCase();
export const compact = (value, limit=200) => String(value ?? '').replace(/\s+/gu,' ').trim().slice(0,limit);
const normalizeWords = value => lower(value).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const matches = (text,value) => {
 const term=normalizeWords(value);
 return term!=='' && (' '+normalizeWords(text)+' ').includes(' '+term+' ');
};
function terms(value, limit=8) {
 const input=Array.isArray(value)?value:typeof value==='string'?value.split(/[,\n]+/u):[];
 return [...new Set(input.filter(x=>typeof x==='string').map(x=>compact(x,72).replace(/["“”]/gu,'')).filter(x=>normalizeWords(x)))].slice(0,limit);
}
function additionalTerms(value) {
 return terms(value).map(term=>term.replace(
  /^(?:amazon(?:\s*[-–]\s*|\s+))?(?:wunschliste|wunschzettel|wish[\s-]*list)(?=$|\s)\s*(?:amazon(?=$|\s)\s*)?/iu,''
 )).filter(term=>normalizeWords(term)&&lower(term)!=='amazon');
}
const keys = (value, options, max) => Array.isArray(value)
 ? [...new Set(value.filter(x=>typeof x==='string'&&Object.hasOwn(options,x)))].slice(0,max) : [];
export function sourceUrl(value) {
 const href=publicUrl(value);
 if (!href || href.length>2048) return '';
 const url=new URL(href);
 if (url.hostname.endsWith('.') || !/^[a-z0-9.-]+$/iu.test(url.hostname)) return '';
 return url.href;
}
export function normalizeSearch(input={}) {
 const value=input&&typeof input==='object'?input:{};
 return {
   terms:additionalTerms(value.terms), exact:terms(value.exact), exclusions:terms(value.exclusions),
   countries:keys(value.countries,regions,5), categories:keys(value.categories,categories,6),
   occasions:keys(value.occasions,occasions,5), items:terms(value.items,4),
   includeUnknown:value.includeUnknown===true, alternatives:value.alternatives===true, skipKnown:value.skipKnown!==false,
   source:sourceUrl(value.source),
 };
}

const localizedTopic={
  creator:{de:'Creator',en:'creator',fr:'créateur',it:'creator',es:'creador',nl:'creator'},
  hobby:{de:'Hobby',en:'crafts',fr:'loisirs',it:'hobby',es:'aficiones',nl:'hobby'},
  education:{de:'Schule',en:'school',fr:'école',it:'scuola',es:'escuela',nl:'school'},
  clubs:{de:'Verein',en:'club',fr:'club',it:'club',es:'club',nl:'vereniging'},
  occasions:{de:'Geschenke',en:'gifts',fr:'cadeaux',it:'regali',es:'regalos',nl:'cadeaus'},
  charity:{de:'Spenden',en:'charity',fr:'association',it:'associazione',es:'donaciones',nl:'donaties'},
  adult:{de:'Domina',en:'dominatrix',fr:'dominatrice',it:'mistress',es:'dominatrix',nl:'meesteres'},
};

/** Twenty rotating queries: five countries and four topics per week. All topics and countries take equal turns. */
export function weeklyPlan(index) {
 const codes=Object.keys(regions),topics=Object.keys(categories),plan=[];
 for(let i=0;i<5;i++){
  const country=codes[(index*5+i)%codes.length];
  const languages=regions[country].slice(1),language=languages[index%languages.length];
  for(let j=0;j<4;j++){
   const category=topics[(index*4+i*4+j)%topics.length];
   const topic=localizedTopic[category][language]||categories[category][2];
   plan.push({query:['Amazon','"'+phrases[language]+'"',topic,regions[country][0]].join(' '),category,language,country,alternative:false});
  }
 }
 return plan;
}

export function searchPlan(filters) {
 const regionsToSearch=filters.countries.length?filters.countries:[''];
 const languages=code=>code?regions[code].slice(1):['de','en','fr','es','it','pt','nl','ja','pl'];
 const topics=filters.categories.length?filters.categories:Object.keys(categories);
 const quoted=value=>'"'+value+'"';
 const suffix=[...filters.exact.map(quoted),...filters.exclusions.map(term=>'-'+quoted(term))].join(' ');
 const plans=[];
 const add=(query,category,language,country,alternative=false)=>{
  if(!plans.some(item=>item.query===query&&item.alternative===alternative))plans.push({query,category,language,country,alternative});
 };
 const site=filters.source?'site:'+new URL(filters.source).hostname:'';
 if(!filters.categories.length){
  const words=filters.terms.length?filters.terms:[''];
  for(const [index,term] of words.entries()){
   for(const code of regionsToSearch){
    const language=languages(code)[0];
    add(['Amazon',quoted(phrases[language]),term&&quoted(term),code&&regions[code][0],site,suffix].filter(Boolean).join(' '),'',language,code);
    if(index===0){
     const fallback=language==='de'?'Wunschzettel':language==='en'?'wishlist':phrases[language];
     add(['Amazon',quoted(fallback),term&&quoted(term),code&&regions[code][0],site,suffix].filter(Boolean).join(' '),'',language,code);
     for(const other of code?languages(code).slice(1):languages('').slice(1)){
      add(['Amazon',quoted(phrases[other]),term&&quoted(term),code&&regions[code][0],site,suffix].filter(Boolean).join(' '),'',other,code);
     }
    }
   }
  }
  if(filters.occasions.length)for(const occasion of filters.occasions)for(const code of regionsToSearch){
   const language=languages(code)[0];
   add(['Amazon',quoted(phrases[language]),quoted(occasions[occasion][language==='de'?0:1]),
    filters.terms[0]&&quoted(filters.terms[0]),code&&regions[code][0],site,suffix].filter(Boolean).join(' '),'',language,code);
  }
 }
 // Rotate across countries, then give each category and each supplied term an early query.
 const rounds=Math.max(topics.length, ...regionsToSearch.map(code=>languages(code).length),filters.terms.length||1,filters.occasions.length||1);
 for(let i=0;filters.categories.length&&i<rounds;i++){
  for(const [j,code] of regionsToSearch.entries()){
   const language=languages(code)[i%languages(code).length];
   const category=topics[(i+j)%topics.length];
   const term=filters.terms[i%filters.terms.length]||'';
   const occasion=filters.occasions[i%filters.occasions.length];
   const topic=localizedTopic[category][language]||categories[category][2];
   const query=['Amazon',quoted(phrases[language]),topic,term&&quoted(term),occasion&&occasions[occasion]?.[language==='de'?0:1],
    code&&regions[code][0],filters.source&&'site:'+new URL(filters.source).hostname,suffix].filter(Boolean).join(' ');
   add(query,category,language,code);
  }
 }
 if(filters.alternatives&&!filters.source)for(const code of regionsToSearch){
  const language=languages(code)[0];
  add([quoted(phrases[language]),filters.terms[0]&&quoted(filters.terms[0]),code&&regions[code][0],suffix].filter(Boolean).join(' '),'',language,code,true);
 }
 return plans;
}

export function countryCode(value) {
 const name=compact(typeof value==='object'?value?.name:value,100);
 if(Object.hasOwn(regions,name.toUpperCase()))return name.toUpperCase();
 return Object.keys(countryAliases).find(code=>countryAliases[code].some(alias=>lower(alias)===lower(name)))||knownCountryNames().get(lower(name))||'';
}

export function matchResult(result, filters, {fromSearch=false}={}) {
 const text=[result.name,result.evidence,result.context,result.listTitle].filter(Boolean).join(' ');
 if (filters.exclusions.some(term=>matches(text,term))) return 'excluded';
 if (filters.exact.some(term=>!matches(text,term)) || (!fromSearch&&filters.terms.length&&!filters.terms.some(term=>matches(text,term)))) return 'terms';
 if (filters.countries.length) {
  if (result.countryCode&&!filters.countries.includes(result.countryCode)) return 'country';
  if (!result.countryCode&&!filters.includeUnknown) return 'countryUnknown';
 }
 if (filters.categories.length&&!result.categories.some(value=>filters.categories.includes(value))) return 'category';
 if (filters.occasions.length&&!result.occasions.some(value=>filters.occasions.includes(value))) return 'occasion';
 if (filters.items.length) {
  if (!result.items.length) return 'itemsUnknown';
  if (!filters.items.every(value=>matches(result.items.join(' '),value))) return 'items';
 }
 return 'match';
}

export const classify = (text, definitions) => Object.entries(definitions)
 .filter(([, labels])=>labels.slice(definitions===categories?1:0).some(label=>matches(text,label))).map(([key])=>key);

export function listLink(value, alternatives=false) {
 const amazon=canonicalList(value);
 if (amazon) return {...amazon,platform:'Amazon',market:new URL(amazon.url).hostname.replace(/^www\.amazon\./u,'')};
 if (!alternatives || !sourceUrl(value)) return null;
 const u=new URL(value);
 const routes={
  'www.giftster.com':[/^\/gift\/public\/([\w-]+)\/?$/u,'Giftster'],
  'giftster.com':[/^\/gift\/public\/([\w-]+)\/?$/u,'Giftster'],
  'throne.com':[/^\/([a-z0-9_][a-z0-9_-]{1,39})(?:\/wishlist)?\/?$/iu,'Throne'],
 };
 const entry=Object.hasOwn(routes,u.hostname)?routes[u.hostname]:null;
 const match=entry?.[0].exec(u.pathname);
 if(!match || (entry[1]==='Throne'&&['about','blog','terms','privacy','login','signup','discover','support','help','shop','explore','twitch-wishlist','gift-store','search','creators','partners','jobs','careers','contact'].includes(match[1].toLowerCase())))return null;
 u.hostname=entry[1]==='Giftster'?'www.giftster.com':'throne.com';
 u.pathname=entry[1]==='Throne'?'/'+match[1].toLowerCase():'/gift/public/'+match[1]+'/';u.search='';
 return {key:entry[1].toUpperCase()+':'+(entry[1]==='Throne'?match[1].toLowerCase():match[1]),url:u.href,platform:entry[1],market:''};
}

export const amazonShort = value => {
 const url=sourceUrl(value);
 return !!url&&['amzn.to','amzn.eu','amzn.asia','a.co'].includes(new URL(url).hostname);
};
export const amazonHost = value => !!sourceUrl(value)&&AMAZON.test(new URL(value).hostname);
export const sameSite = (a,b) => a.hostname.replace(/^www\./u,'')===b.hostname.replace(/^www\./u,'');
export const linkLanguage = text => /wunschlist|wunschzettel|wish[\s-]*list|geschenklist|gift\s+registr|liste\s+(?:de souhaits|d['’]envies)|lista\s+(?:de\s+(?:deseos|desejos|regalos|presentes)|(?:dei\s+)?desideri)|ønskeliste|toivelista|seznam přání|kívánságlista|dilek listesi|verlanglijst|ほしい物リスト|önskelista|lista życzeń/iu.test(text);

/** A country-code domain is an inference, never an address or Amazon-market proof. */
export function domainCountry(value) {
 const url=sourceUrl(value);
 if(!url||amazonHost(url)||blockedSource(url,previewExcluded))return '';
 const tld=new URL(url).hostname.split('.').at(-1)?.toUpperCase();
 const code=tld==='UK'?'GB':tld;
 return ISO_COUNTRIES.has(code)?code:'';
}
// Official two-letter geographic codes; EU and generic TLDs are intentionally excluded.
const ISO_COUNTRIES=new Set('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' '));
const countryDisplay=new Intl.DisplayNames(['de'],{type:'region'});
// One German spelling per country, matching the public directory.
export const countryName=code=>ISO_COUNTRIES.has(code)?(code==='US'?'USA':countryDisplay.of(code)||''):'';
let countryNames;
function knownCountryNames() {
 if(countryNames)return countryNames;
 countryNames=new Map();
 for(const language of ['de','en','fr','es','it','nl','pt']){
  const display=new Intl.DisplayNames([language],{type:'region'});
  // "Georgia" is far more often the US state than the country.
  for(const code of ISO_COUNTRIES)if(code!=='GE')countryNames.set(lower(display.of(code)),code);
 }
 for(const [code,[name]] of Object.entries(regions))countryNames.set(lower(name),code);
 return countryNames;
}
/** Uniform spelling for a country typed or found in any common language; unknown text is kept. */
export const canonicalCountry=value=>{const name=compact(value,80);return countryName(countryCode(name))||name};
export const isoCountry=value=>{const code=compact(value,3).toUpperCase();return ISO_COUNTRIES.has(code)?code:''};
export const defaultBlockedHosts=['facebook.com','fb.com','fb.me','fb.watch'];
export function blockedSource(value,hosts=defaultBlockedHosts) {
 const url=sourceUrl(value);if(!url)return false;
 const hostname=new URL(url).hostname.toLowerCase();
 return hosts.some(h=>hostname===h||hostname.endsWith('.'+h));
}
export function normalizeBlockedHosts(value) {
 if(!Array.isArray(value))return [...defaultBlockedHosts];
 return [...new Set([...defaultBlockedHosts,...value.slice(0,100).map(v=>{
  const raw=typeof v==='string'?v.trim().toLowerCase():'';
  const url=sourceUrl(raw.includes('://')?raw:'https://'+raw);
  return url?new URL(url).hostname.replace(/^www\./u,''):'';
 }).filter(Boolean)])].slice(0,100);
}
const previewExcluded=['facebook.com','fb.com','fb.me','fb.watch','instagram.com','tiktok.com','youtube.com','youtu.be','x.com','twitter.com','threads.net','twitch.tv','linkedin.com','bsky.app','linktr.ee','beacons.ai','bio.link','pinterest.com','giftster.com','throne.com'];
export function homepageUrl(value,{preservePath=false}={}) {
 const url=sourceUrl(value);
 if(!url||amazonHost(url)||amazonShort(url)||blockedSource(url,previewExcluded))return '';
 const parsed=new URL(url);parsed.search='';parsed.hash='';
 if(preservePath){if(/\/(?:login|signin|sign-in|anmelden|captcha|age[-_]?verification|verify[-_]?age|auth)(?:\/|$)/iu.test(parsed.pathname))return '';return parsed.href;}
 return parsed.origin+'/';
}
/** A homepage is only a candidate, not an attested owner or captured screenshot. */
export function previewTargets(candidate) {
 const review=candidate.finder_review||{},details=candidate.finder_details||{};
 const home=review.homepageDisabled===true?'':review.homepage?homepageUrl(review.homepage,{preservePath:true}):homepageUrl(details.homepage||details.identity||(!details.resultSource?candidate.source_url:''));
 const targets=[];
 if(home)targets.push({kind:'homepage',url:home});
 const list=canonicalList(candidate.wishlist_url);if(list)targets.push({kind:'amazon',url:list.url});
 return targets;
}
export function fundQuality(candidate) {
 const details=candidate.finder_details||{},review=candidate.finder_review||{};
 return {reachable:details.health==='public',identity:!!(review.profileConfirmed||details.identity||review.homepage),image:!!(review.image||candidate.logo_url||details.imageOptions?.length),country:!!candidate.country,countryInferred:review.countryOrigin==='domain'||details.countryEvidence?.kind==='domain'&&!review.countryOrigin,
  duplicate:candidate.status==='duplicate',ready:candidate.status==='new'&&details.health==='public'&&!!candidate.country&&review.profileConfirmed===true};
}

export function parseSearchIntent(value){
 const text=compact(value,320);
 const aliasPattern=/(?:\s+mit\s+(?:öffentlichen?\s+)?amazon[- ]?wunschlisten?\s*$|\s+with\s+(?:public\s+)?amazon wishlists?\s*$)/iu;
 let rest=text.replace(aliasPattern,'');
 // Only explicit geographic phrases are extracted. Never silently guess a country.
 const found=[];
 const parts=rest.match(/^(.*?)\s+(?:in|aus|from)\s+(.+)$/iu);
 if(parts){
  const words=parts[2].split(/\s*(?:,|\bund\b|\band\b|\+|&)\s*/iu);
  const codes=words.map(countryCode);
  if(codes.length&&codes.every(Boolean)){rest=parts[1];found.push(...codes.slice(0,5));}
 }
 return {terms:rest,countries:[...new Set(found)]};
}

/** Accept only bounded JPEG dimensions in addition to the size and signature checks. */
export function snapshotImage(value){
 if(typeof value!=='string'||value.length>270000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/u.test(value))return '';
 try{
  const bytes=atob(value.slice(23)),n=bytes.length,at=i=>bytes.charCodeAt(i);
  if(n<128||n>200000||at(0)!==255||at(1)!==216||at(2)!==255||at(n-2)!==255||at(n-1)!==217)return '';
  let i=2;
  while(i+4<n){
   if(at(i++)!==255)return '';
   while(i<n&&at(i)===255)i++;
   const marker=at(i++);
   if(marker===217||marker===218)return '';
   if(marker>=208&&marker<=215)continue;
   const length=at(i)*256+at(i+1);
   if(length<2||i+length>n)return '';
   if([192,193,194].includes(marker)){
    if(length<8)return '';
    const h=at(i+3)*256+at(i+4),w=at(i+5)*256+at(i+6);
    return w>=128&&h>=96&&w<=1600&&h<=1200?value:'';
   }
   i+=length;
  }
 }catch{}
 return '';
}
