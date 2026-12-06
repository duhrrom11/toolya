/** Read-only source coverage report. Static authored text is a candidate,
 * not a confirmed runtime translation gap; private runtime values never read.
 */
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {generatedToolBindings,generatedToolDynamicEntries} from '../../shared/toolya/i18n/generated-tool-sources.mjs';
import {I18N_LEGACY_TOOL_CATALOGUES as legacy} from '../../shared/toolya/i18n/interface.mjs';
import {LEGACY_I18NEXT_RESOURCES as resources} from '../../shared/toolya/i18n/i18next-legacy-resources.mjs';
const root=new URL('../../',import.meta.url);
const config=JSON.parse(readFileSync(new URL('docs/i18n/quality-config.json',root),'utf8'));
const report={schema:1,releaseApproved:false,interpretation:'Static leaf candidates and exact DE/EN catalogue keys, not live UI coverage or semantic approval. No private runtime data.',tools:[]};
for(const t of config.toolRoutes){
 const html=readFileSync(new URL(t.html,root),'utf8'),doc=parseHTML(html).document;
 const bindings=generatedToolBindings(t.slug),dynamic=generatedToolDynamicEntries(t.slug);
 const marks=[...doc.querySelectorAll('[data-i18n-generated-tool]')];
 if(marks.length!==bindings.filter(b=>!b.legacyMarker).length)throw Error('Marker count changed: '+t.slug);
 const staticCandidates=new Set();
 let mixed=0,attrs=0,excluded=0;
 for(const el of doc.querySelectorAll('body h1,body h2,body h3,body h4,body p,body button,body label,body summary,body option,body [data-tool-en]')){
  if(el.closest('[data-user-content],[data-private],[data-secret],[data-key],[contenteditable],script,style,template,[role="status"],[aria-live]')){excluded++;continue}
  const text=el.textContent.replace(/\s+/g,' ').trim();
  if(text.length<2||text.length>500||!/[A-Za-zÄÖÜäöüß]/.test(text))continue;
  if(el.children.length){mixed++;continue;}
  staticCandidates.add(text);
 }
 for(const el of doc.querySelectorAll('[aria-label],[placeholder],[title],[alt]'))for(const a of ['aria-label','placeholder','title','alt']){
  const value=el.getAttribute(a);
  if(value&&/[A-Za-zÄÖÜäöüß]/.test(value))attrs++;
 }
 const namespace=t.slug==='estate'?'estate':t.slug==='wishes'?'wishes':'tool_'+t.slug;
 const de=Object.keys(resources.de[namespace]||{});
 const row={tool:t.slug,source:t.html,staticBound:bindings.length,automaticBound:bindings.filter(b=>b.legacyMarker).length,dynamicBound:dynamic.length,staticLeafCandidates:staticCandidates.size,mixedNodeOccurrences:mixed,attributeOccurrences:attrs,excludedOccurrences:excluded,legacyExactKeys:de.length,legacySelectorRules:(legacy.selectors?.[t.slug]||[]).length,legacyDialogKeys:Object.keys(legacy.dialogs?.[t.slug]||{}).length+Object.keys(legacy.additionalDialogs?.[t.slug]||{}).length,legacyRuntimeKeys:Object.keys(legacy.runtimeStatus?.[t.slug]||{}).length,legacyPrefixRules:Object.keys(legacy.dialogPrefixes?.[t.slug]||{}).length+(legacy.runtimePrefixes?.[t.slug]||[]).length,unboundStaticCandidates:[...staticCandidates].filter(s=>!bindings.some(b=>b.source===s)).length,semanticReview:false};
 report.tools.push(row);
}
if(report.tools.length!==12)throw Error('Missing tool');
const dest=new URL('test-results/generated-tool-coverage/',root);mkdirSync(dest,{recursive:true});
writeFileSync(new URL('report.json',dest),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
