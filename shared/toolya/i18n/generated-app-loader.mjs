/** Load only hash-bound, explicitly reviewed app resources into the existing
 * i18next instance. No automatic language activation or persistence.
 * No account data, runtime translation provider or DOM access.
 */
import {generatedAppSourceEntries,validateGeneratedAppBundle,GENERATED_APP_LOCALES} from './generated-app-contract.mjs';
import {GENERATED_APP_RELEASES} from './generated-app-releases.mjs';
const hashPattern=/^[a-f0-9]{64}$/;
const loaded=new WeakMap();
const encoder=new TextEncoder();
async function sha256(bytes,crypto){
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
export function generatedAppRelease(locale,manifest=GENERATED_APP_RELEASES){
 if(!GENERATED_APP_LOCALES.includes(locale)||!Array.isArray(manifest))return null;
 const matches=manifest.filter(r=>r?.locale===locale);
 if(matches.length!==1)return null;
 const record=matches[0];
 return record.approved===true&&hashPattern.test(record.sourceSha256||'')&&hashPattern.test(record.outputSha256||'')?record:null;
}
/** Pure verification boundary: caller supplies bytes and the trusted record. */
export async function verifyGeneratedAppBytes(bytes,record,crypto=globalThis.crypto){
 try{
  if(!(bytes instanceof Uint8Array)||bytes.byteLength>256000||!record||!crypto?.subtle)return null;
  if(!generatedAppRelease(record.locale,[record]))return null;
  const sourceHash=await sha256(encoder.encode(JSON.stringify(generatedAppSourceEntries())),crypto);
  if(sourceHash!==record.sourceSha256||await sha256(bytes,crypto)!==record.outputSha256)return null;
  const bundle=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(bundle.locale!==record.locale||bundle.entries?.some(r=>r.structuralValid!==true))return null;
  return validateGeneratedAppBundle(bundle,sourceHash);
 }catch{return null;}
}
/** Explicitly opt in only at an app-owned rendering call site after verification.
 * Kept separate from normal DE/EN initialization; no fetching for absent releases.
 */
export async function loadGeneratedAppResources(instance,locale,{
 manifest=GENERATED_APP_RELEASES,fetcher=globalThis.fetch,crypto=globalThis.crypto
}={}){
 const record=generatedAppRelease(locale,manifest);
 if(!record||!instance?.isInitialized||typeof instance.addResourceBundle!=='function'||typeof fetcher!=='function')return false;
 let state=loaded.get(instance);
 if(state?.get(locale)?.hash===record.outputSha256)return true;
 try{
  // Fixed path; no query parameters, referrer, credentials or arbitrary URL input.
  const url=new URL('./generated-app/'+locale+'.json',import.meta.url);
  const response=await fetcher(url,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-cache'});
  if(!response.ok)return false;
  const announced=Number(response.headers?.get('content-length'));
  if(announced>256000)return false;
  const bytes=new Uint8Array(await response.arrayBuffer());
  const resources=await verifyGeneratedAppBytes(bytes,record,crypto);
  if(!resources)return false;
  for(const [namespace,entries] of Object.entries(resources))instance.addResourceBundle(locale,namespace,entries,true,true);
  if(!state){state=new Map();loaded.set(instance,state);}
  state.set(locale,{hash:record.outputSha256,resources});
  return true;
 }catch{return false;}
}
/** Only explicit, app-owned exact keys can be looked up through this boundary.
 * Return null for unregistered/unknown entries; never translate arbitrary text.
 * Existing i18next resources remain the single runtime catalogue.
 */
export function generatedAppExact(instance,locale,namespace,key){
 const entries=loaded.get(instance)?.get(locale)?.resources?.[namespace];
 if(!entries||typeof key!=='string'||!Object.hasOwn(entries,key))return null;
 const value=instance.getResource?.(locale,namespace,key,{keySeparator:false});
 return value===entries[key]?value:null;
}
