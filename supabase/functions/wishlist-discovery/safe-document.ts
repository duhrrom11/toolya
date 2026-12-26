import { DOMParser } from 'npm:linkedom@0.18.12';
import { Parser } from 'npm:htmlparser2@10.1.0';
import { htmlTooDeep } from '../_shared/html-depth.mjs';

export function parseDocument(html:string){
 if(htmlTooDeep(Parser,html))throw Error('Seite zu stark verschachtelt.');
 return new DOMParser().parseFromString(html,'text/html');
}
