import {parseHTML} from 'linkedom';

// An explicit public pair is counted only if both documents declare the same
// reciprocal language URLs and the correct self-canonical URL.
export function verifiedPublicPair(de,en,{has,read,origin='https://toolya.app'}){
 if(!has(de)||!has(en))return false;
 const urls={de:origin+'/'+de.replace(/index\.html$/,''),en:origin+'/'+en.replace(/index\.html$/,'')};
 for(const [locale,file] of [['de',de],['en',en]]){
  const document=parseHTML(read(file)).document;
  if(document.documentElement?.lang!==locale)return false;
  const canonical=[...document.head.querySelectorAll('link[rel="canonical"]')];
  if(canonical.length!==1||canonical[0].getAttribute('href')!==urls[locale])return false;
  for(const lang of ['de','en']){
   const matches=[...document.head.querySelectorAll('link[rel="alternate"][hreflang="'+lang+'"]')];
   if(matches.length!==1||matches[0].getAttribute('href')!==urls[lang])return false;
  }
 }
 return true;
}
