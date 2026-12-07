import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {generatedAppSourceEntries,validateGeneratedAppBundle} from '../../shared/toolya/i18n/generated-app-contract.mjs';
const source=generatedAppSourceEntries();
const hash=createHash('sha256').update(JSON.stringify(source)).digest('hex');
const bundle=()=>({schema:1,locale:'fr',sourceSha256:hash,complete:true,semanticReview:true,privacyReview:true,mobileReview:true,
 entries:source.map((r,i)=>({...r,output:'Synthetic candidate '+i,model:'fixture',revision:'a'.repeat(40)}))});
test('offline app inventory contains only existing explicitly allowed source keys',()=>{
 assert.equal(source.length,177);
 for(const label of ["Direkt zum Inhalt","Alle Tools","Mein Dashboard","Einstellungen","Anleitung zum Toolya-Dashboard","DEIN ALLTAG · DEIN ÜBERBLICK","Zuletzt verwendet","Tools entdecken"])assert.equal(source.filter(r=>r.namespace==='dashboard'&&r.key===label).length,1,label);
 for(const label of ["Erntegewicht (g)","Foto auswählen","Tagebuchnotiz"])assert.equal(source.filter(r=>r.namespace==='tool_plants'&&r.source===label).length,1,label);
 assert(!source.some(r=>r.namespace==='tool_baking'&&['Faktor','So voll wird die Form:'].includes(r.source)), 'excluded calculated-result labels must not enter the candidate inventory');
 assert.equal(new Set(source.map(r=>JSON.stringify([r.namespace,r.key]))).size,source.length);
 assert(source.every(r=>(/^(?:marketing|dashboard|tool_(?:baking|budget|car|estate|housemates|loans|meters|moving|parking|pet-health|plants|wishes))$/.test(r.namespace))&&r.source===r.key&&r.referenceEn));
 assert(!source.some(r=>/passwort|nachlass|geheim|konto|privat|zahlung|gesundheit/i.test(r.source)));
});
test('complete reviewed bundle maps to existing i18next namespace and exact source keys',()=>{
 const b=bundle(),resources=validateGeneratedAppBundle(b,hash);
 assert(resources);
 for(const row of b.entries)assert.equal(resources[row.namespace][row.key],row.output);
 assert.equal(resources.dashboard['Private user note'],undefined);
});
test('generated candidate cannot bypass review, provenance, scope or completeness',()=>{
 for(const field of ['complete','semanticReview','privacyReview','mobileReview'])assert.equal(validateGeneratedAppBundle({...bundle(),[field]:false},hash),null);
 assert.equal(validateGeneratedAppBundle(bundle(),'b'.repeat(64)),null);
 const mutate=fn=>{const b=bundle();fn(b.entries);assert.equal(validateGeneratedAppBundle(b,hash),null)};
 mutate(r=>r.pop());
 mutate(r=>r.push({...r[0]}));
 mutate(r=>r[0].key='Private user note');
 mutate(r=>r[0].namespace='account');
 mutate(r=>r[0].source='changed source');
 mutate(r=>r[0].output='<script>bad</script>');
 mutate(r=>r[0].output='{{private}}');
 mutate(r=>r[0].output=r[0].source);
 mutate(r=>r[0].revision='unversioned');
});
