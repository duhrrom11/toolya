// The release switch lives in one frozen object. Tests swap it to check both states.
const line=/export const pilot = Object\.freeze\(\{[\s\S]*?\}\);/;
const off={enabled:false,downloads:[],plans:{}};
function withPilot(source,config){
 if(source.split('export const pilot = ').length!==2||!line.test(source))throw Error('Premium release switch not found exactly once');
 return source.replace(line,()=>'export const pilot = Object.freeze('+JSON.stringify(config)+');');
}
module.exports={off,withPilot};
