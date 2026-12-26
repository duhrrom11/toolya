// The HTML tree builder slows down quadratically on deeply nested markup: 600 KB can block it for a minute.
// This runs the same tokenizer without building a tree and stops at the first element that is too deep.
// Real pages stay below a few hundred levels.
export const MAX_HTML_DEPTH=2000;
export function htmlTooDeep(Parser,html,limit=MAX_HTML_DEPTH){
 let depth=0,deep=false;
 const parser=new Parser({onopentag(){if(++depth>limit){deep=true;parser.pause()}},onclosetag(){depth--}});
 // Small steps, so that a hostile page is dropped early instead of being read to the end.
 for(let at=0;at<html.length&&!deep;at+=16384)parser.write(html.slice(at,at+16384));
 if(!deep)parser.end();
 return deep;
}
