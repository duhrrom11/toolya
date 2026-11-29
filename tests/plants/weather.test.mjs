import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeForecast,roundedLocation} from '../../supabase/functions/plants-weather/forecast.mjs';
import {individualCare} from '../../tools/plants/garden-core.mjs';
const now=Date.parse('2026-01-01T00:00:00Z');
const fixture=()=>({properties:{timeseries:Array.from({length:25},(_,i)=>({time:new Date(now+i*3600000).toISOString(),data:{instant:{details:{air_temperature:i===0?-2:i===24?32:10}},next_1_hours:{details:{precipitation_amount:0.5}}}}))}});
test('24 hours nonoverlapping rain and boundary temperatures',()=>{const f=summarizeForecast(fixture(),now);assert.equal(f.rain,12);assert.equal(f.temperature,-2);assert.equal(f.maximum,32);assert.deepEqual(individualCare({...f,outdoor:true}).warnings,['frost','heat','rain']);});
test('incomplete and missing data rejected',()=>{const p=fixture();p.properties.timeseries[3].data.next_1_hours=null;assert.throws(()=>summarizeForecast(p,now));assert.throws(()=>summarizeForecast(fixture(),now+86400000));});
test('coordinate rounding and validation',()=>{assert.deepEqual(roundedLocation(49.1234,-6.1234),{lat:49.12,lon:-6.12});assert.throws(()=>roundedLocation(91,0));assert.throws(()=>roundedLocation(null,0));});
