// Exact responsive image promotion/replay on an isolated public snapshot.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||'');
assert.ok(process.argv[2]&&root!==process.cwd()&&fs.existsSync(path.join(root,'.toolya-perf-candidate')),'isolated candidate required');
const manifestPath='assets/toolya/optimized/home-responsive.json';
const sources={hero:'assets/toolya/home/hero-adventure-20261130.webp',inside:'assets/toolya/inside/romi-toolya-toolina.webp'};
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
const read=p=>fs.readFileSync(path.join(root,p));
const reverse=process.argv[3]==='--reverse';
function validate(r){
 assert.equal(r.source,sources[r.name]);
 assert.match(r.sha256,/^[a-f0-9]{64}$/);
 assert.equal(r.path,'assets/toolya/optimized/home-'+r.name+'-'+r.width+'.'+r.sha256+'.webp');
 assert.ok(Number.isInteger(r.width)&&Number.isInteger(r.height)&&r.width>0&&r.height>0&&r.width<=r.sourceWidth);
 assert.equal(r.height,Math.round(r.sourceHeight*r.width/r.sourceWidth));
 const source=read(r.source),data=read(r.path);
 assert.equal(source.length,r.sourceBytes);assert.equal(hash(source),r.sourceSHA256);
 assert.equal(data.length,r.bytes);assert.equal(hash(data),r.sha256);
 assert.ok(r.alphaExact===true&&r.psnr>=35&&r.bytes<=r.sourceBytes);
 if(r.mode==='original-copy'){assert.equal(r.width,r.sourceWidth);assert.equal(r.sha256,r.sourceSHA256);}
 else{assert.ok(r.width<r.sourceWidth&&r.bytes<r.sourceBytes);}
}
let rows;
if(reverse){rows=JSON.parse(read(manifestPath));rows.forEach(validate);}
else{
 const line=fs.readFileSync(process.argv[3],'utf8').split('\n').find(s=>s.startsWith('RESPONSIVE_MANIFEST '));
 assert.ok(line,'missing generator manifest');
 const generated=JSON.parse(line.slice('RESPONSIVE_MANIFEST '.length));
 generated.forEach(validate);
 rows=[];
 for(const name of ['hero','inside']){
  const subset=generated.filter(r=>r.name===name).sort((a,b)=>a.width-b.width);
  assert.ok(subset.length,name+' missing');
  const useful=subset.filter(r=>!subset.some(t=>t.width>r.width&&t.bytes<=r.bytes));
  rows.push(...useful);
  for(const r of subset)if(!useful.includes(r))fs.unlinkSync(path.join(root,r.path));
  const r=subset[0];
  const copy={name,source:r.source,sourceSHA256:r.sourceSHA256,sourceBytes:r.sourceBytes,sourceWidth:r.sourceWidth,sourceHeight:r.sourceHeight,path:'assets/toolya/optimized/home-'+name+'-'+r.sourceWidth+'.'+r.sourceSHA256+'.webp',width:r.sourceWidth,height:r.sourceHeight,bytes:r.sourceBytes,sha256:r.sourceSHA256,psnr:99,alphaExact:true,mode:'original-copy',quality:null};
  fs.copyFileSync(path.join(root,r.source),path.join(root,copy.path));
  validate(copy);rows.push(copy);
 }
 fs.writeFileSync(path.join(root,manifestPath),JSON.stringify(rows,null,2)+'\n');
}
const heroSizes="(max-width: 400px) calc(100vw - 24px), (max-width: 680px) 94vw, (max-width: 1333px) calc(50.76vw - 6.48px), (max-width: 1520px) calc(54vw - 49.68px), 772px",insideSizes="(max-width: 400px) calc(100vw - 58px), (max-width: 680px) calc(94vw - 34px), (max-width: 1000px) calc(94vw - 42px), (max-width: 1333px) calc(28.923vw - 46.923px), (max-width: 1520px) calc(30.769vw - 71.538px), 397px";
const oldHero='/'+sources.hero,oldInside='/'+sources.inside,oldSizes='(max-width: 680px) 95vw, 55vw';
const srcset=name=>rows.filter(r=>r.name===name).map(r=>'/'+r.path+' '+r.width+'w').join(', ');
const fullHero=rows.filter(r=>r.name==='hero').at(-1),fullInside=rows.filter(r=>r.name==='inside').at(-1);
const fallbackInside=rows.find(r=>r.name==='inside'&&r.width===960)||fullInside;
const edits=[
 ['imagesrcset="'+oldHero+' 957w" imagesizes="'+oldSizes+'"','imagesrcset="'+srcset('hero')+'" imagesizes="'+heroSizes+'"'],
 ['class="ty-hero-art" src="'+oldHero+'" srcset="'+oldHero+' 957w" sizes="'+oldSizes+'" width="957" height="439"','class="ty-hero-art" src="/'+fullHero.path+'" srcset="'+srcset('hero')+'" sizes="'+heroSizes+'" width="'+fullHero.width+'" height="'+fullHero.height+'"'],
 ['class="ty-inside-feature-photo" src="'+oldInside+'" width="640" height="360"','class="ty-inside-feature-photo" src="/'+fallbackInside.path+'" srcset="'+srcset('inside')+'" sizes="'+insideSizes+'" width="'+fullInside.width+'" height="'+fullInside.height+'"']
];
const stableHeaderEdits={
  "index.html": [
    [
      "aria-label=\"Internetverbindung wird geprüft\">Verbindung prüfen</span>",
      "aria-label=\"Internetverbindung wird geprüft\">…</span>"
    ],
    [
      "aria-label=\"Konto wird geprüft … Kontoeinstellungen öffnen\">Konto wird geprüft …</button>",
      "aria-label=\"Konto wird geprüft … Kontoeinstellungen öffnen\">…</button>"
    ],
    [
      "</head>",
      "<style id=\"ty-home-stable-header\">\n/* Keep the pending, guest and signed-in status in the same footprint from first paint. */\nbody.b3-home .ty-adventure .b3-hub-logo{font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,\"Segoe UI\",sans-serif!important;font-weight:900!important;letter-spacing:-.04375em!important;line-height:1.1}\nbody.b3-home .ty-adventure .ty-connection{flex:0 0 62px;min-width:62px}\nbody.b3-home .ty-adventure .b3-hub-nav #userInfo{box-sizing:border-box;flex:0 0 132px;width:132px;min-width:132px!important;min-height:44px;line-height:1.15;white-space:normal!important;overflow-wrap:normal}\n@media(max-width:680px){\n body.b3-home .ty-adventure .ty-connection{flex-basis:56px;min-width:56px}\n body.b3-home .ty-adventure .b3-hub-nav #userInfo{flex-basis:88px;width:88px;min-width:88px!important;padding:5px 6px!important}\n}\n</style>\n</head>"
    ],
    [
      "    <script src=\"assets/vendor/supabase-2.119.2.js\"></script><script src=\"shared/toolya/supabase-client.js\"></script>\n    <link rel=\"stylesheet\" href=\"/assets/perf/home-styles.6446e70faa0c117d3cfa6a3a5f684ffe8b28c4bf127f75ace73384647039bd1b.css\">",
      "    <link rel=\"stylesheet\" href=\"/assets/perf/home-styles.6446e70faa0c117d3cfa6a3a5f684ffe8b28c4bf127f75ace73384647039bd1b.css\">"
    ],
    [
      "    <script>\n        const SUPABASE_URL = ",
      "    <script src=\"assets/vendor/supabase-2.119.2.js\"></script><script src=\"shared/toolya/supabase-client.js\"></script>\n    <script>\n        const SUPABASE_URL = "
    ]
  ],
  "en/index.html": [
    [
      "aria-label=\"Checking internet connection\">Checking connection</span>",
      "aria-label=\"Checking internet connection\">…</span>"
    ],
    [
      "aria-label=\"Checking account … Open account settings\">Checking account …</button>",
      "aria-label=\"Checking account … Open account settings\">…</button>"
    ],
    [
      "</head>",
      "<style id=\"ty-home-stable-header\">\n/* Keep the pending, guest and signed-in status in the same footprint from first paint. */\nbody.b3-home .ty-adventure .b3-hub-logo{font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,\"Segoe UI\",sans-serif!important;font-weight:900!important;letter-spacing:-.04375em!important;line-height:1.1}\nbody.b3-home .ty-adventure .ty-connection{flex:0 0 62px;min-width:62px}\nbody.b3-home .ty-adventure .b3-hub-nav #userInfo{box-sizing:border-box;flex:0 0 132px;width:132px;min-width:132px!important;min-height:44px;line-height:1.15;white-space:normal!important;overflow-wrap:normal}\n@media(max-width:680px){\n body.b3-home .ty-adventure .ty-connection{flex-basis:56px;min-width:56px}\n body.b3-home .ty-adventure .b3-hub-nav #userInfo{flex-basis:88px;width:88px;min-width:88px!important;padding:5px 6px!important}\n}\n</style>\n</head>"
    ],
    [
      "    <script src=\"/assets/vendor/supabase-2.119.2.js\"></script><script src=\"/shared/toolya/supabase-client.js\"></script>\n    <link rel=\"stylesheet\" href=\"/assets/perf/home-styles.6446e70faa0c117d3cfa6a3a5f684ffe8b28c4bf127f75ace73384647039bd1b.css\">",
      "    <link rel=\"stylesheet\" href=\"/assets/perf/home-styles.6446e70faa0c117d3cfa6a3a5f684ffe8b28c4bf127f75ace73384647039bd1b.css\">"
    ],
    [
      "    <script>\n        const SUPABASE_URL = ",
      "    <script src=\"/assets/vendor/supabase-2.119.2.js\"></script><script src=\"/shared/toolya/supabase-client.js\"></script>\n    <script>\n        const SUPABASE_URL = "
    ]
  ]
};
// Apply the explicitly approved UX edits only after the historical image/header replay.
// Reverse in exact opposite order before historical snapshot comparisons.
const cobaltEdits={
  "index.html": [
    [
      "    <link rel=\"stylesheet\" href=\"/assets/perf/home-styles.6446e70faa0c117d3cfa6a3a5f684ffe8b28c4bf127f75ace73384647039bd1b.css\">\n    <link rel=\"stylesheet\" href=\"/shared/toolya/cyan-utilities.css?v=20261202\">\n    <script defer src=\"/assets/perf/helferlein-b3-startseite.12c2a2917916c2823a18a725acf5e2d080703801202fb50bf8c6db569d8431e4.js\"></script>",
      "    <link rel=\"stylesheet\" href=\"/assets/perf/home-styles.6446e70faa0c117d3cfa6a3a5f684ffe8b28c4bf127f75ace73384647039bd1b.css\">\n    <link rel=\"stylesheet\" href=\"/shared/toolya/cyan-utilities.css?v=20261205-cobalt\">\n    <script defer src=\"/assets/perf/helferlein-b3-startseite.12c2a2917916c2823a18a725acf5e2d080703801202fb50bf8c6db569d8431e4.js\"></script>"
    ],
    [
      "   <p>Toolya vereint praktische, kostenlose Online-Tools für Finanzen, Haushalt, Organisation und unterwegs. Entdecke passende Helfer, lerne ihre Funktionen kennen und organisiere deinen Alltag einfacher.</p>\n  </div>",
      "   <a class=\"ty-cobalt-primary\" href=\"#toolDiscovery\">Tools entdecken <span aria-hidden=\"true\">→</span></a>\n   <p>Toolya vereint praktische, kostenlose Online-Tools für Finanzen, Haushalt, Organisation und unterwegs. Entdecke passende Helfer, lerne ihre Funktionen kennen und organisiere deinen Alltag einfacher.</p>\n  </div>"
    ],
    [
      " </div>\n <p id=\"anleitungen\" class=\"ty-card-guide-intro\">Zu jedem Tool findest du die passende Anleitung direkt auf der Toolkarte.</p>",
      " </div>\n <div class=\"ty-tool-finder\"><label for=\"toolSearch\">Tool finden</label><input id=\"toolSearch\" type=\"search\" autocomplete=\"off\" placeholder=\"z. B. Ausgaben, Pflanzen, Geschenke\" aria-controls=\"toolsGrid\" oninput=\"filterTools()\"></div>\n <p id=\"searchEmptyState\" class=\"hidden ty-search-empty\">Keine passenden Tools. Versuche einen anderen Begriff oder lösche deine Suche.</p>\n <p id=\"anleitungen\" class=\"ty-card-guide-intro\">Zu jedem Tool findest du die passende Anleitung direkt auf der Toolkarte.</p>"
    ],
    [
      "            const category = document.querySelector('[data-b3-category-filter][aria-pressed=\"true\"]')?.getAttribute('data-b3-category-filter') || 'alle';\n            const query = (document.getElementById('toolSearch')?.value || '').trim().toLocaleLowerCase();\n            let matches = 0;",
      "            const category = document.querySelector('[data-b3-category-filter][aria-pressed=\"true\"]')?.getAttribute('data-b3-category-filter') || 'alle';\n            const normalize = value => String(value || '').toLocaleLowerCase().replace(/ß/g,'ss').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'');\n            const query = normalize(document.getElementById('toolSearch')?.value).trim().split(/\\s+/).filter(Boolean);\n            const aliases = {wishlist:'geschenk wünsche wunschzettel amazon gift wishlist presents',kassenbon:'finanzen budget ausgaben einnahmen geld konto haushaltsbuch expense spending income',kisten:'umzug karton packen moving boxes',pflanzen:'giessen gießen pflanzenpflege düngen plant water garden', 'wg-kasse':'mitbewohner haushalt wg miete roommate shared flat',notizen:'nachlass vorsorge testament estate legacy',kfz:'auto fahrzeug tanken kosten car fuel vehicle',haustier:'tier hund katze tierarzt pet dog cat vet',parken:'parkplatz parkzeit parking',verleih:'ausleihen verleihen zurückgeben loan borrow lend',energie:'zähler strom wasser gas verbrauch meter energy electricity',backform:'backen rezept kuchen umrechnen baking cake recipe'};\n            let matches = 0;"
    ],
    [
      "                const categoryMatches = category === 'alle' || card.getAttribute('data-category') === category;\n                const visible = categoryMatches && (!query || card.querySelector('.ty-tool-copy').textContent.toLocaleLowerCase().includes(query));\n                card.style.display = visible ? 'flex' : 'none';",
      "                const categoryMatches = category === 'alle' || card.getAttribute('data-category') === category;\n                const visible = categoryMatches && query.every(term => normalize((card.querySelector('.ty-tool-copy')?.textContent || '') + ' ' + (aliases[card.dataset.id] || '')).includes(term));\n                card.style.display = visible ? 'flex' : 'none';"
    ]
  ],
  "en/index.html": [
    [
      "    <link rel=\"stylesheet\" href=\"/assets/perf/home-styles.6446e70faa0c117d3cfa6a3a5f684ffe8b28c4bf127f75ace73384647039bd1b.css\">\n    <link rel=\"stylesheet\" href=\"/shared/toolya/cyan-utilities.css?v=20261202\">\n    <script defer src=\"/assets/perf/helferlein-b3-startseite.12c2a2917916c2823a18a725acf5e2d080703801202fb50bf8c6db569d8431e4.js\"></script>",
      "    <link rel=\"stylesheet\" href=\"/assets/perf/home-styles.6446e70faa0c117d3cfa6a3a5f684ffe8b28c4bf127f75ace73384647039bd1b.css\">\n    <link rel=\"stylesheet\" href=\"/shared/toolya/cyan-utilities.css?v=20261205-cobalt\">\n    <script defer src=\"/assets/perf/helferlein-b3-startseite.12c2a2917916c2823a18a725acf5e2d080703801202fb50bf8c6db569d8431e4.js\"></script>"
    ],
    [
      "   <p>Toolya brings together practical, free online tools for finances, home, organisation and on the go. Discover helpful tools, learn how they work and simplify everyday life.</p>\n  </div>",
      "   <a class=\"ty-cobalt-primary\" href=\"#toolDiscovery\">Explore tools <span aria-hidden=\"true\">→</span></a>\n   <p>Toolya brings together practical, free online tools for finances, home, organisation and on the go. Discover helpful tools, learn how they work and simplify everyday life.</p>\n  </div>"
    ],
    [
      " </div>\n <p id=\"anleitungen\" class=\"ty-card-guide-intro\">Each tool card links directly to its guide.</p>",
      " </div>\n <div class=\"ty-tool-finder\"><label for=\"toolSearch\">Find a tool</label><input id=\"toolSearch\" type=\"search\" autocomplete=\"off\" placeholder=\"e.g. expenses, plants, gifts\" aria-controls=\"toolsGrid\" oninput=\"filterTools()\"></div>\n <p id=\"searchEmptyState\" class=\"hidden ty-search-empty\">No tools match. Try another word or clear your search.</p>\n <p id=\"anleitungen\" class=\"ty-card-guide-intro\">Each tool card links directly to its guide.</p>"
    ],
    [
      "            const category = document.querySelector('[data-b3-category-filter][aria-pressed=\"true\"]')?.getAttribute('data-b3-category-filter') || 'alle';\n            const query = (document.getElementById('toolSearch')?.value || '').trim().toLocaleLowerCase();\n            let matches = 0;",
      "            const category = document.querySelector('[data-b3-category-filter][aria-pressed=\"true\"]')?.getAttribute('data-b3-category-filter') || 'alle';\n            const normalize = value => String(value || '').toLocaleLowerCase().replace(/ß/g,'ss').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'');\n            const query = normalize(document.getElementById('toolSearch')?.value).trim().split(/\\s+/).filter(Boolean);\n            const aliases = {wishlist:'geschenk wünsche wunschzettel amazon gift wishlist presents',kassenbon:'finanzen budget ausgaben einnahmen geld konto haushaltsbuch expense spending income',kisten:'umzug karton packen moving boxes',pflanzen:'giessen gießen pflanzenpflege düngen plant water garden', 'wg-kasse':'mitbewohner haushalt wg miete roommate shared flat',notizen:'nachlass vorsorge testament estate legacy',kfz:'auto fahrzeug tanken kosten car fuel vehicle',haustier:'tier hund katze tierarzt pet dog cat vet',parken:'parkplatz parkzeit parking',verleih:'ausleihen verleihen zurückgeben loan borrow lend',energie:'zähler strom wasser gas verbrauch meter energy electricity',backform:'backen rezept kuchen umrechnen baking cake recipe'};\n            let matches = 0;"
    ],
    [
      "                const categoryMatches = category === 'alle' || card.getAttribute('data-category') === category;\n                const visible = categoryMatches && (!query || card.querySelector('.ty-tool-copy').textContent.toLocaleLowerCase().includes(query));\n                card.style.display = visible ? 'flex' : 'none';",
      "                const categoryMatches = category === 'alle' || card.getAttribute('data-category') === category;\n                const visible = categoryMatches && query.every(term => normalize((card.querySelector('.ty-tool-copy')?.textContent || '') + ' ' + (aliases[card.dataset.id] || '')).includes(term));\n                card.style.display = visible ? 'flex' : 'none';"
    ]
  ]
};
const darkNavigationEdits=[
 ['href="/shared/toolya/cyan-utilities.css?v=20261205-cobalt"','href="/shared/toolya/cyan-utilities.css?v=20261207-dark-nav"'],
 ...['underline','none'].map(decoration=>[
  'min-width:19px!important;color:#163c4a!important;font:700 13px/1.4 system-ui,sans-serif!important;text-decoration:'+decoration+'!important',
  'min-width:19px!important;color:inherit!important;font:700 13px/1.4 system-ui,sans-serif!important;text-decoration:'+decoration+'!important'
 ])
];
for(const file of ['index.html','en/index.html']){
 const p=path.join(root,file);let s=fs.readFileSync(p,'utf8');
 const cyanEdit=["    <link rel=\"stylesheet\" href=\"/assets/perf/home-styles.6446e70faa0c117d3cfa6a3a5f684ffe8b28c4bf127f75ace73384647039bd1b.css\">\n","    <link rel=\"stylesheet\" href=\"/assets/perf/home-styles.6446e70faa0c117d3cfa6a3a5f684ffe8b28c4bf127f75ace73384647039bd1b.css\">\n    <link rel=\"stylesheet\" href=\"/shared/toolya/cyan-utilities.css?v=20261202\">\n"];
 const pageEdits=reverse
  ? [...darkNavigationEdits.slice().reverse(),...cobaltEdits[file].slice().reverse(),cyanEdit,...edits,...stableHeaderEdits[file]]
  : [...edits,...stableHeaderEdits[file],cyanEdit,...cobaltEdits[file],...darkNavigationEdits];
 for(const [a,b] of pageEdits){const [from,to]=reverse?[b,a]:[a,b];assert.equal(s.split(from).length,2,file+' ambiguous responsive edit');s=s.replace(from,to);}
 fs.writeFileSync(p,s);
}
console.log('RESPONSIVE_REPLAY',JSON.stringify({reverse,files:rows.map(r=>r.path)}));
