/** One i18next instance per page; the caller decides which catalogues it receives.
 * No user data, persistence or DOM mutation.
 */
export function createI18nextInitializer(register){
const registeredInstances=new WeakSet();
function registerOnce(instance){
 if(!registeredInstances.has(instance)){
  register(instance);
  registeredInstances.add(instance);
 }
}
return function initializeToolyaI18next(instance){
 if(!instance||typeof instance.init!=='function')
  return null;
 if(instance.isInitialized){
  if(typeof instance.addResourceBundle!=='function')return null;
  registerOnce(instance);
  return instance;
 }
 // initImmediate:false makes resources available before tool-entry mounts.
 const result=instance.init({
  lng:'de',fallbackLng:'de',supportedLngs:['de','en'],
  defaultNS:'account',ns:['account'],resources:{},
  initImmediate:false,keySeparator:false,nsSeparator:false,
  interpolation:{escapeValue:true}
 });
 if(result&&typeof result.catch==='function')result.catch(()=>{});
 if(!instance.isInitialized||typeof instance.addResourceBundle!=='function')return null;
 registerOnce(instance);
 return instance;
};
}
