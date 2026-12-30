// Trägt in die Tool-Seiten ein, welche gemeinsamen Dateien sie sofort brauchen.
// Ohne diese Liste findet der Browser sie erst nacheinander, und Gäste warten auf den ersten Text.
// Aufruf: node scripts/tool-preloads.mjs [--check]
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url),site='https://toolya.app';
export const TOOLS=['baking','budget','car','housemates','loans','meters','moving','parking','pet-health','plants'];
const START='<!-- toolya-preload:start (scripts/tool-preloads.mjs) -->',END='<!-- toolya-preload:end -->';
const STYLES=['tokens.css','buddy.css','platform.css','footer.css?v=footer-ticket','header.css?v=20261126-account-header-v2','settings-accordion.css?v=20261126-shared-settings','cyan-utilities.css'];
const read=path=>readFileSync(fileURLToPath(new URL('.'+path,root)),'utf8');
const IMPORT=/(?:^|[;\n])\s*(?:import|export)\s*(?:[\w*{}\s,$]+?from\s*)?["']([^"']+)["']/g;
export function build(tool){
 const page='/tools/'+tool+'/index.html',html=read(page),seen=[];
 const walk=url=>{
  const key=url.pathname+url.search;if(seen.includes(key))return;seen.push(key);
  for(const [,spec] of read(url.pathname).matchAll(IMPORT))walk(new URL(spec,url));
 };
 const body=html.includes(START)?html.slice(0,html.indexOf(START))+html.slice(html.indexOf(END)+END.length+1):html;
 const head=body.slice(0,body.indexOf('</head>'));
 for(const [,src] of head.matchAll(/<script type="module" src="([^"]+)"/g))walk(new URL(src,site+page));
 const block=START+'\n'+[...STYLES.map(s=>`<link rel="stylesheet" data-toolya-early-style href="../../shared/toolya/${s}">`),...seen.map(s=>`<link rel="modulepreload" href="${s}">`)].join('\n')+'\n'+END+'\n';
 return {page,html,next:body.replace('</head>',()=>block+'</head>')};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 let stale=0;
 for(const tool of TOOLS){const {page,html,next}=build(tool);if(html===next)continue;stale++;if(!process.argv.includes('--check'))writeFileSync(fileURLToPath(new URL('.'+page,root)),next);console.log('aktualisiert',page)}
 if(stale&&process.argv.includes('--check'))process.exitCode=1;
}
