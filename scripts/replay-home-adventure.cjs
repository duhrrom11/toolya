// Exact approved homepage redesign; historical performance snapshots only.
// Validate all replaced lines and exact resulting content, never deploy.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const patch=require('../docs/home-adventure-replay.json');
const transition={
  "index.html": [
    {
      "start": 139,
      "target": 139,
      "before": [],
      "after": [
        ".ty-home-answers{margin-top:20px;padding-top:16px;border-top:1px solid #dce5f0}",
        ".ty-home-answers h3{margin:0 0 10px;font-size:17px;font-weight:800}",
        ".ty-home-answers dl{margin:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 16px}",
        ".ty-home-answers dl>div{min-width:0;padding:10px 12px;border-radius:12px;background:#f6f9ff}",
        ".ty-home-answers dt{font-size:14px;font-weight:800;margin:0 0 4px;line-height:1.35}",
        ".ty-home-answers dd{font-size:13px;line-height:1.5;margin:0}",
        ".ty-adventure-panel .ty-home-answers a{text-decoration:underline;text-underline-offset:2px;font-weight:650}",
        ".ty-home-answers dl>div:last-child{grid-column:1/-1}",
        ".ty-inside-feature .ty-inside-follow{display:inline-flex;align-items:center;min-height:44px;font-size:14px;font-weight:700;color:#574196;text-decoration:underline}",
        "body.b3-home.b3-dark .ty-inside-feature .ty-inside-follow{color:#f2e9ff}",
        "body.b3-home .ty-adventure .b3-dashboard-teaser .ty-dashboard-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;border:1px solid #c4e5ec;border-radius:var(--ty-radius-card,20px);padding:4px 12px 4px 4px;background:linear-gradient(115deg,#ecfbfd,#f4f6ff);box-shadow:0 8px 24px #0b53651a}",
        "body.b3-home .ty-adventure .ty-dashboard-actions .b3-dashboard-card{flex:1 1 270px;min-width:0;box-shadow:none;background:transparent;border:0}",
        "body.b3-home .ty-adventure .ty-dashboard-actions .ty-card-guide{flex:0 1 auto;max-width:100%;margin:4px 0}",
        "@media(max-width:680px){.ty-home-answers dl{grid-template-columns:minmax(0,1fr)}body.b3-home .ty-adventure .b3-dashboard-teaser .ty-dashboard-actions{padding:4px 10px 10px;justify-content:flex-end}body.b3-home .ty-adventure .ty-dashboard-actions .b3-dashboard-card{flex-basis:100%}}",
        "body.b3-home.b3-dark .ty-adventure .b3-dashboard-teaser .ty-dashboard-actions{background:#283c50;border-color:#7896ac}",
        "body.b3-home.b3-dark .ty-adventure .ty-dashboard-actions .b3-dashboard-card-copy :is(strong,span,small){color:#f3f8ff!important}"
      ]
    },
    {
      "start": 190,
      "target": 206,
      "before": [
        "</ol></section>",
        "<aside class=\"ty-adventure-panel ty-inside-feature\" aria-labelledby=\"ty-inside-feature-title\"><img class=\"ty-inside-feature-photo\" src=\"/assets/toolya/inside/romi-toolya-toolina.webp\" width=\"640\" height=\"360\" loading=\"lazy\" decoding=\"async\" alt=\"\"><span class=\"ty-inside-feature-kicker\">Hinter den Kulissen</span><h2 id=\"ty-inside-feature-title\">Toolya Inside</h2><p>Die Menschen, Geschichten und kleinen Alltagsabenteuer hinter deinen Tools. Entdecke unser persönliches Magazin.</p><a class=\"ty-inside-feature-link\" href=\"/hautnah/\">Toolya Inside entdecken <span aria-hidden=\"true\">→</span></a></aside>"
      ],
      "after": [
        "</ol>",
        "<div class=\"ty-home-answers\" aria-labelledby=\"ty-answers-title\"><h3 id=\"ty-answers-title\">Toolya auf einen Blick</h3><dl><div><dt>Was ist Toolya?</dt><dd>Toolya ist eine Sammlung kostenloser Online-Tools für Finanzen, Haushalt, Organisation und unterwegs. <a href=\"#toolDiscovery\">Alle zwölf Tools entdecken</a>.</dd></div><div><dt>Für wen ist Toolya gedacht?</dt><dd>Für alle, die alltägliche Aufgaben einfacher organisieren möchten. Zum Beispiel mit dem <a href=\"/haushaltsbuch/\">Haushaltsbuch</a>, dem <a href=\"/umzugskisten/\">Umzugskisten-Organisator</a> oder der <a href=\"/pflanzenpflege/\">Pflanzenpflege</a>.</dd></div><div><dt>Wie funktioniert Toolya?</dt><dd>Wähle ein Tool, lies die Anleitung und melde dich bei Bedarf an. Markiere Lieblings-Tools mit einem Stern und öffne sie in deinem <a href=\"/dashboard/\">persönlichen Dashboard</a>.</dd></div><div><dt>Wo kann ich Toolya nutzen?</dt><dd>Direkt im Browser auf Smartphone, Tablet oder Computer. <a href=\"#toolDiscovery\">Zur Toolübersicht</a> – ohne eine native App installieren zu müssen.</dd></div><div><dt>Wann hilft mir Toolya?</dt><dd>Immer dann, wenn du etwas organisieren, Kosten berechnen oder Erinnerungen im Blick behalten möchtest. <a href=\"/toolya-dashboard/\">So funktioniert das Dashboard</a>.</dd></div></dl></div>",
        "</section>",
        "<aside class=\"ty-adventure-panel ty-inside-feature\" aria-labelledby=\"ty-inside-feature-title\"><img class=\"ty-inside-feature-photo\" src=\"/assets/toolya/inside/romi-toolya-toolina.webp\" width=\"640\" height=\"360\" loading=\"lazy\" decoding=\"async\" alt=\"\"><span class=\"ty-inside-feature-kicker\">Hinter den Kulissen</span><h2 id=\"ty-inside-feature-title\">Toolya Inside</h2><p>Die Menschen, Geschichten und kleinen Alltagsabenteuer hinter deinen Tools. Entdecke unser persönliches Magazin.</p><a class=\"ty-inside-feature-link\" href=\"/hautnah/\">Toolya Inside entdecken <span aria-hidden=\"true\">→</span></a><a class=\"ty-inside-follow\" href=\"/hautnah/#toolya-folgen\">Toolya folgen</a></aside>"
      ]
    },
    {
      "start": 194,
      "target": 212,
      "before": [],
      "after": [
        " <div class=\"ty-dashboard-actions\">"
      ]
    },
    {
      "start": 199,
      "target": 218,
      "before": [],
      "after": [
        "  <a class=\"ty-card-guide ty-dashboard-guide\" href=\"/toolya-dashboard/\"><span aria-hidden=\"true\">▤</span> Anleitung zum Dashboard</a>",
        " </div>"
      ]
    },
    {
      "start": 233,
      "target": 254,
      "before": [
        "<section class=\"ty-inside-teaser\" aria-labelledby=\"ty-inside-title\">",
        "<img src=\"/assets/perf/hero-duo-480.85ad9571e45ed983e03e47d06062fe4f96093292500c0f41d36e77690fac4d7b.webp\" width=\"480\" height=\"325\" loading=\"lazy\" decoding=\"async\" alt=\"Toolya und Toolina\">",
        "<div><span class=\"ty-inside-kicker\">HINTER DEN KULISSEN</span><h2 id=\"ty-inside-title\">Toolya Inside</h2><p>Hinter jedem kleinen Helfer steckt eine Geschichte. Entdecke die Menschen, Geschichten und kleinen Katastrophen hinter Toolya.</p><a class=\"ty-inside-cta\" href=\"/hautnah/\">Entdecke unsere Welt <span aria-hidden=\"true\">→</span></a> <a class=\"inline-flex items-center px-3 py-3 text-sm font-semibold underline\" href=\"/hautnah/#toolya-folgen\">Toolya folgen</a></div>",
        "</section>",
        "    <section class=\"ty-guides container mx-auto px-4 max-w-7xl\" id=\"dashboard-anleitung\" aria-labelledby=\"guides-title\"><h2 class=\"b3-section-heading\" id=\"guides-title\">Dein Dashboard kennenlernen</h2><p class=\"ty-guides-description\">Favoriten, Aufgaben und Erinnerungen an einem Ort verwalten.</p><a class=\"ty-card-guide\" href=\"/toolya-dashboard/\">Anleitung zum Dashboard</a></section>",
        "    </main>"
      ],
      "after": [
        "        </main>"
      ]
    }
  ],
  "en/index.html": [
    {
      "start": 139,
      "target": 139,
      "before": [],
      "after": [
        ".ty-home-answers{margin-top:20px;padding-top:16px;border-top:1px solid #dce5f0}",
        ".ty-home-answers h3{margin:0 0 10px;font-size:17px;font-weight:800}",
        ".ty-home-answers dl{margin:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 16px}",
        ".ty-home-answers dl>div{min-width:0;padding:10px 12px;border-radius:12px;background:#f6f9ff}",
        ".ty-home-answers dt{font-size:14px;font-weight:800;margin:0 0 4px;line-height:1.35}",
        ".ty-home-answers dd{font-size:13px;line-height:1.5;margin:0}",
        ".ty-adventure-panel .ty-home-answers a{text-decoration:underline;text-underline-offset:2px;font-weight:650}",
        ".ty-home-answers dl>div:last-child{grid-column:1/-1}",
        ".ty-inside-feature .ty-inside-follow{display:inline-flex;align-items:center;min-height:44px;font-size:14px;font-weight:700;color:#574196;text-decoration:underline}",
        "body.b3-home.b3-dark .ty-inside-feature .ty-inside-follow{color:#f2e9ff}",
        "body.b3-home .ty-adventure .b3-dashboard-teaser .ty-dashboard-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;border:1px solid #c4e5ec;border-radius:var(--ty-radius-card,20px);padding:4px 12px 4px 4px;background:linear-gradient(115deg,#ecfbfd,#f4f6ff);box-shadow:0 8px 24px #0b53651a}",
        "body.b3-home .ty-adventure .ty-dashboard-actions .b3-dashboard-card{flex:1 1 270px;min-width:0;box-shadow:none;background:transparent;border:0}",
        "body.b3-home .ty-adventure .ty-dashboard-actions .ty-card-guide{flex:0 1 auto;max-width:100%;margin:4px 0}",
        "@media(max-width:680px){.ty-home-answers dl{grid-template-columns:minmax(0,1fr)}body.b3-home .ty-adventure .b3-dashboard-teaser .ty-dashboard-actions{padding:4px 10px 10px;justify-content:flex-end}body.b3-home .ty-adventure .ty-dashboard-actions .b3-dashboard-card{flex-basis:100%}}",
        "body.b3-home.b3-dark .ty-adventure .b3-dashboard-teaser .ty-dashboard-actions{background:#283c50;border-color:#7896ac}",
        "body.b3-home.b3-dark .ty-adventure .ty-dashboard-actions .b3-dashboard-card-copy :is(strong,span,small){color:#f3f8ff!important}"
      ]
    },
    {
      "start": 190,
      "target": 206,
      "before": [
        "</ol></section>",
        "<aside class=\"ty-adventure-panel ty-inside-feature\" aria-labelledby=\"ty-inside-feature-title\"><img class=\"ty-inside-feature-photo\" src=\"/assets/toolya/inside/romi-toolya-toolina.webp\" width=\"640\" height=\"360\" loading=\"lazy\" decoding=\"async\" alt=\"\"><span class=\"ty-inside-feature-kicker\">Behind the scenes</span><h2 id=\"ty-inside-feature-title\">Toolya Inside</h2><p>The people, stories and little everyday adventures behind your tools. Discover our personal magazine.</p><a class=\"ty-inside-feature-link\" href=\"/en/unplugged/\">Discover Toolya Inside <span aria-hidden=\"true\">→</span></a></aside>"
      ],
      "after": [
        "</ol>",
        "<div class=\"ty-home-answers\" aria-labelledby=\"ty-answers-title\"><h3 id=\"ty-answers-title\">Toolya at a glance</h3><dl><div><dt>What is Toolya?</dt><dd>Toolya is a collection of free online tools for everyday finances, home, organisation and travel. <a href=\"#toolDiscovery\">Explore all twelve tools</a>.</dd></div><div><dt>Who is Toolya for?</dt><dd>For anyone who wants to organise everyday tasks, from household budgeting to moving and plant care. See the <a href=\"/en/household-budget/\">household budget guide</a>, <a href=\"/en/moving-boxes/\">moving guide</a> and <a href=\"/en/plant-care/\">plant care guide</a>.</dd></div><div><dt>How does Toolya work?</dt><dd>Choose a tool, read its guide and sign in where required. Save favourite tools with a star and open them in your <a href=\"/dashboard/?lang=en\">personal dashboard</a>.</dd></div><div><dt>Where can I use Toolya?</dt><dd>Directly in a browser on your phone, tablet or computer. <a href=\"#toolDiscovery\">Open the tool overview</a> without installing a native app.</dd></div><div><dt>When can I use Toolya?</dt><dd>Whenever you need to organise something, calculate costs or review reminders. <a href=\"/en/toolya-dashboard/\">Learn how the dashboard works</a>.</dd></div></dl></div>",
        "</section>",
        "<aside class=\"ty-adventure-panel ty-inside-feature\" aria-labelledby=\"ty-inside-feature-title\"><img class=\"ty-inside-feature-photo\" src=\"/assets/toolya/inside/romi-toolya-toolina.webp\" width=\"640\" height=\"360\" loading=\"lazy\" decoding=\"async\" alt=\"\"><span class=\"ty-inside-feature-kicker\">Behind the scenes</span><h2 id=\"ty-inside-feature-title\">Toolya Inside</h2><p>The people, stories and little everyday adventures behind your tools. Discover our personal magazine.</p><a class=\"ty-inside-feature-link\" href=\"/en/unplugged/\">Discover Toolya Inside <span aria-hidden=\"true\">→</span></a><a class=\"ty-inside-follow\" href=\"/en/unplugged/#toolya-folgen\">Follow Toolya</a></aside>"
      ]
    },
    {
      "start": 194,
      "target": 212,
      "before": [],
      "after": [
        " <div class=\"ty-dashboard-actions\">"
      ]
    },
    {
      "start": 199,
      "target": 218,
      "before": [],
      "after": [
        "  <a class=\"ty-card-guide ty-dashboard-guide\" href=\"/en/toolya-dashboard/\"><span aria-hidden=\"true\">▤</span> Dashboard guide</a>",
        " </div>"
      ]
    },
    {
      "start": 234,
      "target": 255,
      "before": [
        "<section class=\"ty-inside-teaser\" aria-labelledby=\"ty-inside-title\">",
        "<img src=\"/assets/perf/hero-duo-480.85ad9571e45ed983e03e47d06062fe4f96093292500c0f41d36e77690fac4d7b.webp\" width=\"480\" height=\"325\" loading=\"lazy\" decoding=\"async\" alt=\"Toolya and Toolina\">",
        "<div><span class=\"ty-inside-kicker\">BEHIND THE SCENES</span><h2 id=\"ty-inside-title\">Toolya Inside</h2><p>Behind every little tool, there's a story. Meet the people, stories and little disasters behind Toolya.</p><a class=\"ty-inside-cta\" href=\"/en/unplugged/\">Discover our world <span aria-hidden=\"true\">→</span></a> <a class=\"inline-flex items-center px-3 py-3 text-sm font-semibold underline\" href=\"/en/unplugged/#toolya-folgen\">Follow Toolya</a></div>",
        "</section>"
      ],
      "after": []
    },
    {
      "start": 239,
      "target": 256,
      "before": [
        "<section class=\"ty-guides container mx-auto px-4 max-w-7xl\" id=\"dashboard-anleitung\" aria-labelledby=\"guides-title\"><h2 class=\"b3-section-heading\" id=\"guides-title\">Get to know your dashboard</h2><p class=\"ty-guides-description\">Manage favourites, tasks and reminders in one place.</p><a class=\"ty-card-guide\" href=\"/en/toolya-dashboard/\">Dashboard guide</a></section>"
      ],
      "after": []
    }
  ]
};
const root=path.resolve(process.argv[2]||'');
assert.ok(process.argv[2]&&root!==process.cwd(),'isolated snapshot required');
function apply(source,ops,reverse=false){
 const lines=source.split('\n');
 for(const op of [...ops].reverse()){
  const start=reverse?op.target:op.start,before=reverse?op.after:op.before,after=reverse?op.before:op.after;
  assert.deepEqual(lines.slice(start,start+before.length),before,'unexpected redesign source at '+start);
  lines.splice(start,before.length,...after);
 }
 return lines.join('\n');
}
for(const [file,ops] of Object.entries(patch)){
 const p=path.join(root,file);const original=fs.readFileSync(p,'utf8');
 if(process.argv[3]==='--normalize-current'){
  let current=original;
  try{apply(current,ops,true);}catch{current=apply(original,transition[file]);apply(current,ops,true);}
  fs.writeFileSync(p,current);
 }else fs.writeFileSync(p,apply(original,ops,process.argv[3]==='--reverse'));
}
