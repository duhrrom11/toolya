/** Variant for the tool pages: same instance rules, only tool catalogues. */
import {createI18nextInitializer} from './i18next-initializer.mjs';
import {registerToolCatalogues} from './i18next-tool-resources.mjs';
export const initializeToolyaI18next=createI18nextInitializer(registerToolCatalogues);
