import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const id='toolya-backstudio',tool='scale_baking_recipe';
const registry=read('../server.json');
const url=registry.remotes[0].url;
assert.equal(url,'https://toolya-ai-backstudio.toolya.workers.dev/mcp');
const ext=read('./gemini/gemini-extension.json');
assert.equal(ext.name,id); assert.equal(ext.version,registry.version);
assert.deepEqual(ext.mcpServers,read('./gemini-settings.json').mcpServers);
assert.deepEqual(ext.mcpServers[id],{httpUrl:url,includeTools:[tool],timeout:15000});
assert.deepEqual(read('./vscode-mcp.json').servers,{[id]:{type:'http',url}});
assert.deepEqual(read('./openclaw-config.json').mcp.servers[id],{url,transport:'streamable-http',enabled:true,connectionTimeoutMs:5000,requestTimeoutMs:20000,toolFilter:{include:[tool]}});
const n=read('./n8n-backstudio.json');
assert.equal(n.active,false);assert.equal(n.nodes.length,2);
assert.equal(n.nodes[0].type,'n8n-nodes-base.manualTrigger');
const client=n.nodes[1];assert.equal(client.type,'@n8n/n8n-nodes-langchain.mcpClient');assert.equal(client.typeVersion,1.1);
assert.deepEqual(client.parameters,{serverTransport:'httpStreamable',endpointUrl:url,authentication:'none',tool:{__rl:true,value:tool,mode:'id'},inputMode:'json',jsonInput:JSON.stringify({"source":{"shape":"round","diameter":26},"target":{"shape":"round","diameter":20},"amounts":[300,200,150]},null,2),options:{timeout:20000}});
assert.equal(n.settings.saveManualExecutions,false);assert.equal(n.settings.saveDataSuccessExecution,'none');assert.equal(n.settings.saveDataErrorExecution,'none');
assert.deepEqual(n.connections,{'Manual Trigger':{main:[[{node:'Scale ingredients with Toolya',type:'main',index:0}]]}});
assert.equal(n.nodes.some(node=>node.credentials),false);
assert.ok(readFileSync(new URL('./codex-config.toml',import.meta.url),'utf8').includes('url = "'+url+'"'));
console.log('5 client configurations and Gemini extension match published Registry endpoint; manual n8n workflow verified structurally.');

assert.deepEqual(read('./lmstudio-mcp.json'),{mcpServers:{[id]:{url}}});
assert.deepEqual(read('./flowise-mcp.json'),{url});
assert.deepEqual(read('./opencode-mcp.json'),{$schema:'https://opencode.ai/config.json',mcp:{servers:{[id]:{type:'remote',url}}}});
assert.equal(readFileSync(new URL('./librechat-mcp.yaml',import.meta.url),'utf8'),`mcpServers:\n  ${id}:\n    type: streamable-http\n    url: ${url}\n`);
assert.ok(readFileSync(new URL('./README.md',import.meta.url),'utf8').includes('Claude / Cowork / Claude Desktop'));
console.log('Additional host configuration contracts verified structurally.');

const dashboard=read('./home-assistant-dashboard.json');
assert.equal(dashboard.type,'grid');
assert.equal(dashboard.columns,2);
assert.equal(dashboard.square,false);
assert.deepEqual(dashboard.cards.map(c=>c.tap_action.url_path),['baking','meters','budget','housemates','plants','pet-health'].map(slug=>'https://toolya.app/tools/'+slug+'/'));
for(const c of dashboard.cards){
  assert.deepEqual(Object.keys(c).sort(),['type','name','icon','show_state','tap_action','hold_action','double_tap_action'].sort());
  assert.equal(c.type,'button'); assert.equal(c.show_state,false);
  assert.deepEqual(Object.keys(c.tap_action).sort(),['action','url_path']);
  assert.equal(c.tap_action.action,'url');
  assert.deepEqual(c.hold_action,{action:'none'});assert.deepEqual(c.double_tap_action,{action:'none'});
}
assert.ok(readFileSync(new URL('./home-assistant.md',import.meta.url),'utf8').includes(url));
console.log('Home Assistant native dashboard links and MCP endpoint verified structurally; real host execution not tested.');

const make=read('./make-backstudio-example.json');
assert.equal(make.serverUrl,url);assert.equal(make.tool,tool);
assert.deepEqual(make.arguments,{source:{shape:'round',diameter:26},target:{shape:'round',diameter:20},amounts:[300,200,150]});
const makeFactor=(make.arguments.target.diameter/make.arguments.source.diameter)**2;
assert.ok(Math.abs(makeFactor-make.expected.factor)<1e-12);
assert.deepEqual(make.arguments.amounts.map(v=>Math.round(v*makeFactor*100)/100),make.expected.roundedAmounts);
console.log('Make reference fixture geometry verified; no Make runtime execution.');

const zapier=read('./zapier-backstudio-example.json');
assert.deepEqual(zapier.connection,{serverUrl:url,transport:'Streamable HTTP',oauth:false});
assert.deepEqual(zapier.action,{event:'Run Read-Only Tool',tool,arguments:make.arguments,handleErrors:true,parseContent:true});
assert.deepEqual(zapier.expected,make.expected);
console.log('Zapier MCP reference fixture verified structurally; native runtime not tested.');
