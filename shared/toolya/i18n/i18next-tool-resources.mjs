/** Only the reviewed DE/EN catalogues the ten tool pages use (account status and tools).
 * Keeps wishes, estate, dashboard, admin and marketing copy out of their download.
 * Data-only: no DOM, account, storage or route access.
 */
import {I18N_LEGACY_TOOL_CATALOGUES as toolCopy} from './interface.mjs';

export function toResource(tables,locale){
 const result=Object.create(null);
 for(const table of tables)for(const [de,en] of Object.entries(table)){
   if(typeof de!=='string'||typeof en!=='string')continue;
   // Exact German source strings remain stable translation keys.
   // Do not interpolate source strings or feed user-provided values here.
   if(!Object.hasOwn(result,de))result[de]=locale==='en'?en:de;
 }
 return result;
}
export function addToolResources(de,en){
 de.account=toResource([toolCopy.accountStatus],'de');
 en.account=toResource([toolCopy.accountStatus],'en');
 const tools=new Set([...Object.keys(toolCopy.selectors),...Object.keys(toolCopy.dialogs),...Object.keys(toolCopy.additionalDialogs),...Object.keys(toolCopy.runtimeStatus)]);
 for(const tool of tools){
  const ns='tool_'+tool.replace(/[^a-z0-9_-]/gi,'_');
  const tables=[toolCopy.dialogs[tool]||{},toolCopy.additionalDialogs[tool]||{},toolCopy.runtimeStatus[tool]||{}];
  de[ns]=toResource(tables,'de');en[ns]=toResource(tables,'en');
  // Selector mappings are stored as metadata, not translated source strings.
  const selectorEntries=Object.create(null);
  for(const [selector,translated,attribute,attributeTranslation] of toolCopy.selectors[tool]||[]){
   if(typeof selector!=='string'||!selector)continue;
   const value=attribute?attributeTranslation:translated;
   if(typeof value==='string'&&value)selectorEntries[selector+(attribute?'@'+attribute:'')]=value;
  }
  en[ns+'_selectors']=selectorEntries;
  de[ns+'_selectors']=Object.create(null);
 }
}
export function registerResources(i18next,resources){
 if(!i18next||typeof i18next.addResourceBundle!=='function')throw new TypeError('Expected i18next instance');
 for(const locale of ['de','en'])for(const [namespace,entries] of Object.entries(resources[locale]))
   i18next.addResourceBundle(locale,namespace,entries,true,false);
 return i18next;
}
export function registerToolCatalogues(i18next){
 const de=Object.create(null),en=Object.create(null);
 addToolResources(de,en);
 return registerResources(i18next,{de,en});
}
