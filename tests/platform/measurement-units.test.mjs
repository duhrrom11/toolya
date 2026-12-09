import test from 'node:test';
import assert from 'node:assert/strict';
import {toCanonical,fromCanonical,alternativeDisplay,readSystem,preferenceKey} from '../../shared/toolya/measurement-units.mjs';
test('alternative units retain canonical physical quantities and distinguish US and UK',()=>{
 for(const [v,base,unit,expected] of [
 [10,'cm','in',25.4],[32,'°C','°F',0],[356,'°C','°F',180],
 [1,'kg','lb',.45359237],[16,'kg','oz',.45359237],
 [100,'km','mi',160.9344],[1,'l','gal (US)',3.785411784],
 [1,'l','gal (UK)',4.54609],[1,'ml','fl oz (US)',29.5735295625],
 [1,'ml','fl oz (UK)',28.4130625],[1,'m³','ft³',.028316846592],
 [1,'ml','cup (US)',236.5882365]]){
 const canonical=toCanonical(v,base,unit);
 assert.ok(Math.abs(canonical-expected)<1e-10,base+' '+unit);
 assert.ok(Math.abs(fromCanonical(canonical,base,unit)-v)<1e-9);
 }
 assert.equal(toCanonical(NaN,'cm','in'),null);
 assert.equal(toCanonical(1,'kg','cup (US)'),null);
 assert.equal(toCanonical(1,'cm','lb'),null);
 assert.equal(readSystem({getItem:key=>key===preferenceKey?'uk':null}),'uk');
 assert.equal(readSystem({getItem:()=> 'invalid'}),'metric');
 assert.equal(readSystem(undefined),'metric');
});

test('international displays distinguish reciprocal fuel economy and preserve metric mode',()=>{
 assert.equal(alternativeDisplay(8,'l/100km','us','en-GB'),'29.4 MPG (US)');
 assert.equal(alternativeDisplay(8,'l/100km','uk','en-GB'),'35.31 MPG (UK)');
 assert.equal(alternativeDisplay(8,'l/100km','us','de-DE'),'29,4 MPG (US)');
 assert.equal(alternativeDisplay(0,'l/100km','us'),'');
 assert.equal(alternativeDisplay(180,'°C','us','en-GB'),'356 °F');
 assert.equal(alternativeDisplay(1,'kg','us','en-GB'),'2.2 lb');
 assert.equal(alternativeDisplay(1,'m³','uk','en-GB'),'35.31 ft³');
 assert.equal(alternativeDisplay(7,'kWh','uk'),'');
 assert.equal(alternativeDisplay(7,'kg','metric'),'');
 assert.equal(alternativeDisplay(null,'kg','us'),'');
 assert.equal(alternativeDisplay('invalid','kg','us'),'');
});
