/** Migration bridge: existing reviewed DE/EN catalogues -> i18next resource shape.
 * This module is data-only. It does not alter any DOM, account, storage or routes.
 * Legacy translators remain active until each view has been explicitly migrated.
 */
import {DASHBOARD_COPY} from './dashboard-copy.mjs';
import {MARKETING_COPY} from './marketing-copy.mjs';
import {WISHES_COPY,WISHES_RUNTIME_COPY} from './wishes-copy.mjs';
import {ESTATE_COPY,ESTATE_RUNTIME_COPY} from './estate-copy.mjs';
import {ADMIN_COPY} from './admin-copy.mjs';
import {toResource,addToolResources,registerResources} from './i18next-tool-resources.mjs';

const sources=Object.freeze({
 dashboard:[DASHBOARD_COPY],
 marketing:[MARKETING_COPY],
 wishes:[WISHES_COPY,WISHES_RUNTIME_COPY],
 estate:[ESTATE_COPY,ESTATE_RUNTIME_COPY],
 admin:[ADMIN_COPY]
});
export function createLegacyI18nextResources(){
 const de=Object.create(null),en=Object.create(null);
 for(const [namespace,tables] of Object.entries(sources)){
   de[namespace]=toResource(tables,'de');
   en[namespace]=toResource(tables,'en');
 }
 addToolResources(de,en);
 return {de,en};
}
export const LEGACY_I18NEXT_RESOURCES=createLegacyI18nextResources();
/** Attach to an already initialized i18next instance; no duplicate runtime. */
export function registerLegacyCatalogues(i18next){
 return registerResources(i18next,LEGACY_I18NEXT_RESOURCES);
}
