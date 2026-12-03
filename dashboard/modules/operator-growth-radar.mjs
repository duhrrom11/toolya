// Read-only private research report. No API credentials, posting or profile collection.
import {isoDay} from './operator-social-analytics.mjs';
export const GROWTH_FORMAT='toolya-growth-feed-v1';
export const GROWTH_TOOLS=Object.freeze({
 wishes:['Wunschlisten','Wishlists'],budget:['Haushaltsbuch','Budget tracker'],housemates:['WG-Organisator','Roommate organizer'],moving:['Umzugskisten','Moving boxes'],estate:['Digitaler Nachlass','Digital estate'],car:['Autokosten','Car expenses'],'pet-health':['Tiergesundheit','Pet records'],parking:['Parkplatz-Merker','Parking spot'],loans:['Verliehene Dinge','Lent items'],plants:['Pflanzenpflege','Plant care'],meters:['Zählerstände','Meter readings'],baking:['Backform-Rechner','Cake pan calculator']
});
export const GROWTH_SOURCES=Object.freeze({
 web:['Öffentliche Websuche','Public web search'],reddit:['Reddit (öffentliche Suchtreffer, keine API)','Reddit (public search results, no API)'],bluesky:['Bluesky','Bluesky'],stackexchange:['Stack Exchange','Stack Exchange'],alerts:['Google Alerts','Google Alerts'],rss:['Freigegebene RSS-Feeds','Permitted RSS feeds'],seo:['Vorhandene SEO-Berichte','Existing SEO reports'],owned_social:['Eigene Social-Media-Kommentare','Owned social media comments'],threads:['Threads','Threads'],tiktok:['TikTok','TikTok'],pinterest:['Pinterest','Pinterest'],x:['X','X']
});
const statuses=['checked','partial','unavailable','approval_required','not_checked'];
const kinds=['question','content','feedback','competition','brand','partnership','seo'];
const priorities=['high','normal','low'];
const string=(v,n)=>{if(typeof v!=='string'||!v.trim()||v.length>n||/[\u0000-\u001f\u007f]/.test(v))throw Error('Invalid growth text');return v.trim();};
const enumValue=(v,allowed)=>{if(!allowed.includes(v))throw Error('Invalid growth enum');return v;};
const dateTime=v=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v)||!isoDay(v.slice(0,10))||!Number.isFinite(Date.parse(v)))throw Error('Invalid growth timestamp');const n=new Date(v).toISOString();if(n.slice(0,19)!==v.slice(0,19))throw Error('Invalid growth timestamp');return n;};
const list=(v,n)=>{if(!Array.isArray(v)||v.length>n)throw Error('Invalid growth list');return v;};
// Only canonical public content references. Never accept credentials, arbitrary query
// strings, fragment identifiers, internal addresses or unknown source/host pairs.
function sourceUrl(source,value){
 const u=new URL(string(value,512));
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)throw Error('Invalid growth URL');
 const h=u.hostname,p=u.pathname;
 const ytWatch=(h==='www.youtube.com'||h==='youtube.com')&&p==='/watch'&&/^[A-Za-z0-9_-]{11}$/.test(u.searchParams.get('v')||'')&&[...u.searchParams.keys()].length===1;
 if(u.search&&!ytWatch)throw Error('Invalid growth URL query');
 const reddit=(h==='www.reddit.com'||h==='reddit.com')&&/^\/r\/[A-Za-z0-9_]+\/comments\/[a-z0-9]+(?:\/[a-z0-9_-]+)?\/?$/.test(p);
 const bsky=h==='bsky.app'&&/^\/profile\/[A-Za-z0-9.:-]+\/post\/[A-Za-z0-9]+\/?$/.test(p);
 const stack=/^(?:cooking|gardening|pets|money|mechanics|diy|lifehacks)\.stackexchange\.com$/.test(h)&&/^\/questions\/\d+(?:\/[a-z0-9-]+)?\/?$/.test(p);
 const own=(h==='www.youtube.com'||h==='youtube.com'||h==='www.instagram.com'||h==='www.facebook.com'||h==='www.threads.com'||h==='threads.net'||h==='www.tiktok.com'||h==='www.pinterest.com')&&p.length>1;
 const site=h==='toolya.app'&&(Object.keys(GROWTH_TOOLS).some(k=>p==='/tools/'+k||p==='/tools/'+k+'/')||p==='/');
 const publicForum=(['www.gutefrage.net','gutefrage.net','www.quora.com','quora.com','www.baking-forums.com','www.houseplantforum.com','www.gardenweb.com','www.houzz.com'].includes(h)&&p.length>1);
 const allowed=source==='reddit'?reddit:source==='bluesky'?bsky:source==='stackexchange'?stack:source==='owned_social'||source==='threads'||source==='tiktok'||source==='pinterest'?own||bsky:source==='seo'?site:source==='web'||source==='alerts'||source==='rss'?reddit||bsky||stack||own||site||publicForum:false;
 if(!allowed)throw Error('Unapproved growth URL');
 // Deduplicate Reddit and Stack Exchange links irrespective of title slug.
 if(reddit)return 'https://www.reddit.com'+p.match(/^\/r\/[A-Za-z0-9_]+\/comments\/[a-z0-9]+/)[0]+'/';
 if(stack)return 'https://'+h+p.match(/^\/questions\/\d+/)[0]+'/';
 if(ytWatch)return 'https://www.youtube.com/watch?v='+u.searchParams.get('v');
 if(site)return u.origin+(p==='/'?'/':p.replace(/\/$/,'')+'/');
 return u.origin+p.replace(/\/$/,'');
}
export function validateGrowthFeed(v){
 if(!v||v.format!==GROWTH_FORMAT)throw Error('Invalid growth feed');
 const generatedAt=dateTime(v.generatedAt),now=Date.parse(generatedAt);
 const sources=list(v.sources,12).map(s=>({source:enumValue(s?.source,Object.keys(GROWTH_SOURCES)),status:enumValue(s.status,statuses),note:string(s.note,240)}));
 const sourceMap=new Map(sources.map(s=>[s.source,s.status]));
 if(sourceMap.size!==sources.length||sources.length!==Object.keys(GROWTH_SOURCES).length)throw Error('Missing or duplicate growth sources');
 const items=list(v.items,15).map(i=>{
  const source=enumValue(i?.source,Object.keys(GROWTH_SOURCES));
  if(!['checked','partial'].includes(sourceMap.get(source)))throw Error('Unconfirmed growth source');
  const observedAt=dateTime(i.observedAt);
  if(Date.parse(observedAt)>now||now-Date.parse(observedAt)>7*86400000)throw Error('Invalid growth observation');
  const publishedDate=i.publishedDate===null?null:isoDay(i.publishedDate);
  if(i.publishedDate!==null&&(!publishedDate||publishedDate>observedAt.slice(0,10)))throw Error('Invalid growth publication date');
  const tool=enumValue(i.tool,Object.keys(GROWTH_TOOLS)),kind=enumValue(i.kind,kinds),priority=enumValue(i.priority,priorities);
  // Only paraphrased, non-personal topic summaries and internal actions.
  const draft=i.draft==null?null:string(i.draft,1000);
  if(draft&&(kind!=='question'||/https?:\/\/|www\.|toolya\.app/i.test(draft)))throw Error('Only link-free question drafts are permitted');
  return {source,url:sourceUrl(source,i.url),observedAt,publishedDate,tool,kind,priority,title:string(i.title,160),reason:string(i.reason,400),next:string(i.next,400),draft};
 });
 if(new Set(items.map(i=>i.url)).size!==items.length)throw Error('Duplicate growth item');
 return {format:GROWTH_FORMAT,generatedAt,sources,items};
}
export function growthReport(feed,en=false,now=new Date()){
 const t=(de,english)=>en?english:de;
 if(!feed)return {paragraphs:[t('Der Growth Radar sammelt öffentliche, thematisch passende Hinweise für die zwölf Toolya-Werkzeuge. Ein bestätigter Recherchebericht liegt noch nicht vor.','Growth Radar collects relevant public opportunities for all twelve Toolya tools. No confirmed research report is available yet.')],attention:[t('Fehlende Daten bedeuten nicht, dass es keine Chancen gibt.','Missing data does not mean there are no opportunities.')],next:t('Lade den gespeicherten Bericht erneut, sobald die Recherche abgeschlossen ist.','Reload the saved report once research has finished.')};
 const checked=feed.sources.filter(s=>s.status==='checked'||s.status==='partial').length;
 const questions=feed.items.filter(i=>i.kind==='question').length,high=feed.items.filter(i=>i.priority==='high').length;
 const date=new Date(feed.generatedAt).toLocaleString(en?'en-GB':'de-DE',{timeZone:'Europe/Berlin'});
 const paragraphs=[t('Im Recherchebericht vom '+date+' wurden '+checked+' von '+feed.sources.length+' Quellen vollständig oder teilweise geprüft. Es gibt '+feed.items.length+' ausgewählte Hinweise, darunter '+questions+' Fragen und '+high+' mit hoher Priorität.','In the research report dated '+date+', '+checked+' of '+feed.sources.length+' sources were checked fully or partially. There are '+feed.items.length+' selected opportunities, including '+questions+' questions and '+high+' high-priority items.')];
 const top=feed.items.find(i=>i.priority==='high')||feed.items[0];if(top)paragraphs.push(t('Ein sinnvoller Ansatz: ','One useful opportunity: ')+top.title+' · '+top.reason);
 const attention=[];if(checked<feed.sources.length)attention.push(t('Nicht alle Quellen sind verfügbar. Die Zahl der Hinweise ist keine vollständige Marktübersicht.','Not all sources are available. Opportunity counts are not a complete market overview.'));
 if(now.getTime()-Date.parse(feed.generatedAt)>36*3600000||Date.parse(feed.generatedAt)>now.getTime()+300000)attention.push(t('Der Bericht ist veraltet oder sein Zeitstempel liegt in der Zukunft.','The report is stale or its timestamp is in the future.'));
 return {paragraphs,attention,next:top?top.next:t('Prüfe beim nächsten Bericht neue Chancen; keine Kommentare automatisch veröffentlichen.','Review new opportunities in the next report; do not automatically publish comments.')};
}
export function renderGrowthRadar({active,growth,growthStatus,en,card,el,note,link,button,onReload,busy}){
 if(active!=='growth')return;
 const t=(de,english)=>en?english:de;
 const c=card(t('Recherchetreffer und Quellen','Research opportunities and sources'));
 note(c,t('Nur Recherche. Keine automatischen Kommentare, Nachrichten oder Veröffentlichungen. Links öffnen das Original; prüfe Regeln und Aktualität vor jeder Reaktion.','Research only. No automatic comments, messages or publishing. Links open the original; check rules and freshness before responding.'));
 const b=button(t('Gespeicherten Growth-Bericht laden','Load saved growth report'),onReload);b.disabled=busy;c.append(b);
 if(!growth){note(c,growthStatus||t('Noch kein gespeicherter Growth-Bericht.','No saved growth report yet.'));return;}
 const labels={checked:t('Geprüft','Checked'),partial:t('Teilweise geprüft','Partially checked'),unavailable:t('Nicht verfügbar','Unavailable'),approval_required:t('Genehmigung erforderlich','Approval required'),not_checked:t('Nicht geprüft','Not checked')};
 const rank={high:0,normal:1,low:2};
 for(const item of [...growth.items].sort((a,b)=>rank[a.priority]-rank[b.priority])){
  const d=el('details','operator-details');d.append(el('summary','',item.title+' · '+GROWTH_TOOLS[item.tool][en?1:0]));
  note(d,GROWTH_SOURCES[item.source][en?1:0]+' · '+item.priority+' · '+(item.publishedDate||t('Veröffentlichungsdatum unbekannt','Publication date unknown')));
  note(d,item.reason);note(d,t('Nächster Schritt: ','Next step: ')+item.next);
  if(item.draft){note(d,t('Antwortentwurf (nur manuell nach Regelprüfung)','Reply draft (manual only after checking rules)'));const draft=el('textarea','operator-input');draft.rows=5;draft.readOnly=true;draft.value=item.draft;draft.setAttribute('aria-label',t('Englischer Antwortentwurf','English reply draft'));d.append(draft,button(t('Entwurf markieren','Select draft'),()=>{draft.focus();draft.select();}));}
  d.append(link(t('Original öffnen','Open original'),item.url),link(t('Passendes Tool öffnen','Open matching tool'),'/tools/'+item.tool+'/'));c.append(d);
 }
 if(!growth.items.length)note(c,t('Keine geeigneten Hinweise im geprüften Ausschnitt.','No suitable opportunities in the checked sample.'));
 const sources=el('details','operator-details');sources.append(el('summary','',t('Quellen und Einschränkungen','Sources and limitations')));
 for(const s of growth.sources)note(sources,GROWTH_SOURCES[s.source][en?1:0]+' · '+labels[s.status]+' · '+s.note);
 c.append(sources);
}
