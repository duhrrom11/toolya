import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {generatedAppSourceEntries} from '../../shared/toolya/i18n/generated-app-contract.mjs';
import {generatedAppRelease,verifyGeneratedAppBytes,loadGeneratedAppResources,generatedAppExact} from '../../shared/toolya/i18n/generated-app-loader.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const rows=generatedAppSourceEntries();
const sourceSha256=hash(JSON.stringify(rows));
const bundle=()=>({schema:1,locale:'fr',sourceSha256,complete:true,semanticReview:true,privacyReview:true,mobileReview:true,
 entries:rows.map((r,i)=>({...r,output:'Synthetic candidate '+i,model:'fixture',revision:'a'.repeat(40),structuralValid:true}))});
const fixture=(b=bundle())=>{
 const bytes=new TextEncoder().encode(JSON.stringify(b));
 return {bytes,record:{locale:'fr',sourceSha256,outputSha256:hash(bytes),approved:true}};
};
function instance(){
 const resources=new Map();
 return {isInitialized:true,addResourceBundle(l,n,r){resources.set(l+'|'+n,r);},
 getResource(l,n,k){return resources.get(l+'|'+n)?.[k];},resources};
}
test('empty release manifest leaves existing application untouched, no request',async()=>{
 const i=instance();
 assert.equal(generatedAppRelease('fr'),null);
 assert.equal(await loadGeneratedAppResources(i,'fr',{fetcher:()=>{throw Error('Unexpected fetch')}}),false);
 assert.equal(i.resources.size,0);
 assert.equal(generatedAppExact(i,'fr','marketing','Alle Tools'),null);
});
test('byte and current source hashes plus exact review contract required',async()=>{
 const {bytes,record}=fixture();
 assert(await verifyGeneratedAppBytes(bytes,record,webcrypto));
 assert.equal(await verifyGeneratedAppBytes(bytes,{...record,outputSha256:'0'.repeat(64)},webcrypto),null);
 assert.equal(await verifyGeneratedAppBytes(bytes,{...record,sourceSha256:'0'.repeat(64)},webcrypto),null);
 for(const field of ['semanticReview','privacyReview','mobileReview','complete']){
  const b=bundle();b[field]=false;const f=fixture(b);
  assert.equal(await verifyGeneratedAppBytes(f.bytes,f.record,webcrypto),null);
 }
 const b=bundle();b.entries[0].structuralValid=false;const f=fixture(b);
 assert.equal(await verifyGeneratedAppBytes(f.bytes,f.record,webcrypto),null);
 assert.equal(generatedAppRelease('fr',[record,record]),null);
});
test('approved synthetic fixture registers once in existing instance, no private scope or URL forwarding',async()=>{
 const i=instance(),{bytes,record}=fixture();let calls=0;
 const options={manifest:[record],crypto:webcrypto,fetcher:async(url,opts)=>{
  calls++;
  assert(url.pathname.endsWith('/generated-app/fr.json')&&!url.search&&!url.hash);
  assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert.equal(opts.referrerPolicy,'no-referrer');
  return {ok:true,headers:new Headers(),arrayBuffer:async()=>bytes.buffer};
 }};
 assert(await loadGeneratedAppResources(i,'fr',options));
 assert(await loadGeneratedAppResources(i,'fr',options));
 assert.equal(calls,1);
 assert.equal(generatedAppExact(i,'fr','marketing','Alle Tools'),'Synthetic candidate 0');
 assert.equal(generatedAppExact(i,'fr','account','Alle Tools'),null);
 assert.equal(generatedAppExact(i,'fr','marketing','Private user note'),null);
 assert.equal(await loadGeneratedAppResources(i,'es',options),false);
 assert.equal(calls,1);
});
test('network or malformed bundle fails closed without registration',async()=>{
 const i=instance(),{record}=fixture();
 assert.equal(await loadGeneratedAppResources(i,'fr',{manifest:[record],crypto:webcrypto,fetcher:async()=>{throw Error('offline')}}),false);
 assert.equal(await loadGeneratedAppResources(i,'fr',{manifest:[record],crypto:webcrypto,fetcher:async()=>({ok:true,headers:new Headers(),arrayBuffer:async()=>new Uint8Array([0]).buffer})}),false);
 assert.equal(i.resources.size,0);
});
