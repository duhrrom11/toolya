export const AMAZON=/^(www\.)?amazon\.(de|com|co\.uk|fr|it|es|nl|pl|se|com\.be|co\.jp|ca|com\.au|ie|in|sg|com\.br|com\.mx|com\.tr|ae|sa|eg|co\.za)$/i;
// Share links come as http, smile.amazon, with a language prefix, as /wishlist/ID or with a trailing /ref=... marker.
export const upgradeAmazon=value=>String(value||'').replace(/^http:\/\/((?:(?:www|smile)\.)?amazon\.[a-z.]+|amzn\.(?:to|eu|asia)|a\.co)(?=[/?#]|$)/i,'https://$1').replace(/^https:\/\/smile\.amazon\./i,'https://www.amazon.');
export function canonicalList(value){
 try{
  const u=new URL(String(value).replace(/^https:\/\/smile\.amazon\./i,'https://www.amazon.'));
  if(u.protocol!=='https:'||u.username||u.password||u.port||!AMAZON.test(u.hostname))return null;
  const path=u.pathname.replace(/^\/-\/[a-z]{2}(?:_[a-z]{2})?(?=\/)/i,'');
  const m=path.match(/^\/(?:hz\/wishlist\/ls|gp\/registry\/wishlist|registry\/wishlist)\/([a-z0-9]+)(?:\/(?:ref=[^/]*)?)?$/i)||path.match(/^\/(?:gp\/)?wishlist\/(?:ls\/)?([a-z0-9]{10,16})(?:\/(?:ref=[^/]*)?)?$/i);
  if(!m)return null;
  return {key:m[1].toUpperCase(),url:`https://${u.hostname.replace(/^www\./,'www.')}/hz/wishlist/ls/${m[1].toUpperCase()}?tag=duhrrom-21`};
 }catch{return null}
}
export function publicUrl(value){try{const u=new URL(value);const h=u.hostname.toLowerCase();if(u.protocol!=='https:'||u.username||u.password||u.port||h.includes(':')||/^\d+(\.\d+){3}$/.test(h)||!h.includes('.')||/\.(local|internal|localhost|test|invalid)$/.test(h)||h==='localhost')return null;u.hash='';return u.href}catch{return null}}
// Use only a source website's favicon, never scrape a logo or a third-party image.
export function sourceFavicon(value,href=''){
 const source=publicUrl(value);if(!source)return '';
 const origin=new URL(source).origin;
 if(href){
  try{
   const icon=new URL(href,source);
   if(icon.origin===origin&&publicUrl(icon.href))return icon.href;
  }catch{}
 }
 return origin+'/favicon.ico';
}
export function candidate(row){const list=canonicalList(row.wishlist_url);const name=String(row.name||'').trim().slice(0,160);if(!list||!name)throw Error('Name oder Wunschlistenlink fehlt oder ist ungültig.');const source=publicUrl(row.source_url||'');if(!source||AMAZON.test(new URL(source).hostname))throw Error('Bitte eine öffentliche Quellseite außerhalb Amazons angeben.');return {list_key:list.key,wishlist_url:list.url,name,type:['person','organization'].includes(row.type)?row.type:'unknown',source_url:source,logo_url:sourceFavicon(source,row.favicon_url||''),email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email||'')?row.email.slice(0,254):'',country:String(row.country||'').trim().replace(/\s+/g,' ').slice(0,80)}}
export function csv(rows){const fields=['name','type','logo_url','wishlist_url','email','source_url','country','found_at','status'];return '\ufeff'+[fields.join(';'),...rows.map(r=>fields.map(k=>'"'+String(r[k]??'').replace(/^(?:[\t\r\n]|[\s\uFEFF]*[=+@\-＝＋－＠])/,"'$&").replaceAll('"','""')+'"').join(';'))].join('\r\n')}
export function parseCsv(s){s=s.replace(/^\ufeff/,'');const sep=s.split(/\r?\n/)[0].includes(';')?';':',';const rows=[];let row=[],field='',quoted=false;for(let i=0;i<s.length;i++){const c=s[i];if(c==='"'){if(quoted&&s[i+1]==='"'){field+='"';i++}else quoted=!quoted}else if(c===sep&&!quoted){row.push(field);field=''}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&s[i+1]==='\n')i++;row.push(field);if(row.some(Boolean))rows.push(row);row=[];field=''}else field+=c}if(quoted)throw Error('CSV-Anführungszeichen nicht geschlossen.');row.push(field);if(row.some(Boolean))rows.push(row);const fields=rows.shift()||[];return rows.map(r=>Object.fromEntries(fields.map((k,i)=>[k.trim(),r[i]||''])))}
export function robotsAllowed(body,path){
 const groups=[];let group={agents:[],rules:[]};
 for(const raw of body.split(/\r?\n/)){const m=raw.split('#')[0].trim().match(/^([^:]+):\s*(.*)$/);if(!m)continue;const k=m[1].toLowerCase(),v=m[2].trim();if(k==='user-agent'){if(group.rules.length){groups.push(group);group={agents:[],rules:[]}}group.agents.push(v.toLowerCase())}else if((k==='allow'||k==='disallow')&&group.agents.length)group.rules.push({path:v,allow:k==='allow'})}groups.push(group);
 const specific=groups.filter(g=>g.agents.some(a=>a!=='*'&&'toolyawishlistfinder'.startsWith(a)));
 const relevant=specific.length?specific:groups.filter(g=>g.agents.includes('*'));
 const rules=relevant.flatMap(g=>g.rules).filter(r=>r.path&&new RegExp('^'+r.path.replace(/\$$/,'').replace(/[.+?^${}()|[\]\\]/g,'\\$&').replaceAll('*','.*')+(r.path.endsWith('$')?'$':'')).test(path)).sort((a,b)=>b.path.replaceAll('*','').length-a.path.replaceAll('*','').length||Number(b.allow)-Number(a.allow));
 return !rules.length||rules[0].allow;
}
