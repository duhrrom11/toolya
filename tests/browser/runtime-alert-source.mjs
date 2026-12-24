// Current-source line for an existing static validation test. This is only
// an annotation producer; the independent audit still checks a passing browser
// test, the exact message pair, occurrence, handler and uniqueness.
import {reviewRuntimeLiteral} from '../../scripts/i18n-runtime-triage.mjs';

export function resolveStaticAlertLine(source,{file,handler,de,en}){
 const hits=[];
 const nearestHandler=index=>[...source.slice(0,index).matchAll(/\bfunction\s+([\w$]+)\s*\(/g)].at(-1)?.[1];
 const add=(m,literal,english)=>{
  if(literal!==de||nearestHandler(m.index)!==handler)return;
  hits.push({line:source.slice(0,m.index).split('\n').length,english});
 };
 // Complete, unescaped single-line literals only; dynamic messages require
 // separate evidence. Never evaluate arbitrary source or guess a line.
 for(const m of source.matchAll(/\balert\s*\(\s*(['"])([^\n'"\\]+)\1\s*\)/g)){
  const review=reviewRuntimeLiteral(file,m[2],'alert(',')');
  add(m,m[2],review.catalogueState==='catalogue-match-runtime-unverified'?review.english:null);
 }
 for(const m of source.matchAll(/\balert\s*\(\s*window\.__toolyaUILocale\s*===\s*['"]en['"]\s*\?\s*(['"])([^\n'"\\]+)\1\s*:\s*(['"])([^\n'"\\]+)\3\s*\)/g)){
  add(m,m[4],m[2]);
 }
 if(hits.length!==1||hits[0].english!==en||de===en)
  throw new Error('Expected one source-exact static alert in '+file+' / '+handler);
 return hits[0].line;
}
