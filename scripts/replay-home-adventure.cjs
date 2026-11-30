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
        ".ty-home-answers h3{margin:0 0 5px;font-size:clamp(17px,2vw,21px);font-weight:850}",
        ".ty-home-answers>p{margin:0 0 14px;font-size:13px;line-height:1.5;color:#46536d}",
        ".ty-question-cloud{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:7px;list-style:none;padding:0;margin:0}",
        ".ty-question-cloud li{max-width:100%;min-width:0}",
        ".ty-adventure-panel .ty-question-cloud a{--chip-bg:#edf5ff;--chip-ink:#254771;display:inline-flex;align-items:center;min-height:44px;max-width:100%;padding:8px 13px;border-radius:20px;background:var(--chip-bg);color:var(--chip-ink);font-size:clamp(12px,1.05vw,14px);font-weight:650;line-height:1.35;overflow-wrap:anywhere;border:1px solid currentColor;text-decoration:none;transition:box-shadow .16s,background .16s}",
        ".ty-question-cloud .q-green a{--chip-bg:#e9f8e9;--chip-ink:#245a3e}.ty-question-cloud .q-purple a{--chip-bg:#f1e8ff;--chip-ink:#5c3a86}.ty-question-cloud .q-blue a{--chip-bg:#e6f0ff;--chip-ink:#254b83}.ty-question-cloud .q-rose a{--chip-bg:#ffeaf1;--chip-ink:#85405b}.ty-question-cloud .q-amber a{--chip-bg:#fff2db;--chip-ink:#7b4c1c}.ty-question-cloud .q-teal a{--chip-bg:#e0f6f5;--chip-ink:#165c65}",
        ".ty-question-cloud li:nth-child(5n+1) a,.ty-question-cloud li:nth-child(7n+2) a{font-size:clamp(13px,1.25vw,16px);font-weight:800}",
        ".ty-adventure-panel .ty-question-cloud a:hover{box-shadow:0 3px 8px #26386b26;text-decoration:underline;text-underline-offset:2px}",
        ".ty-adventure-panel .ty-question-cloud a:focus-visible{outline:3px solid #008b91;outline-offset:3px}",
        "@media(max-width:680px){.ty-question-cloud{justify-content:flex-start;gap:6px}.ty-adventure-panel .ty-question-cloud a{padding:8px 11px}}",
        "@media(prefers-reduced-motion:reduce){.ty-adventure-panel .ty-question-cloud a{transition:none}}",
        ".ty-inside-feature .ty-inside-follow{display:inline-flex;align-items:center;min-height:44px;font-size:14px;font-weight:700;color:#574196;text-decoration:underline}",
        "body.b3-home.b3-dark .ty-inside-feature .ty-inside-follow{color:#f2e9ff}",
        "body.b3-home .ty-adventure .b3-dashboard-teaser .ty-dashboard-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;border:1px solid #c4e5ec;border-radius:var(--ty-radius-card,20px);padding:4px 12px 4px 4px;background:linear-gradient(115deg,#ecfbfd,#f4f6ff);box-shadow:0 8px 24px #0b53651a}",
        "body.b3-home .ty-adventure .ty-dashboard-actions .b3-dashboard-card{flex:1 1 270px;min-width:0;box-shadow:none;background:transparent;border:0}",
        "body.b3-home .ty-adventure .ty-dashboard-actions .ty-card-guide{flex:0 1 auto;max-width:100%;margin:4px 0}",
        "@media(max-width:680px){body.b3-home .ty-adventure .b3-dashboard-teaser .ty-dashboard-actions{padding:4px 10px 10px;justify-content:flex-end}body.b3-home .ty-adventure .ty-dashboard-actions .b3-dashboard-card{flex-basis:100%}}",
        "body.b3-home.b3-dark .ty-adventure .b3-dashboard-teaser .ty-dashboard-actions{background:#283c50;border-color:#7896ac}",
        "body.b3-home.b3-dark .ty-adventure .ty-dashboard-actions .b3-dashboard-card-copy :is(strong,span,small){color:#f3f8ff!important}"
      ]
    },
    {
      "start": 190,
      "target": 210,
      "before": [
        "</ol></section>",
        "<aside class=\"ty-adventure-panel ty-inside-feature\" aria-labelledby=\"ty-inside-feature-title\"><img class=\"ty-inside-feature-photo\" src=\"/assets/toolya/inside/romi-toolya-toolina.webp\" width=\"640\" height=\"360\" loading=\"lazy\" decoding=\"async\" alt=\"\"><span class=\"ty-inside-feature-kicker\">Hinter den Kulissen</span><h2 id=\"ty-inside-feature-title\">Toolya Inside</h2><p>Die Menschen, Geschichten und kleinen Alltagsabenteuer hinter deinen Tools. Entdecke unser persönliches Magazin.</p><a class=\"ty-inside-feature-link\" href=\"/hautnah/\">Toolya Inside entdecken <span aria-hidden=\"true\">→</span></a></aside>"
      ],
      "after": [
        "</ol>",
        "<div class=\"ty-home-answers\" aria-labelledby=\"ty-answers-title\"><h3 id=\"ty-answers-title\">Alltagsfragen, passende Tools</h3><p>Finde die passende Anleitung zu deiner Frage – von Pflanzenpflege über Haushaltsbudget bis zu Wunschlisten.</p>",
        "<ul class=\"ty-question-cloud\">",
        "<li class=\"q-green\" data-question-tool=\"plants\"><a href=\"/pflanzenpflege/#duengen\">Wie oft muss ich meine Pflanze düngen?</a></li>",
        "<li class=\"q-purple\" data-question-tool=\"wishlist\"><a href=\"/amazon-wunschliste-veroeffentlichen/\">Wo finde ich Amazon-Wunschlisten?</a></li>",
        "<li class=\"q-blue\" data-question-tool=\"car\"><a href=\"/autokosten/\">Was kostet mich mein Auto pro Monat?</a></li>",
        "<li class=\"q-rose\" data-question-tool=\"baking\"><a href=\"/backform-rechner/\">Wie rechne ich ein Rezept auf eine andere Backform um?</a></li>",
        "<li class=\"q-amber\" data-question-tool=\"moving\"><a href=\"/umzugskisten/\">Wie beschrifte ich Umzugskisten richtig?</a></li>",
        "<li class=\"q-teal\" data-question-tool=\"budget\"><a href=\"/haushaltsbuch/\">Wie führe ich ein Haushaltsbuch?</a></li>",
        "<li class=\"q-blue\" data-question-tool=\"parking\"><a href=\"/parkplatz-merker/\">Wo habe ich mein Auto geparkt?</a></li>",
        "<li class=\"q-rose\" data-question-tool=\"pets\"><a href=\"/tiergesundheit/\">Wie behalte ich die Impfungen meines Hundes im Blick?</a></li>",
        "<li class=\"q-amber\" data-question-tool=\"wg\"><a href=\"/wg-organisator/\">Wie teile ich WG-Ausgaben fair auf?</a></li>",
        "<li class=\"q-teal\" data-question-tool=\"meters\"><a href=\"/zaehlerstaende/\">Wie berechne ich meinen Stromverbrauch aus Zählerständen?</a></li>",
        "<li class=\"q-purple\" data-question-tool=\"estate\"><a href=\"/digitaler-nachlass/\">Was gehört in einen digitalen Nachlass?</a></li>",
        "<li class=\"q-green\" data-question-tool=\"loans\"><a href=\"/verliehene-dinge/\">Wie behalte ich verliehene Gegenstände im Blick?</a></li>",
        "<li class=\"q-rose\" data-question-tool=\"wishlist\"><a href=\"/amazon-wunschliste-veroeffentlichen/\">Wie kann ich meine Amazon-Wunschliste teilen?</a></li>",
        "<li class=\"q-green\" data-question-tool=\"plants\"><a href=\"/pflanzenpflege/\">Wie oft sollte ich Zimmerpflanzen gießen?</a></li>",
        "<li class=\"q-teal\" data-question-tool=\"budget\"><a href=\"/haushaltsbuch/\">Wie plane ich mein monatliches Haushaltsbudget?</a></li>",
        "<li class=\"q-amber\" data-question-tool=\"baking\"><a href=\"/backform-rechner/\">Wie rechne ich eine Springform von 26 auf 28 cm um?</a></li>",
        "<li class=\"q-blue\" data-question-tool=\"parking\"><a href=\"/parkplatz-merker/\">Wie finde ich mein Auto im Parkhaus wieder?</a></li>",
        "<li class=\"q-purple\" data-question-tool=\"estate\"><a href=\"/digitaler-nachlass/\">Wie organisiere ich meinen digitalen Nachlass?</a></li>",
        "<li class=\"q-amber\" data-question-tool=\"moving\"><a href=\"/umzugskisten/\">Wie erstelle ich QR-Etiketten für Umzugskisten?</a></li>",
        "<li class=\"q-rose\" data-question-tool=\"pets\"><a href=\"/tiergesundheit/\">Wie dokumentiere ich Tierarztbesuche und Kosten?</a></li>",
        "<li class=\"q-blue\" data-question-tool=\"car\"><a href=\"/autokosten/\">Wie berechne ich meine Autokosten pro Kilometer?</a></li>",
        "<li class=\"q-green\" data-question-tool=\"wg\"><a href=\"/wg-organisator/\">Wie erstelle ich einen Putzplan für die WG?</a></li>",
        "<li class=\"q-purple\" data-question-tool=\"loans\"><a href=\"/verliehene-dinge/\">Wie erstelle ich eine Liste für verliehene Dinge?</a></li>",
        "<li class=\"q-teal\" data-question-tool=\"meters\"><a href=\"/zaehlerstaende/\">Welche Zählerstände brauche ich bei der Wohnungsübergabe?</a></li>",
        "</ul></div>",
        "</section>",
        "<aside class=\"ty-adventure-panel ty-inside-feature\" aria-labelledby=\"ty-inside-feature-title\"><img class=\"ty-inside-feature-photo\" src=\"/assets/toolya/inside/romi-toolya-toolina.webp\" width=\"640\" height=\"360\" loading=\"lazy\" decoding=\"async\" alt=\"\"><span class=\"ty-inside-feature-kicker\">Hinter den Kulissen</span><h2 id=\"ty-inside-feature-title\">Toolya Inside</h2><p>Die Menschen, Geschichten und kleinen Alltagsabenteuer hinter deinen Tools. Entdecke unser persönliches Magazin.</p><a class=\"ty-inside-feature-link\" href=\"/hautnah/\">Toolya Inside entdecken <span aria-hidden=\"true\">→</span></a><a class=\"ty-inside-follow\" href=\"/hautnah/#toolya-folgen\">Toolya folgen</a></aside>"
      ]
    },
    {
      "start": 194,
      "target": 242,
      "before": [],
      "after": [
        " <div class=\"ty-dashboard-actions\">"
      ]
    },
    {
      "start": 199,
      "target": 248,
      "before": [],
      "after": [
        "  <a class=\"ty-card-guide ty-dashboard-guide\" href=\"/toolya-dashboard/\"><span aria-hidden=\"true\">▤</span> Anleitung zum Dashboard</a>",
        " </div>"
      ]
    },
    {
      "start": 233,
      "target": 284,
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
        ".ty-home-answers h3{margin:0 0 5px;font-size:clamp(17px,2vw,21px);font-weight:850}",
        ".ty-home-answers>p{margin:0 0 14px;font-size:13px;line-height:1.5;color:#46536d}",
        ".ty-question-cloud{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:7px;list-style:none;padding:0;margin:0}",
        ".ty-question-cloud li{max-width:100%;min-width:0}",
        ".ty-adventure-panel .ty-question-cloud a{--chip-bg:#edf5ff;--chip-ink:#254771;display:inline-flex;align-items:center;min-height:44px;max-width:100%;padding:8px 13px;border-radius:20px;background:var(--chip-bg);color:var(--chip-ink);font-size:clamp(12px,1.05vw,14px);font-weight:650;line-height:1.35;overflow-wrap:anywhere;border:1px solid currentColor;text-decoration:none;transition:box-shadow .16s,background .16s}",
        ".ty-question-cloud .q-green a{--chip-bg:#e9f8e9;--chip-ink:#245a3e}.ty-question-cloud .q-purple a{--chip-bg:#f1e8ff;--chip-ink:#5c3a86}.ty-question-cloud .q-blue a{--chip-bg:#e6f0ff;--chip-ink:#254b83}.ty-question-cloud .q-rose a{--chip-bg:#ffeaf1;--chip-ink:#85405b}.ty-question-cloud .q-amber a{--chip-bg:#fff2db;--chip-ink:#7b4c1c}.ty-question-cloud .q-teal a{--chip-bg:#e0f6f5;--chip-ink:#165c65}",
        ".ty-question-cloud li:nth-child(5n+1) a,.ty-question-cloud li:nth-child(7n+2) a{font-size:clamp(13px,1.25vw,16px);font-weight:800}",
        ".ty-adventure-panel .ty-question-cloud a:hover{box-shadow:0 3px 8px #26386b26;text-decoration:underline;text-underline-offset:2px}",
        ".ty-adventure-panel .ty-question-cloud a:focus-visible{outline:3px solid #008b91;outline-offset:3px}",
        "@media(max-width:680px){.ty-question-cloud{justify-content:flex-start;gap:6px}.ty-adventure-panel .ty-question-cloud a{padding:8px 11px}}",
        "@media(prefers-reduced-motion:reduce){.ty-adventure-panel .ty-question-cloud a{transition:none}}",
        ".ty-inside-feature .ty-inside-follow{display:inline-flex;align-items:center;min-height:44px;font-size:14px;font-weight:700;color:#574196;text-decoration:underline}",
        "body.b3-home.b3-dark .ty-inside-feature .ty-inside-follow{color:#f2e9ff}",
        "body.b3-home .ty-adventure .b3-dashboard-teaser .ty-dashboard-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;border:1px solid #c4e5ec;border-radius:var(--ty-radius-card,20px);padding:4px 12px 4px 4px;background:linear-gradient(115deg,#ecfbfd,#f4f6ff);box-shadow:0 8px 24px #0b53651a}",
        "body.b3-home .ty-adventure .ty-dashboard-actions .b3-dashboard-card{flex:1 1 270px;min-width:0;box-shadow:none;background:transparent;border:0}",
        "body.b3-home .ty-adventure .ty-dashboard-actions .ty-card-guide{flex:0 1 auto;max-width:100%;margin:4px 0}",
        "@media(max-width:680px){body.b3-home .ty-adventure .b3-dashboard-teaser .ty-dashboard-actions{padding:4px 10px 10px;justify-content:flex-end}body.b3-home .ty-adventure .ty-dashboard-actions .b3-dashboard-card{flex-basis:100%}}",
        "body.b3-home.b3-dark .ty-adventure .b3-dashboard-teaser .ty-dashboard-actions{background:#283c50;border-color:#7896ac}",
        "body.b3-home.b3-dark .ty-adventure .ty-dashboard-actions .b3-dashboard-card-copy :is(strong,span,small){color:#f3f8ff!important}"
      ]
    },
    {
      "start": 190,
      "target": 210,
      "before": [
        "</ol></section>",
        "<aside class=\"ty-adventure-panel ty-inside-feature\" aria-labelledby=\"ty-inside-feature-title\"><img class=\"ty-inside-feature-photo\" src=\"/assets/toolya/inside/romi-toolya-toolina.webp\" width=\"640\" height=\"360\" loading=\"lazy\" decoding=\"async\" alt=\"\"><span class=\"ty-inside-feature-kicker\">Behind the scenes</span><h2 id=\"ty-inside-feature-title\">Toolya Inside</h2><p>The people, stories and little everyday adventures behind your tools. Discover our personal magazine.</p><a class=\"ty-inside-feature-link\" href=\"/en/unplugged/\">Discover Toolya Inside <span aria-hidden=\"true\">→</span></a></aside>"
      ],
      "after": [
        "</ol>",
        "<div class=\"ty-home-answers\" aria-labelledby=\"ty-answers-title\"><h3 id=\"ty-answers-title\">Everyday questions, useful tools</h3><p>Find the right guide for your question – from plant care to household budgets and wish lists.</p>",
        "<ul class=\"ty-question-cloud\">",
        "<li class=\"q-green\" data-question-tool=\"plants\"><a href=\"/en/plant-care/#duengen\">How often should I fertilise my houseplants?</a></li>",
        "<li class=\"q-purple\" data-question-tool=\"wishlist\"><a href=\"/en/publish-amazon-wishlist/\">Where can I find Amazon wish lists?</a></li>",
        "<li class=\"q-blue\" data-question-tool=\"car\"><a href=\"/en/vehicle-costs/\">How much does my car cost per month?</a></li>",
        "<li class=\"q-rose\" data-question-tool=\"baking\"><a href=\"/en/cake-pan-calculator/\">How do I convert a recipe for a different cake tin?</a></li>",
        "<li class=\"q-amber\" data-question-tool=\"moving\"><a href=\"/en/moving-boxes/\">How should I label moving boxes?</a></li>",
        "<li class=\"q-teal\" data-question-tool=\"budget\"><a href=\"/en/household-budget/\">How do I keep a household budget?</a></li>",
        "<li class=\"q-blue\" data-question-tool=\"parking\"><a href=\"/en/parking-spot/\">Where did I park my car?</a></li>",
        "<li class=\"q-rose\" data-question-tool=\"pets\"><a href=\"/en/pet-health/\">How can I keep track of my dog's vaccinations?</a></li>",
        "<li class=\"q-amber\" data-question-tool=\"wg\"><a href=\"/en/roommate-organizer/\">How do I split shared household expenses fairly?</a></li>",
        "<li class=\"q-teal\" data-question-tool=\"meters\"><a href=\"/en/meter-readings/\">How do I calculate electricity usage from meter readings?</a></li>",
        "<li class=\"q-purple\" data-question-tool=\"estate\"><a href=\"/en/digital-estate/\">What should a digital estate include?</a></li>",
        "<li class=\"q-green\" data-question-tool=\"loans\"><a href=\"/en/lent-items/\">How can I keep track of things I lend?</a></li>",
        "<li class=\"q-rose\" data-question-tool=\"wishlist\"><a href=\"/en/publish-amazon-wishlist/\">How do I share my Amazon wish list?</a></li>",
        "<li class=\"q-green\" data-question-tool=\"plants\"><a href=\"/en/plant-care/\">How often should I water my houseplants?</a></li>",
        "<li class=\"q-teal\" data-question-tool=\"budget\"><a href=\"/en/household-budget/\">How do I plan my monthly household budget?</a></li>",
        "<li class=\"q-amber\" data-question-tool=\"baking\"><a href=\"/en/cake-pan-calculator/\">How do I convert a 26 cm cake tin recipe to 28 cm?</a></li>",
        "<li class=\"q-blue\" data-question-tool=\"parking\"><a href=\"/en/parking-spot/\">How do I find my car in a car park?</a></li>",
        "<li class=\"q-purple\" data-question-tool=\"estate\"><a href=\"/en/digital-estate/\">How do I organise my digital estate?</a></li>",
        "<li class=\"q-amber\" data-question-tool=\"moving\"><a href=\"/en/moving-boxes/\">How do I create QR labels for moving boxes?</a></li>",
        "<li class=\"q-rose\" data-question-tool=\"pets\"><a href=\"/en/pet-health/\">How do I track vet visits and expenses?</a></li>",
        "<li class=\"q-blue\" data-question-tool=\"car\"><a href=\"/en/vehicle-costs/\">How do I calculate my car costs per kilometre?</a></li>",
        "<li class=\"q-green\" data-question-tool=\"wg\"><a href=\"/en/roommate-organizer/\">How do I create a cleaning rota for my shared flat?</a></li>",
        "<li class=\"q-purple\" data-question-tool=\"loans\"><a href=\"/en/lent-items/\">How do I make a list of items I have lent?</a></li>",
        "<li class=\"q-teal\" data-question-tool=\"meters\"><a href=\"/en/meter-readings/\">Which meter readings do I need when moving out?</a></li>",
        "</ul></div>",
        "</section>",
        "<aside class=\"ty-adventure-panel ty-inside-feature\" aria-labelledby=\"ty-inside-feature-title\"><img class=\"ty-inside-feature-photo\" src=\"/assets/toolya/inside/romi-toolya-toolina.webp\" width=\"640\" height=\"360\" loading=\"lazy\" decoding=\"async\" alt=\"\"><span class=\"ty-inside-feature-kicker\">Behind the scenes</span><h2 id=\"ty-inside-feature-title\">Toolya Inside</h2><p>The people, stories and little everyday adventures behind your tools. Discover our personal magazine.</p><a class=\"ty-inside-feature-link\" href=\"/en/unplugged/\">Discover Toolya Inside <span aria-hidden=\"true\">→</span></a><a class=\"ty-inside-follow\" href=\"/en/unplugged/#toolya-folgen\">Follow Toolya</a></aside>"
      ]
    },
    {
      "start": 194,
      "target": 242,
      "before": [],
      "after": [
        " <div class=\"ty-dashboard-actions\">"
      ]
    },
    {
      "start": 199,
      "target": 248,
      "before": [],
      "after": [
        "  <a class=\"ty-card-guide ty-dashboard-guide\" href=\"/en/toolya-dashboard/\"><span aria-hidden=\"true\">▤</span> Dashboard guide</a>",
        " </div>"
      ]
    },
    {
      "start": 234,
      "target": 285,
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
      "target": 286,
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
