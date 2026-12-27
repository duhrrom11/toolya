// Current-source line for an existing static validation test. This is only
// an annotation producer; the independent audit still checks a passing browser
// test, the exact message pair, occurrence, handler and uniqueness.
import {readFileSync} from 'node:fs';
import {reviewRuntimeLiteral,reviewedComposite} from '../../scripts/i18n-runtime-triage.mjs';

// End of the block opened by the last character of a match. Comments and
// quoted text are skipped; anything unbalanced is rejected instead of guessed.
function blockEnd(source,open){
 let depth=0;
 for(const m of source.slice(open).matchAll(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`|[{}]/g)){
  if(m[0]==='{')depth++;
  if(m[0]==='}'&&--depth===0)return open+m.index;
 }
 throw new Error('Unbalanced source block');
}

// `within` names the exact fault path when one handler shows the same text more
// than once: a code fragment that occurs once, opens a block and holds one hit.
export function resolveStaticMessageLine(source,{file,handler,kind='alert',de,en,within}){
 const reject=()=>{throw new Error('Expected one source-exact static '+kind+' in '+file+' / '+handler)};
 if(!['alert','confirm','textContent'].includes(kind)||de===en)reject();
 const hits=[];
 const nearestHandler=index=>[...source.slice(0,index).matchAll(/\bfunction\s+([\w$]+)\s*\(/g)].at(-1)?.[1];
 const plain=literal=>literal.replace(/\\n/g,'\n');
 const add=(m,literal,english)=>{
  if(plain(literal)!==de||nearestHandler(m.index)!==handler)return;
  hits.push({index:m.index,line:source.slice(0,m.index).split('\n').length,english});
 };
 // Complete single-line literals only, with \n as the sole escape; dynamic
 // messages require separate evidence. Never evaluate source or guess a line.
 const text='((?:\\\\n|[^\\n\'"\\\\])+)';
 const assigned=kind==='textContent';
 for(const m of source.matchAll(new RegExp((assigned?'\\.textContent\\s*=\\s*':'\\b'+kind+'\\s*\\(\\s*')+'([\'"])'+text+'\\1\\s*'+(assigned?'(?=[;}])':'\\)'),'g'))){
  const review=reviewRuntimeLiteral(file,m[2],assigned?'textContent=':kind+'(',assigned?';':')');
  add(m,m[2],review.catalogueState==='catalogue-match-runtime-unverified'?review.english:null);
 }
 for(const m of source.matchAll(new RegExp('\\b'+kind+'\\s*\\(\\s*window\\.__toolyaUILocale\\s*===\\s*[\'"]en[\'"]\\s*\\?\\s*([\'"])'+text+'\\1\\s*:\\s*([\'"])'+text+'\\3\\s*\\)','g'))){
  add(m,m[4],plain(m[2]));
 }
 let found=hits;
 if(within!==undefined){
  // Only for a real duplicate: a unique message must not depend on extra context.
  if(typeof within!=='string'||!within.trim().endsWith('{')||hits.length<2)reject();
  const pattern=within.trim().split(/\s+/).map(part=>part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('\\s+');
  const anchors=[...source.matchAll(new RegExp(pattern,'g'))];
  if(anchors.length!==1||nearestHandler(anchors[0].index)!==handler)reject();
  const open=anchors[0].index+anchors[0][0].length-1,end=blockEnd(source,open);
  found=hits.filter(hit=>hit.index>open&&hit.index<end);
 }
 if(found.length!==1||found[0].english!==en)reject();
 return found[0].line;
}

export const resolveStaticAlertLine=(source,claim)=>resolveStaticMessageLine(source,{...claim,kind:'alert',within:undefined});

// One tested variant of the single reviewed composed message; its line also comes from the current source.
export function compositeVariant(claim){
 const {file,kind,source}=reviewedComposite,text=readFileSync(new URL('../../'+file,import.meta.url),'utf8');
 if(text.split(source).length!==2)throw new Error('Expected one reviewed composite in '+file);
 return {type:'toolya-runtime-message',description:JSON.stringify({...claim,file,kind,line:text.slice(0,text.indexOf(source)).split('\n').length})};
}

// Ready-to-attach annotation for a repository file; the line always comes from the current source.
export function runtimeMessage({within,...claim}){
 const source=readFileSync(new URL('../../'+claim.file,import.meta.url),'utf8');
 return {type:'toolya-runtime-message',description:JSON.stringify({...claim,line:resolveStaticMessageLine(source,{...claim,within})})};
}
