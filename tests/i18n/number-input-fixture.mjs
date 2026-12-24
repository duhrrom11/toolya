// Loads the shipped number reader against an isolated document and alert.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../../shared/toolya/number-input.js',import.meta.url),'utf8');
export function numberInputFor(scope){
 const window={get document(){return scope.document;},alert:text=>scope.alert?.(text),get __toolyaUILocale(){return scope.window?.__toolyaUILocale;}};
 runInNewContext(source,{window});return window.toolyaNumberInput;
}
globalThis.numberInputFor=numberInputFor;
