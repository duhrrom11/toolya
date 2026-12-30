/** One optional i18next singleton for the Toolya parking pilot.
 * Existing tool-entry handles the legacy fallback when the CDN is unavailable.
 * No user data, persistence or DOM mutation.
 */
import {createI18nextInitializer} from './i18next-initializer.mjs';
import {registerLegacyCatalogues} from './i18next-legacy-resources.mjs';
export const initializeToolyaI18next=createI18nextInitializer(registerLegacyCatalogues);
