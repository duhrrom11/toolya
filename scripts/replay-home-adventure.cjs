// Exact approved homepage redesign; historical performance snapshots only.
// Validate all replaced lines and exact resulting content, never deploy.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const patch=require('../docs/home-adventure-replay.json');
const transition={
  "index.html": [
    {
      "start": 139,
      "target": 139,
      "before": [
        ".ty-home-answers{margin-top:20px;padding-top:16px;border-top:1px solid #dce5f0}",
        ".ty-home-answers h3{margin:0 0 5px;font-size:clamp(17px,2vw,21px);font-weight:850}",
        ".ty-home-answers>p{margin:0 0 14px;font-size:13px;line-height:1.5;color:#46536d}"
      ],
      "after": [
        "body.b3-home main .ty-home-answers{margin:24px 0 0;padding:clamp(16px,2.4vw,28px);border:1px solid #dce5f0;border-radius:22px;background:#fff;color:#17173f;box-shadow:0 6px 20px #26386b0d;min-width:0}",
        ".ty-home-answers h2{margin:0 0 5px;font-size:clamp(19px,2vw,24px);font-weight:850}",
        ".ty-home-answers>p{margin:0 0 14px;font-size:14px;line-height:1.5;color:#46536d}",
        ".ty-question-more{margin-top:12px}",
        ".ty-question-more summary{display:flex;align-items:center;justify-content:center;gap:8px;list-style:none;min-height:44px;padding:8px 14px;border:1px solid #a2c6cd;border-radius:12px;background:#f1fafb;color:#075b68;font-size:14px;font-weight:750;cursor:pointer;text-align:center}",
        ".ty-question-more summary::-webkit-details-marker{display:none}",
        ".ty-question-more summary::after{content:\"⌄\";font-size:18px;line-height:1}",
        ".ty-question-more[open] summary::after{content:\"⌃\"}",
        ".ty-question-more .ty-question-less-label,.ty-question-more[open] .ty-question-more-label{display:none}",
        ".ty-question-more[open] .ty-question-less-label{display:inline}",
        ".ty-question-more[open] .ty-question-cloud{margin-top:14px}",
        ".ty-question-more summary:focus-visible{outline:3px solid #008b91;outline-offset:3px}",
        "body.b3-home.b3-dark main .ty-home-answers{background:#283c50;border-color:#7896ac;color:#f3f8ff}",
        "body.b3-home.b3-dark .ty-home-answers>p{color:#dbe8f3}",
        "body.b3-home.b3-dark .ty-question-more summary{background:#273c48;border-color:#8ec4cf;color:#e3fcff}"
      ]
    },
    {
      "start": 144,
      "target": 156,
      "before": [
        ".ty-adventure-panel .ty-question-cloud a{--chip-bg:#edf5ff;--chip-ink:#254771;display:inline-flex;align-items:center;min-height:44px;max-width:100%;padding:8px 13px;border-radius:20px;background:var(--chip-bg);color:var(--chip-ink);font-size:clamp(12px,1.05vw,14px);font-weight:650;line-height:1.35;overflow-wrap:anywhere;border:1px solid currentColor;text-decoration:none;transition:box-shadow .16s,background .16s}"
      ],
      "after": [
        ".ty-home-answers .ty-question-cloud a{--chip-bg:#edf5ff;--chip-ink:#254771;display:inline-flex;align-items:center;min-height:44px;max-width:100%;padding:8px 13px;border-radius:20px;background:var(--chip-bg);color:var(--chip-ink);font-size:clamp(12px,1.05vw,14px);font-weight:650;line-height:1.35;overflow-wrap:anywhere;border:1px solid currentColor;text-decoration:none;transition:box-shadow .16s,background .16s}"
      ]
    },
    {
      "start": 147,
      "target": 159,
      "before": [
        ".ty-adventure-panel .ty-question-cloud a:hover{box-shadow:0 3px 8px #26386b26;text-decoration:underline;text-underline-offset:2px}",
        ".ty-adventure-panel .ty-question-cloud a:focus-visible{outline:3px solid #008b91;outline-offset:3px}",
        "@media(max-width:680px){.ty-question-cloud{justify-content:flex-start;gap:6px}.ty-adventure-panel .ty-question-cloud a{padding:8px 11px}}",
        "@media(prefers-reduced-motion:reduce){.ty-adventure-panel .ty-question-cloud a{transition:none}}"
      ],
      "after": [
        ".ty-home-answers .ty-question-cloud a:hover{box-shadow:0 3px 8px #26386b26;text-decoration:underline;text-underline-offset:2px}",
        ".ty-home-answers .ty-question-cloud a:focus-visible{outline:3px solid #008b91;outline-offset:3px}",
        "@media(max-width:680px){.ty-question-cloud{justify-content:flex-start;gap:6px}.ty-home-answers .ty-question-cloud a{padding:8px 11px}}",
        "@media(prefers-reduced-motion:reduce){.ty-home-answers .ty-question-cloud a{transition:none}}"
      ]
    },
    {
      "start": 211,
      "target": 223,
      "before": [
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
        "</ul></div>"
      ],
      "after": []
    },
    {
      "start": 284,
      "target": 269,
      "before": [],
      "after": [
        "<section class=\"ty-home-answers\" aria-labelledby=\"ty-answers-title\">",
        "<h2 id=\"ty-answers-title\">Alltagsfragen entdecken</h2><p>Finde die passende Anleitung zu deiner Frage.</p>",
        "<ul class=\"ty-question-cloud\" aria-label=\"Sechs Fragen zum Einstieg\">",
        "<li class=\"q-green\" data-question-tool=\"plants\"><a href=\"/pflanzenpflege/#duengen\">Wie oft muss ich meine Pflanze düngen?</a></li>",
        "<li class=\"q-purple\" data-question-tool=\"wishlist\"><a href=\"/amazon-wunschliste-veroeffentlichen/\">Wo finde ich Amazon-Wunschlisten?</a></li>",
        "<li class=\"q-blue\" data-question-tool=\"car\"><a href=\"/autokosten/\">Was kostet mich mein Auto pro Monat?</a></li>",
        "<li class=\"q-rose\" data-question-tool=\"baking\"><a href=\"/backform-rechner/\">Wie rechne ich ein Rezept auf eine andere Backform um?</a></li>",
        "<li class=\"q-amber\" data-question-tool=\"moving\"><a href=\"/umzugskisten/\">Wie beschrifte ich Umzugskisten richtig?</a></li>",
        "<li class=\"q-teal\" data-question-tool=\"budget\"><a href=\"/haushaltsbuch/\">Wie führe ich ein Haushaltsbuch?</a></li>",
        "</ul>",
        "<details class=\"ty-question-more\"><summary><span class=\"ty-question-more-label\">18 weitere Fragen entdecken</span><span class=\"ty-question-less-label\">Weniger Fragen anzeigen</span></summary>",
        "<ul class=\"ty-question-cloud\" aria-label=\"Weitere Alltagsfragen\">",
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
        "</ul></details>",
        "</section>"
      ]
    }
  ],
  "en/index.html": [
    {
      "start": 139,
      "target": 139,
      "before": [
        ".ty-home-answers{margin-top:20px;padding-top:16px;border-top:1px solid #dce5f0}",
        ".ty-home-answers h3{margin:0 0 5px;font-size:clamp(17px,2vw,21px);font-weight:850}",
        ".ty-home-answers>p{margin:0 0 14px;font-size:13px;line-height:1.5;color:#46536d}"
      ],
      "after": [
        "body.b3-home main .ty-home-answers{margin:24px 0 0;padding:clamp(16px,2.4vw,28px);border:1px solid #dce5f0;border-radius:22px;background:#fff;color:#17173f;box-shadow:0 6px 20px #26386b0d;min-width:0}",
        ".ty-home-answers h2{margin:0 0 5px;font-size:clamp(19px,2vw,24px);font-weight:850}",
        ".ty-home-answers>p{margin:0 0 14px;font-size:14px;line-height:1.5;color:#46536d}",
        ".ty-question-more{margin-top:12px}",
        ".ty-question-more summary{display:flex;align-items:center;justify-content:center;gap:8px;list-style:none;min-height:44px;padding:8px 14px;border:1px solid #a2c6cd;border-radius:12px;background:#f1fafb;color:#075b68;font-size:14px;font-weight:750;cursor:pointer;text-align:center}",
        ".ty-question-more summary::-webkit-details-marker{display:none}",
        ".ty-question-more summary::after{content:\"⌄\";font-size:18px;line-height:1}",
        ".ty-question-more[open] summary::after{content:\"⌃\"}",
        ".ty-question-more .ty-question-less-label,.ty-question-more[open] .ty-question-more-label{display:none}",
        ".ty-question-more[open] .ty-question-less-label{display:inline}",
        ".ty-question-more[open] .ty-question-cloud{margin-top:14px}",
        ".ty-question-more summary:focus-visible{outline:3px solid #008b91;outline-offset:3px}",
        "body.b3-home.b3-dark main .ty-home-answers{background:#283c50;border-color:#7896ac;color:#f3f8ff}",
        "body.b3-home.b3-dark .ty-home-answers>p{color:#dbe8f3}",
        "body.b3-home.b3-dark .ty-question-more summary{background:#273c48;border-color:#8ec4cf;color:#e3fcff}"
      ]
    },
    {
      "start": 144,
      "target": 156,
      "before": [
        ".ty-adventure-panel .ty-question-cloud a{--chip-bg:#edf5ff;--chip-ink:#254771;display:inline-flex;align-items:center;min-height:44px;max-width:100%;padding:8px 13px;border-radius:20px;background:var(--chip-bg);color:var(--chip-ink);font-size:clamp(12px,1.05vw,14px);font-weight:650;line-height:1.35;overflow-wrap:anywhere;border:1px solid currentColor;text-decoration:none;transition:box-shadow .16s,background .16s}"
      ],
      "after": [
        ".ty-home-answers .ty-question-cloud a{--chip-bg:#edf5ff;--chip-ink:#254771;display:inline-flex;align-items:center;min-height:44px;max-width:100%;padding:8px 13px;border-radius:20px;background:var(--chip-bg);color:var(--chip-ink);font-size:clamp(12px,1.05vw,14px);font-weight:650;line-height:1.35;overflow-wrap:anywhere;border:1px solid currentColor;text-decoration:none;transition:box-shadow .16s,background .16s}"
      ]
    },
    {
      "start": 147,
      "target": 159,
      "before": [
        ".ty-adventure-panel .ty-question-cloud a:hover{box-shadow:0 3px 8px #26386b26;text-decoration:underline;text-underline-offset:2px}",
        ".ty-adventure-panel .ty-question-cloud a:focus-visible{outline:3px solid #008b91;outline-offset:3px}",
        "@media(max-width:680px){.ty-question-cloud{justify-content:flex-start;gap:6px}.ty-adventure-panel .ty-question-cloud a{padding:8px 11px}}",
        "@media(prefers-reduced-motion:reduce){.ty-adventure-panel .ty-question-cloud a{transition:none}}"
      ],
      "after": [
        ".ty-home-answers .ty-question-cloud a:hover{box-shadow:0 3px 8px #26386b26;text-decoration:underline;text-underline-offset:2px}",
        ".ty-home-answers .ty-question-cloud a:focus-visible{outline:3px solid #008b91;outline-offset:3px}",
        "@media(max-width:680px){.ty-question-cloud{justify-content:flex-start;gap:6px}.ty-home-answers .ty-question-cloud a{padding:8px 11px}}",
        "@media(prefers-reduced-motion:reduce){.ty-home-answers .ty-question-cloud a{transition:none}}"
      ]
    },
    {
      "start": 211,
      "target": 223,
      "before": [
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
        "</ul></div>"
      ],
      "after": []
    },
    {
      "start": 286,
      "target": 271,
      "before": [],
      "after": [
        "<section class=\"ty-home-answers\" aria-labelledby=\"ty-answers-title\">",
        "<h2 id=\"ty-answers-title\">Explore everyday questions</h2><p>Find the right guide for your question.</p>",
        "<ul class=\"ty-question-cloud\" aria-label=\"Six questions to get started\">",
        "<li class=\"q-green\" data-question-tool=\"plants\"><a href=\"/en/plant-care/#duengen\">How often should I fertilise my houseplants?</a></li>",
        "<li class=\"q-purple\" data-question-tool=\"wishlist\"><a href=\"/en/publish-amazon-wishlist/\">Where can I find Amazon wish lists?</a></li>",
        "<li class=\"q-blue\" data-question-tool=\"car\"><a href=\"/en/vehicle-costs/\">How much does my car cost per month?</a></li>",
        "<li class=\"q-rose\" data-question-tool=\"baking\"><a href=\"/en/cake-pan-calculator/\">How do I convert a recipe for a different cake tin?</a></li>",
        "<li class=\"q-amber\" data-question-tool=\"moving\"><a href=\"/en/moving-boxes/\">How should I label moving boxes?</a></li>",
        "<li class=\"q-teal\" data-question-tool=\"budget\"><a href=\"/en/household-budget/\">How do I keep a household budget?</a></li>",
        "</ul>",
        "<details class=\"ty-question-more\"><summary><span class=\"ty-question-more-label\">Discover 18 more questions</span><span class=\"ty-question-less-label\">Show fewer questions</span></summary>",
        "<ul class=\"ty-question-cloud\" aria-label=\"More everyday questions\">",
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
        "</ul></details>",
        "</section>"
      ]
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
