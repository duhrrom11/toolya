/** Safe, opt-in i18next adapter with all existing Toolya catalogues; see i18next-adapter-core.mjs. */
import {createAdapter} from './i18next-adapter-core.mjs';
import {initializeToolyaI18next} from './i18next-singleton.mjs';
export const createToolyaI18nextAdapter=i18next=>createAdapter(i18next,initializeToolyaI18next);
