import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as finder from '../../tools/wishes/help-finder-model.mjs';
import {wishesText} from '../../shared/toolya/i18n/wishes-copy.mjs';

const index=finder.parsePlaces(readFileSync('tools/wishes/places.txt','utf8'));
const entry=(name,city,country,interests,extra={})=>({user_id:name,display_name:name,city,country,bio:'',interests,lists:[{name,url:'https://www.amazon.de/hz/wishlist/ls/TEST'}],...extra});
const rows=[
 entry('Samtpfoten Beispielstadt','50667 Köln','Deutschland',['Katzen']),
 entry('Mondo Beispiel','','Italien',['Katzen']),
 entry('Tierheim Musterhausen','45141 Essen','Deutschland ',['Tierheime','Katzen','Hunde']),
 entry('Wildtierstation Muster','1010 Wien','Österreich',['Wildtiere']),
 entry('Musterschule','Springfield','USA',['Schulen']),
 entry('Wärmestube Muster','20095 Hamburg','Deutschland',['Obdachlosenhilfe'])
];
const names=(options)=>finder.findProfiles(rows,options).map(r=>r.profile.display_name);

test('a theme word finds entries whose name does not contain it, in any spelling',()=>{
 assert.equal(names({query:'Katzen'}).length,3);
 assert.deepEqual(names({query:'katze'}),names({query:'Katzen'}));
 assert.deepEqual(names({query:'Igel'}),['Wildtierstation Muster']);
 assert.equal(names({query:'Teirheim Musterhausen'})[0],'Tierheim Musterhausen');
 assert.deepEqual(names({query:'45141'}),['Tierheim Musterhausen']);
 assert.deepEqual(names({query:'Leguan'}),[]);
});
test('country spellings are one country and follow the page language',()=>{
 assert.equal(finder.countryCode('Canada'),finder.countryCode('Kanada'));
 assert.equal(finder.countryCode('Deutschland '),'DE');
 assert.equal(finder.countryName('Österreich','en'),'Austria');
 assert.equal(names({country:'Germany'}).length,3);
 assert.ok(finder.findProfiles(rows,{language:'de'})[0].home);
 assert.equal(finder.findProfiles(rows,{language:'en'})[0].profile.display_name,'Musterschule');
});
test('places resolve by postcode, name, prefix and small typos',()=>{
 assert.equal(finder.findPlace(index,'80331').label,'München');
 assert.equal(finder.findPlace(index,'Münhcen').label,'München');
 assert.equal(finder.findPlace(index,'1010 Wien').country,'AT');
 assert.equal(finder.findPlace(index,'L-1009').country,'LU');
 assert.equal(finder.findPlace(index,'8001 Zürich').country,'CH');
 assert.ok(finder.distance(finder.findPlace(index,'Frankfurt'),{lat:50.11,lon:8.68})<15);
 assert.equal(finder.findPlace(index,'Qwxyz'),null);
});
test('distance search is sorted and never ends on an empty page',()=>{
 const origin=finder.findPlace(index,'Köln');
 const near=finder.findProfiles(rows,{origin,index,radius:100});
 assert.deepEqual(near.map(r=>r.profile.display_name),['Samtpfoten Beispielstadt','Tierheim Musterhausen']);
 assert.ok(near[0].km<near[1].km);
 const far=finder.findSimilar(rows,{origin:finder.findPlace(index,'München'),index,radius:25,category:'obdachlosenhilfe'});
 assert.equal(far.reason,'radius');assert.equal(far.rows[0].profile.display_name,'Wärmestube Muster');
 assert.ok(finder.findSimilar(rows,{query:'Leguan'}).rows.length);
});
test('the airship always brings up to three different lists that match the answer',()=>{
 const picks=finder.pickThree(rows,{who:'tiere',scope:'world',random:()=>0});
 assert.equal(picks.length,3);assert.equal(new Set(picks.map(p=>p.profile.user_id)).size,3);
 for(const {profile} of picks)assert.ok(profile.interests.some(t=>finder.audiences.tiere.includes(t)));
 assert.ok(finder.pickThree(rows,{who:'egal'}).every(p=>['DE','AT'].includes(finder.countryCode(p.profile.country))));
 // Vor der Datenpflege fehlen die Themen: auch dann gibt es Vorschläge.
 assert.equal(finder.pickThree(rows.map(r=>({...r,interests:[]})),{who:'tiere',scope:'world'}).length,3);
});
test('every theme and every visible help text has an English version',()=>{
 for(const c of finder.categories)assert.notEqual(wishesText(c.label,'en'),c.label);
 const source=readFileSync('tools/wishes/help-finder.mjs','utf8');
 for(const [,text] of source.matchAll(/(?:ui|line)\((?:'[a-z0-9]+', )?'([^'a-z][^']{5,})'/g))assert.notEqual(wishesText(text,'en'),text,text);
});
