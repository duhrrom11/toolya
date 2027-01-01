// Ranking, source triage and weekly planning. Language, country and topic (erotic content included) never change a score.
import { publicUrl } from './model.mjs';

/** Sites that cannot be read without a login, or that never link a third-party wish list. Applied to search hits only. */
export const unreadableHosts=['instagram.com','threads.com','threads.net','reddit.com','youtube.com','youtu.be','tiktok.com','x.com','twitter.com',
 'linkedin.com','pinterest.com','quora.com','gutefrage.net','etsy.com','imdb.com','meta.com','xbox.com','letzshop.lu','symlix.com',
 'play.google.com','apps.apple.com','chromewebstore.google.com','amazonforum.com','wunschliste.de','qrcode-ai.com','me-qr.com','pageloot.com'];
export function unreadableSource(value) {
 const url=publicUrl(value);if(!url)return true;
 const host=new URL(url).hostname.toLowerCase();
 if(/^(?:[a-z0-9-]+\.)*(?:about)?amazon\.[a-z]{2,3}(?:\.[a-z]{2})?$/u.test(host)||/^(?:[a-z]+\.)?pinterest\.[a-z.]+$/u.test(host))return true;
 return unreadableHosts.some(entry=>host===entry||host.endsWith('.'+entry));
}

const letters='(?<![\\p{L}\\p{N}])', end='(?![\\p{L}\\p{N}])';
const words=list=>new RegExp(letters+'(?:'+list+')'+end,'iu');
const wishWords=/wunschliste|wunschzettel|wish[\s_-]*list|liste[\s_-]*(?:de[\s_-]*(?:souhaits|cadeaux)|d['’_-]?envies)|lista[\s_-]*(?:de[\s_-]*(?:deseos|desejos|regalos|presentes)|(?:dei[\s_-]*)?desideri)|verlanglijst|önskelista|ønskeliste|toivelista|lista[\s_-]*życzeń|seznam[\s_-]*přání|dilek[\s_-]*listesi|ほしい物|欲しいもの/iu;
const goodsWords=words('sachspenden?|in[\\s_-]*kind|items?[\\s_-]*needed|needs[\\s_-]*list|dons?[\\s_-]*(?:en[\\s_-]*nature|matériels?)|donaciones[\\s_-]*en[\\s_-]*especie|gift[\\s_-]*ideas?|gifts?|geschenke?|tributes?|tribut|cadeaux?|regalos?|regali|cadeaus|presentes|物品寄付');
const helpWords=words('so[\\s_-]*helfen[\\s_-]*sie|helfen|hilf[\\s_-]*uns|mithelfen|spenden?|unterstützen|unterstuetzen|unterstützung|donate|donations?|donating|support(?:[\\s_-]*us)?|ways[\\s_-]*to[\\s_-]*(?:give|help)|how[\\s_-]*to[\\s_-]*help|how[\\s_-]*you[\\s_-]*can[\\s_-]*help|get[\\s_-]*involved|give|giving|nous[\\s_-]*(?:aider|soutenir)|faire[\\s_-]*un[\\s_-]*don|dons?|donar|dona|donaciones|ayuda(?:r|nos)?|colabora(?:r)?|aiutaci|sostienici|donazioni|come[\\s_-]*aiutare|doar|doações|doacoes|ajude|apoie|doneren|doneer|steun(?:[\\s_-]*ons)?|help[\\s_-]*ons|stöd(?:[\\s_-]*oss)?|støt(?:t)?(?:[\\s_-]*os(?:s)?)?|lahjoita|wspieraj|pomóż|pomoz|darowizny|podpořte|támogatás|bağış|寄付|ご支援|支援');
/** Internal pages where a wish list is usually linked, strongest wording first. */
export function helpPages(anchors,base,limit=2) {
 const origin=new URL(base),found=new Map();
 const site=url=>url.hostname.replace(/^www\./u,'');
 for(const {url:value,label} of anchors){
  const href=publicUrl(value);if(!href)continue;
  const url=new URL(href);
  if(site(url)!==site(origin)||url.pathname===origin.pathname&&url.search===origin.search)continue;
  if(/[?&](?:share|add_to_wishlist|add-to-cart|replytocom|s)=/iu.test(url.search))continue;
  if(/\.(?:pdf|jpe?g|png|webp|gif|zip|docx?|ics|xml)$/iu.test(url.pathname)||/\/(?:login|signin|cart|checkout|warenkorb|kasse|wp-admin|feed)(?:\/|$)/iu.test(url.pathname))continue;
  let path='';try{path=decodeURIComponent(url.pathname)}catch{path=url.pathname}
  const text=String(label||'').slice(0,180)+' '+path.replace(/[\/_-]+/gu,' ');
  const score=wishWords.test(text)||wishWords.test(path)?3:goodsWords.test(text)?2:helpWords.test(text)?1:0;
  if(score&&(found.get(href)||0)<score)found.set(href,score);
 }
 return [...found].sort((a,b)=>b[1]-a[1]).slice(0,limit).map(([href])=>href);
}

const DAY=86400000;
/** A page without lists rests for 30 days, an unreadable page for 14 days. Anything else is read again. */
export function restingSource(memory,now=Date.now()) {
 const age=now-Date.parse(memory?.checked_at||'');
 if(!Number.isFinite(age)||age<0)return false;
 return memory.outcome==='empty'||memory.outcome==='known'?age<30*DAY:memory.outcome==='failed'?age<14*DAY:false;
}

const organisationWords=words('e\\.\\s?V\\.?|gGmbH|gUG|Stiftung|Tierheim|Tierschutz(?:verein)?|Tierhilfe|Förderverein|Feuerwehr|Kindergarten|Kita|Grundschule|Gymnasium|Verein|registered[\\s]*charity|charitable[\\s]*(?:trust|organi[sz]ation)|501\\(?c\\)?\\(?3\\)?|non-?profit|foundation|humane[\\s]*society|animal[\\s]*(?:shelter|rescue)|schools?|PT[OA]|protectora|santuario|church|association|ONLUS|ONG|NGO|NPO法人|stichting|vereniging|fundación|fondazione|associazione|asociación|associação|refuge|stowarzyszenie|fundacja');
const personWords=words('meine[nr]?[\\s]+(?:amazon[\\s-]*)?(?:wunschliste|wunschzettel)|my[\\s]+(?:amazon[\\s]*)?wish[\\s]*list|ma[\\s]+(?:liste|wishlist)|mi[\\s]+(?:lista|wishlist)|(?:la[\\s]+)?mia[\\s]+(?:lista|wishlist)|minha[\\s]+(?:lista|wishlist)|mijn[\\s]+(?:verlanglijst|wishlist)');
export const namedOrganisation=name=>organisationWords.test(name);
export const inferOwnerType=(name,evidence='',description='')=>organisationWords.test(name)?'organization'
 :personWords.test(evidence)?'person':organisationWords.test(description)?'organization':'unknown';

const cityWord="[\\p{Lu}][\\p{L}.'’-]+(?:[ \\/-](?:(?:am|an der|im|in der|ob der|bei|sur|les|la|le|de|del|di|upon|on|the)[ -])?[\\p{Lu}][\\p{L}.'’-]+){0,3}";
const postal={
 DE:'\\d{5}',FR:'\\d{5}',IT:'\\d{5}',ES:'\\d{5}',FI:'\\d{5}',AT:'\\d{4}',CH:'\\d{4}',LI:'\\d{4}',LU:'(?:L-)?\\d{4}',BE:'\\d{4}',DK:'\\d{4}',NO:'\\d{4}',HU:'\\d{4}',
 NL:'\\d{4} ?[A-Z]{2}',PL:'\\d{2}-\\d{3}',SE:'\\d{3} ?\\d{2}',CZ:'\\d{3} ?\\d{2}',PT:'\\d{4}-\\d{3}',
};
const trimCity=value=>value.replace(/^.*\b(?:Ave(?:nue)?|St(?:reet)?|R(?:oa)?d|Blvd|Dr(?:ive)?|Lane|Ln|Way|Hwy|Suite|Floor)\b\.?\s*(?=\p{Lu})/u,'').replace(/\s+(?:Telefon|Tel|Fon|Phone|E-Mail|Email|Mail|Mobil|Fax|Deutschland|Germany|Österreich|Austria|Schweiz|Switzerland|France|Italia|España|Vertreten|Vorstand|Registergericht|Kontakt)\b.*$/iu,'').replace(/[.,;:\s-]+$/u,'').slice(0,80);
/** Who runs the page: prefers the title part that matches the domain over headings such as "Our wish list". */
export function pageOwner(title,heading,base) {
 const host=new URL(base).hostname.replace(/^www\./u,'');
 const plain=value=>String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/ß/gu,'ss').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const site=plain(host).replaceAll(' ','');
 const clean=value=>String(value||'').replace(/\s+/gu,' ').trim();
 const generic=value=>wishWords.test(value)||/^(?:home|start(?:seite)?|welcome|willkommen|inicio|accueil|geschenke|gifts?|kontakt|contact|news|aktuelles|spenden|donate)$/iu.test(plain(value));
 const parts=[clean(heading),...clean(title).split(/\s+[|–—»·:-]\s+|\s*[|»]\s*/u).map(clean)].filter(value=>value&&value.length<=120&&!generic(value));
 const fit=value=>plain(value).split(' ').filter(word=>word.length>3&&site.includes(word)).reduce((sum,word)=>sum+word.length,0);
 const best=parts.map((value,index)=>({value,index,score:fit(value)})).sort((a,b)=>b.score-a.score||a.index-b.index)[0];
 return best?.value||host;
}
/** Town and postcode from an address block or imprint. Never used for private persons. */
export function addressLocation(text,country) {
 const value=String(text||'').replace(/[ \t\u00a0]+/gu,' ');
 if(postal[country]){
  const match=new RegExp('(?<![\\p{L}\\p{N}])(?:(?:D|A|CH|F|I|B|DK|N|S)-)?('+postal[country]+')[ ,]+('+cityWord+')','u').exec(value);
  return match?{postcode:match[1].replace(/^L-/u,''),city:trimCity(match[2])}:null;
 }
 if(!country){
  for(const guess of ['US','GB']){const found=addressLocation(value,guess);if(found)return {...found,country:guess};}
  return null;
 }
 if(country==='US'){
  const match=new RegExp('('+cityWord+'), ?[A-Z]{2},? (\\d{5})(?:-\\d{4})?(?!\\d)','u').exec(value);
  return match?{postcode:match[2],city:trimCity(match[1])}:null;
 }
 if(country==='GB'){
  const match=new RegExp('('+cityWord+')[,\\n ]+([A-Z]{1,2}\\d[A-Z\\d]? ?\\d[A-Z]{2})(?![A-Z\\d])','u').exec(value);
  return match?{postcode:match[2],city:trimCity(match[1])}:null;
 }
 return null;
}
export const imprintLink=words('impressum|imprint|legal[\\s_-]*notice|mentions[\\s_-]*légales|mentions[\\s_-]*legales|aviso[\\s_-]*legal|note[\\s_-]*legali|contact(?:[\\s_-]*us)?|kontakt|contacto|contatti|contato');

/** Order of review only. Every criterion is about verifiability; none about topic, language or owner type. */
export function fundScore(candidate) {
 const details=candidate.finder_details||{},review=candidate.finder_review||{};
 const type=['person','organization'].includes(candidate.type)?candidate.type:'';
 const checks={
  reachable:details.health==='public'?30:0,
  identity:review.profileConfirmed||details.identity||review.homepage||details.homepage?20:0,
  country:String(candidate.country||'').trim()?15:0,
  // Persons are not asked for a town: publishing one could expose a home address.
  place:type==='person'||review.city||details.city?10:0,
  type:type?10:0,
  image:review.image||candidate.logo_url||details.imageOptions?.length?5:0,
  description:review.description||details.description?5:0,
  evidence:wishWords.test(details.evidence||'')?5:0,
 };
 const score=details.health==='unavailable'?0:Object.values(checks).reduce((sum,value)=>sum+value,0);
 return {score,level:score>=70?'high':score>=40?'medium':'low',missing:Object.keys(checks).filter(key=>!checks[key])};
}
export const byScore=rows=>rows.map(row=>({row,score:fundScore(row).score}))
 .sort((a,b)=>b.score-a.score||String(b.row.found_at).localeCompare(String(a.row.found_at))||String(a.row.id).localeCompare(String(b.row.id))).map(x=>x.row);

const nameKey=value=>String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/(?<![\p{L}])(?:e\.? ?v\.?|ggmbh|gmbh|inc|ltd|llc)(?![\p{L}])/gu,' ').replace(/[^\p{L}\p{N}]+/gu,'');
/** Same name, or several lists from one page under one name. Reported only, never removed automatically. */
export function duplicateGroups(rows) {
 const groups=new Map();
 for(const row of rows){
  const key=nameKey(row.name);if(key.length<5)continue;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(row);
 }
 return [...groups.values()].filter(group=>group.length>1).sort((a,b)=>b.length-a.length);
}

export function isoWeek(date=new Date()) {
 const day=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate()));
 day.setUTCDate(day.getUTCDate()+4-(day.getUTCDay()||7));
 const week=Math.ceil(((day-Date.UTC(day.getUTCFullYear(),0,1))/DAY+1)/7);
 return {label:day.getUTCFullYear()+'-W'+String(week).padStart(2,'0'),index:Math.floor((day.getTime()/DAY-3)/7)};
}
