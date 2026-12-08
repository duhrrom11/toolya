// Exact approved homepage redesign; historical performance snapshots only.
// Validate all replaced lines and exact resulting content, never deploy.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const patch=require('../docs/home-adventure-replay.json');
const transition={
  "index.html": [
    {
      "start": 320,
      "target": 320,
      "before": [
        ".ty-adventure-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;list-style:none;margin:0;padding:0}.ty-adventure-steps li{border-radius:14px;background:#f2f7ff;padding:14px}.ty-adventure-steps strong{display:block;font-size:17px;margin:8px 0 4px}.ty-adventure-steps p{font-size:14px;line-height:1.4;margin:0}.ty-adventure-panel a{color:#086b78;text-decoration:none}.ty-adventure-panel a:hover{text-decoration:underline}.ty-adventure-step-icon{font-size:25px;color:#5853bc}.ty-adventure-panel.ty-inside-feature{display:flex;flex-direction:column;justify-content:center;gap:8px;background:linear-gradient(145deg,#fff1dc,#f4e3ff 55%,#e0f6ff);border-color:#d7bee9;color:#291b43;overflow:hidden}"
      ],
      "after": [
        ".ty-adventure-panel a{color:#086b78;text-decoration:none}.ty-adventure-panel a:hover{text-decoration:underline}",
        ".ty-adventure-panel.ty-how-panel{display:flex;flex-direction:column;justify-content:center;gap:14px;background:linear-gradient(145deg,#fff,#f8fbff);color:#17173f}",
        ".ty-how-panel .ty-how-eyebrow{display:inline-flex;align-items:center;gap:6px;color:#086b78;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}",
        ".ty-how-panel .ty-how-eyebrow::before{content:\"\";width:8px;height:8px;border-radius:50%;background:#0b8d93}",
        ".ty-how-panel h2{margin:4px 0 5px}",
        ".ty-how-panel .ty-how-intro{font-size:14px;line-height:1.45;margin:0;color:#46536d}",
        ".ty-adventure-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;list-style:none;margin:0;padding:0}",
        ".ty-adventure-steps li{--step-bg:#eaf8f5;--step-accent:#086b68;--step-icon:#d4f0e9;display:flex;flex-direction:column;gap:9px;min-width:0;padding:14px;border:1px solid #d5e4ec;border-radius:16px;background:var(--step-bg);color:#24384e}",
        ".ty-adventure-steps li:nth-child(2){--step-bg:#f3edff;--step-accent:#5c408d;--step-icon:#e9ddff}",
        ".ty-adventure-steps li:nth-child(3){--step-bg:#eef4ff;--step-accent:#305787;--step-icon:#dbe8ff}",
        ".ty-step-top{display:flex;align-items:center;justify-content:space-between;gap:8px}",
        ".ty-adventure-step-icon{display:grid;place-items:center;flex:0 0 44px;width:44px;height:44px;border-radius:13px;background:var(--step-icon);color:var(--step-accent)}",
        ".ty-adventure-step-icon svg{width:24px;height:24px;display:block}",
        ".ty-step-number{font-size:11px;font-weight:800;color:var(--step-accent);letter-spacing:.05em;white-space:nowrap}",
        ".ty-step-copy{min-width:0;flex:1}",
        ".ty-adventure-steps h3{font-size:clamp(16px,1.3vw,19px);font-weight:850;margin:0 0 4px;line-height:1.2;color:#25354d}",
        ".ty-adventure-steps p{font-size:13px;line-height:1.45;margin:0}",
        ".ty-adventure-panel .ty-step-action{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:44px;padding:8px 11px;background:#fff;border:1px solid var(--step-accent);border-radius:11px;color:var(--step-accent);font-weight:800;font-size:13px;line-height:1.3;text-decoration:none;overflow-wrap:anywhere;transition:box-shadow .16s,background .16s}",
        ".ty-adventure-panel .ty-step-action-primary{background:#086b68;color:#fff;border-color:#086b68}",
        ".ty-adventure-panel .ty-step-action:hover{box-shadow:0 3px 8px #18394a25;text-decoration:underline;text-underline-offset:2px}",
        ".ty-adventure-panel .ty-step-action:focus-visible{outline:3px solid #008b91;outline-offset:3px}",
        ".ty-how-panel .ty-how-note{font-size:12px;line-height:1.4;margin:0;color:#46536d}",
        ".ty-how-panel .ty-how-note a{font-weight:700;text-decoration:underline;text-underline-offset:2px}",
        "body.b3-home.b3-dark .ty-adventure-panel.ty-how-panel{background:linear-gradient(145deg,#283c50,#283047);border-color:#7896ac;color:#f3f8ff}",
        "body.b3-home.b3-dark .ty-how-panel :is(.ty-how-intro,.ty-how-note){color:#e0eafa}",
        "body.b3-home.b3-dark .ty-how-panel :is(.ty-how-eyebrow,.ty-how-note a){color:#a7eff4}",
        "@media(min-width:681px) and (max-width:1000px){.ty-adventure-panels{grid-template-columns:minmax(0,1fr)}.ty-adventure-panel.ty-inside-feature{justify-content:flex-start}}",
        "@media(max-width:680px){.ty-adventure-steps li{display:grid;grid-template-columns:44px minmax(0,1fr);gap:8px 12px;padding:12px;align-items:start}.ty-step-top{flex-direction:column;gap:4px;justify-content:flex-start}.ty-step-copy{align-self:center}.ty-adventure-steps .ty-step-action{grid-column:2}.ty-how-panel .ty-how-note{font-size:12px}}",
        "@media(prefers-reduced-motion:reduce){.ty-adventure-panel .ty-step-action{transition:none}}",
        ".ty-adventure-panel.ty-inside-feature{display:flex;flex-direction:column;justify-content:center;gap:8px;background:linear-gradient(145deg,#fff1dc,#f4e3ff 55%,#e0f6ff);border-color:#d7bee9;color:#291b43;overflow:hidden}"
      ]
    },
    {
      "start": 444,
      "target": 473,
      "before": [
        "<section class=\"ty-adventure-panel\" aria-labelledby=\"ty-how-title\"><h2 id=\"ty-how-title\">So funktioniert Toolya</h2><ol class=\"ty-adventure-steps\">",
        "<li><span class=\"ty-adventure-step-icon\" aria-hidden=\"true\">⌕</span><strong>1. <a href=\"#toolDiscovery\">Entdecken</a></strong><p>Wähle ein kostenloses Online-Tool für deine Aufgabe.</p></li>",
        "<li><span class=\"ty-adventure-step-icon\" aria-hidden=\"true\">⚖</span><strong>2. <a href=\"#anleitungen\">Vergleichen</a></strong><p>Lerne Funktionen und Einsatzmöglichkeiten in den Anleitungen kennen.</p></li>",
        "<li><span class=\"ty-adventure-step-icon\" aria-hidden=\"true\">↗</span><strong>3. <a href=\"/dashboard/\">Umsetzen</a></strong><p>Starte dein Tool und verwalte deine Favoriten im Dashboard.</p></li>"
      ],
      "after": [
        "<section class=\"ty-adventure-panel ty-how-panel\" aria-labelledby=\"ty-how-title\">",
        "<div class=\"ty-how-heading\"><span class=\"ty-how-eyebrow\">Dein Schnellstart</span><h2 id=\"ty-how-title\">So funktioniert Toolya</h2><p class=\"ty-how-intro\">In drei einfachen Schritten zum passenden Alltagshelfer.</p></div>",
        "<ol class=\"ty-adventure-steps\">",
        "<li><div class=\"ty-step-top\"><span class=\"ty-adventure-step-icon\" aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" focusable=\"false\"><circle cx=\"10.5\" cy=\"10.5\" r=\"6.5\"/><path d=\"m16 16 4.5 4.5M10.5 7v7M7 10.5h7\"/></svg></span><span class=\"ty-step-number\" aria-hidden=\"true\">01</span></div><div class=\"ty-step-copy\"><h3>Entdecken</h3><p>Finde das passende kostenlose Tool für deinen Alltag.</p></div><a class=\"ty-step-action ty-step-action-primary\" href=\"#toolDiscovery\">Tools entdecken<span aria-hidden=\"true\">→</span></a></li>",
        "<li><div class=\"ty-step-top\"><span class=\"ty-adventure-step-icon\" aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" focusable=\"false\"><path d=\"M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14M6 9h3M6 12h3M15 9h3M15 12h3\"/></svg></span><span class=\"ty-step-number\" aria-hidden=\"true\">02</span></div><div class=\"ty-step-copy\"><h3>Vergleichen</h3><p>Lerne die Funktionen in den Anleitungen kennen – ohne Login.</p></div><a class=\"ty-step-action\" href=\"#anleitungen\">Anleitungen ansehen<span aria-hidden=\"true\">→</span></a></li>",
        "<li><div class=\"ty-step-top\"><span class=\"ty-adventure-step-icon\" aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" focusable=\"false\"><rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.5\"/><path d=\"m14 17 2.5 2.5L21 15\"/></svg></span><span class=\"ty-step-number\" aria-hidden=\"true\">03</span></div><div class=\"ty-step-copy\"><h3>Umsetzen</h3><p>Öffne dein Dashboard mit Favoriten, Aufgaben und Erinnerungen.</p></div><a class=\"ty-step-action\" href=\"/dashboard/\">Mein Dashboard<span aria-hidden=\"true\">→</span></a></li>"
      ]
    },
    {
      "start": 449,
      "target": 480,
      "before": [],
      "after": [
        "<p class=\"ty-how-note\">Anleitungen sind öffentlich. Für persönliche Tool-Funktionen benötigst du in der Regel ein kostenloses Konto. <a href=\"#faq-title\">Mehr erfahren</a>.</p>"
      ]
    }
  ],
  "en/index.html": [
    {
      "start": 320,
      "target": 320,
      "before": [
        ".ty-adventure-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;list-style:none;margin:0;padding:0}.ty-adventure-steps li{border-radius:14px;background:#f2f7ff;padding:14px}.ty-adventure-steps strong{display:block;font-size:17px;margin:8px 0 4px}.ty-adventure-steps p{font-size:14px;line-height:1.4;margin:0}.ty-adventure-panel a{color:#086b78;text-decoration:none}.ty-adventure-panel a:hover{text-decoration:underline}.ty-adventure-step-icon{font-size:25px;color:#5853bc}.ty-adventure-panel.ty-inside-feature{display:flex;flex-direction:column;justify-content:center;gap:8px;background:linear-gradient(145deg,#fff1dc,#f4e3ff 55%,#e0f6ff);border-color:#d7bee9;color:#291b43;overflow:hidden}"
      ],
      "after": [
        ".ty-adventure-panel a{color:#086b78;text-decoration:none}.ty-adventure-panel a:hover{text-decoration:underline}",
        ".ty-adventure-panel.ty-how-panel{display:flex;flex-direction:column;justify-content:center;gap:14px;background:linear-gradient(145deg,#fff,#f8fbff);color:#17173f}",
        ".ty-how-panel .ty-how-eyebrow{display:inline-flex;align-items:center;gap:6px;color:#086b78;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}",
        ".ty-how-panel .ty-how-eyebrow::before{content:\"\";width:8px;height:8px;border-radius:50%;background:#0b8d93}",
        ".ty-how-panel h2{margin:4px 0 5px}",
        ".ty-how-panel .ty-how-intro{font-size:14px;line-height:1.45;margin:0;color:#46536d}",
        ".ty-adventure-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;list-style:none;margin:0;padding:0}",
        ".ty-adventure-steps li{--step-bg:#eaf8f5;--step-accent:#086b68;--step-icon:#d4f0e9;display:flex;flex-direction:column;gap:9px;min-width:0;padding:14px;border:1px solid #d5e4ec;border-radius:16px;background:var(--step-bg);color:#24384e}",
        ".ty-adventure-steps li:nth-child(2){--step-bg:#f3edff;--step-accent:#5c408d;--step-icon:#e9ddff}",
        ".ty-adventure-steps li:nth-child(3){--step-bg:#eef4ff;--step-accent:#305787;--step-icon:#dbe8ff}",
        ".ty-step-top{display:flex;align-items:center;justify-content:space-between;gap:8px}",
        ".ty-adventure-step-icon{display:grid;place-items:center;flex:0 0 44px;width:44px;height:44px;border-radius:13px;background:var(--step-icon);color:var(--step-accent)}",
        ".ty-adventure-step-icon svg{width:24px;height:24px;display:block}",
        ".ty-step-number{font-size:11px;font-weight:800;color:var(--step-accent);letter-spacing:.05em;white-space:nowrap}",
        ".ty-step-copy{min-width:0;flex:1}",
        ".ty-adventure-steps h3{font-size:clamp(16px,1.3vw,19px);font-weight:850;margin:0 0 4px;line-height:1.2;color:#25354d}",
        ".ty-adventure-steps p{font-size:13px;line-height:1.45;margin:0}",
        ".ty-adventure-panel .ty-step-action{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:44px;padding:8px 11px;background:#fff;border:1px solid var(--step-accent);border-radius:11px;color:var(--step-accent);font-weight:800;font-size:13px;line-height:1.3;text-decoration:none;overflow-wrap:anywhere;transition:box-shadow .16s,background .16s}",
        ".ty-adventure-panel .ty-step-action-primary{background:#086b68;color:#fff;border-color:#086b68}",
        ".ty-adventure-panel .ty-step-action:hover{box-shadow:0 3px 8px #18394a25;text-decoration:underline;text-underline-offset:2px}",
        ".ty-adventure-panel .ty-step-action:focus-visible{outline:3px solid #008b91;outline-offset:3px}",
        ".ty-how-panel .ty-how-note{font-size:12px;line-height:1.4;margin:0;color:#46536d}",
        ".ty-how-panel .ty-how-note a{font-weight:700;text-decoration:underline;text-underline-offset:2px}",
        "body.b3-home.b3-dark .ty-adventure-panel.ty-how-panel{background:linear-gradient(145deg,#283c50,#283047);border-color:#7896ac;color:#f3f8ff}",
        "body.b3-home.b3-dark .ty-how-panel :is(.ty-how-intro,.ty-how-note){color:#e0eafa}",
        "body.b3-home.b3-dark .ty-how-panel :is(.ty-how-eyebrow,.ty-how-note a){color:#a7eff4}",
        "@media(min-width:681px) and (max-width:1000px){.ty-adventure-panels{grid-template-columns:minmax(0,1fr)}.ty-adventure-panel.ty-inside-feature{justify-content:flex-start}}",
        "@media(max-width:680px){.ty-adventure-steps li{display:grid;grid-template-columns:44px minmax(0,1fr);gap:8px 12px;padding:12px;align-items:start}.ty-step-top{flex-direction:column;gap:4px;justify-content:flex-start}.ty-step-copy{align-self:center}.ty-adventure-steps .ty-step-action{grid-column:2}.ty-how-panel .ty-how-note{font-size:12px}}",
        "@media(prefers-reduced-motion:reduce){.ty-adventure-panel .ty-step-action{transition:none}}",
        ".ty-adventure-panel.ty-inside-feature{display:flex;flex-direction:column;justify-content:center;gap:8px;background:linear-gradient(145deg,#fff1dc,#f4e3ff 55%,#e0f6ff);border-color:#d7bee9;color:#291b43;overflow:hidden}"
      ]
    },
    {
      "start": 444,
      "target": 473,
      "before": [
        "<section class=\"ty-adventure-panel\" aria-labelledby=\"ty-how-title\"><h2 id=\"ty-how-title\">How Toolya works</h2><ol class=\"ty-adventure-steps\">",
        "<li><span class=\"ty-adventure-step-icon\" aria-hidden=\"true\">⌕</span><strong>1. <a href=\"#toolDiscovery\">Discover</a></strong><p>Choose a free online tool for your task.</p></li>",
        "<li><span class=\"ty-adventure-step-icon\" aria-hidden=\"true\">⚖</span><strong>2. <a href=\"#anleitungen\">Compare</a></strong><p>Explore features and use cases in the guides.</p></li>",
        "<li><span class=\"ty-adventure-step-icon\" aria-hidden=\"true\">↗</span><strong>3. <a href=\"/dashboard/?lang=en\">Get started</a></strong><p>Start your tool and manage favourites in your dashboard.</p></li>"
      ],
      "after": [
        "<section class=\"ty-adventure-panel ty-how-panel\" aria-labelledby=\"ty-how-title\">",
        "<div class=\"ty-how-heading\"><span class=\"ty-how-eyebrow\">Your quick start</span><h2 id=\"ty-how-title\">How Toolya works</h2><p class=\"ty-how-intro\">Find the right tool for your task in three simple steps.</p></div>",
        "<ol class=\"ty-adventure-steps\">",
        "<li><div class=\"ty-step-top\"><span class=\"ty-adventure-step-icon\" aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" focusable=\"false\"><circle cx=\"10.5\" cy=\"10.5\" r=\"6.5\"/><path d=\"m16 16 4.5 4.5M10.5 7v7M7 10.5h7\"/></svg></span><span class=\"ty-step-number\" aria-hidden=\"true\">01</span></div><div class=\"ty-step-copy\"><h3>Discover</h3><p>Find the right free tool for your everyday task.</p></div><a class=\"ty-step-action ty-step-action-primary\" href=\"#toolDiscovery\">Explore tools<span aria-hidden=\"true\">→</span></a></li>",
        "<li><div class=\"ty-step-top\"><span class=\"ty-adventure-step-icon\" aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" focusable=\"false\"><path d=\"M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14M6 9h3M6 12h3M15 9h3M15 12h3\"/></svg></span><span class=\"ty-step-number\" aria-hidden=\"true\">02</span></div><div class=\"ty-step-copy\"><h3>Compare</h3><p>See how it works in a public guide. No login needed.</p></div><a class=\"ty-step-action\" href=\"#anleitungen\">View guides<span aria-hidden=\"true\">→</span></a></li>",
        "<li><div class=\"ty-step-top\"><span class=\"ty-adventure-step-icon\" aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" focusable=\"false\"><rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.5\"/><path d=\"m14 17 2.5 2.5L21 15\"/></svg></span><span class=\"ty-step-number\" aria-hidden=\"true\">03</span></div><div class=\"ty-step-copy\"><h3>Get started</h3><p>Open your dashboard to find favourites, tasks and reminders.</p></div><a class=\"ty-step-action\" href=\"/dashboard/?lang=en\">My dashboard<span aria-hidden=\"true\">→</span></a></li>"
      ]
    },
    {
      "start": 449,
      "target": 480,
      "before": [],
      "after": [
        "<p class=\"ty-how-note\">Guides are public. Personal tool functions generally require a free account. <a href=\"#faq-title\">Learn more</a>.</p>"
      ]
    }
  ]
};
// Replay the approved soft-login navigation change separately from the editorial layout.
const softLoginPatch = {
  "index.html": {
    "start": 722,
    "target": 722,
    "before": [
      "            const link=event.target.closest?.('.ty-tool-link');",
      "            if(!link || event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;",
      "            // The public wish-list directory is intentionally accessible without an account.",
      "            if (link.closest('.tool-card')?.dataset.id === 'wishlist' && new URL(link.href, location.href).pathname === '/tools/wishes/public.html') return;"
    ],
    "after": [
      "            const link=event.target.closest?.('.ty-tool-link');",
      "            if(!link || event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;",
      "            // Guest previews are enabled only for tools using the shared gate.",
      "            if (/^\\/tools\\/(baking|budget|car|housemates|loans|meters|moving|parking|pet-health|plants)\\/index\\.html$/.test(new URL(link.href, location.href).pathname)) return;",
      "            // The public wish-list directory is intentionally accessible without an account.",
      "            if (link.closest('.tool-card')?.dataset.id === 'wishlist' && new URL(link.href, location.href).pathname === '/tools/wishes/public.html') return;"
    ]
  },
  "en/index.html": {
    "start": 716,
    "target": 716,
    "before": [
      "            const link=event.target.closest?.('.ty-tool-link');",
      "            if(!link || event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;",
      "            // The public wish-list directory is intentionally accessible without an account.",
      "            if (link.closest('.tool-card')?.dataset.id === 'wishlist' && new URL(link.href, location.href).pathname === '/tools/wishes/public.html') return;"
    ],
    "after": [
      "            const link=event.target.closest?.('.ty-tool-link');",
      "            if(!link || event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;",
      "            // Guest previews are enabled only for tools using the shared gate.",
      "            if (/^\\/tools\\/(baking|budget|car|housemates|loans|meters|moving|parking|pet-health|plants)\\/index\\.html$/.test(new URL(link.href, location.href).pathname)) return;",
      "            // The public wish-list directory is intentionally accessible without an account.",
      "            if (link.closest('.tool-card')?.dataset.id === 'wishlist' && new URL(link.href, location.href).pathname === '/tools/wishes/public.html') return;"
    ]
  }
};
// Replay the approved English root social preview only in historical snapshots.
// Keep the full byte comparison intact; reverse before historical visual tests.
const socialPreviewPatch = {
  "index.html": [
    {
      "start": 18,
      "target": 18,
      "before": [
        "    <meta property=\"og:title\" content=\"Toolya – kostenlose Online-Tools für den Alltag\">"
      ],
      "after": [
        "    <meta property=\"og:title\" content=\"Toolya – free online tools for everyday life\">"
      ]
    },
    {
      "start": 19,
      "target": 19,
      "before": [
        "    <meta property=\"og:description\" content=\"Toolya bietet zwölf kostenlose Tools für Haushalt, Finanzen und Organisation – vom Haushaltsbuch bis zu öffentlichen Amazon-Wunschlisten.\">"
      ],
      "after": [
        "    <meta property=\"og:description\" content=\"Toolya offers twelve free tools for home, finances and organisation, from household budgets to public Amazon wish lists.\">"
      ]
    },
    {
      "start": 21,
      "target": 21,
      "before": [
        "    <meta property=\"og:locale\" content=\"de_DE\">"
      ],
      "after": [
        "    <meta property=\"og:locale\" content=\"en_GB\">"
      ]
    },
    {
      "start": 25,
      "target": 25,
      "before": [
        "    <meta name=\"twitter:title\" content=\"Toolya – kostenlose Online-Tools für den Alltag\">"
      ],
      "after": [
        "    <meta name=\"twitter:title\" content=\"Toolya – free online tools for everyday life\">"
      ]
    },
    {
      "start": 26,
      "target": 26,
      "before": [
        "    <meta name=\"twitter:description\" content=\"Toolya bietet zwölf kostenlose Tools für Haushalt, Finanzen und Organisation – vom Haushaltsbuch bis zu öffentlichen Amazon-Wunschlisten.\">"
      ],
      "after": [
        "    <meta name=\"twitter:description\" content=\"Toolya offers twelve free tools for home, finances and organisation, from household budgets to public Amazon wish lists.\">"
      ]
    }
  ]
};
// The approved account-policy copy and link changes are a separate reversible migration.
// Do not rewrite earlier editorial, soft-login or artwork snapshots.
const accountPolicyPatch=require('../docs/home-account-policy-replay.json');
function applyAccountPolicy(source,file,reverse=false){
 const edits=accountPolicyPatch[file];
 assert.ok(edits?.length,'missing account-policy migration '+file);
 for(const [a,b] of reverse?[...edits].reverse():edits){
  const from=reverse?b:a,to=reverse?a:b;
  assert.equal(source.split(from).length,2,file+' ambiguous account-policy anchor '+from.slice(0,60));
  source=source.replace(from,to);
 }
 return source;
}
const root=path.resolve(process.argv[2]||'');
assert.ok(process.argv[2]&&root!==process.cwd(),'isolated snapshot required');
function apply(source,ops,reverse=false){
 const lines=source.split('\n');
 // Resolve all anchors before mutating the snapshot; empty hunks inherit the
 // displacement of the nearest following exact anchor (or preceding anchor).
 const positions=ops.map(op=>{
  const start=reverse?op.target:op.start;
  const before=reverse?op.after:op.before;
  if(!before.length)return null;
  if(before.every((line,i)=>lines[start+i]===line))return start;
  const matches=[];
  for(let i=0;i<=lines.length-before.length;i++)if(before.every((line,j)=>lines[i+j]===line))matches.push(i);
  assert.equal(matches.length,1,'missing or ambiguous redesign source at '+start);
  return matches[0];
 });
 for(let i=0;i<ops.length;i++)if(positions[i]===null){
  const start=reverse?ops[i].target:ops[i].start;
  let anchor=ops.findIndex((op,j)=>j>i&&(reverse?op.after:op.before).length);
  if(anchor<0)for(let j=i-1;j>=0;j--)if((reverse?ops[j].after:ops[j].before).length){anchor=j;break;}
  positions[i]=anchor<0?start:start+positions[anchor]-(reverse?ops[anchor].target:ops[anchor].start);
 }
 for(let index=ops.length-1;index>=0;index--){
  const op=ops[index];
  let start=positions[index];
  const before=reverse?op.after:op.before,after=reverse?op.before:op.after;
  // Allow unrelated inserted lines only when the exact historical block is unique.
  if(before.length && !before.every((line,i)=>lines[start+i]===line)){
   const matches=[];
   for(let i=0;i<=lines.length-before.length;i++)if(before.every((line,j)=>lines[i+j]===line))matches.push(i);
   assert.equal(matches.length,1,'missing or ambiguous redesign source at '+start);
   start=matches[0];
  }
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
 }else if(process.argv[3]==='--reverse') {
  fs.writeFileSync(p,apply(apply(apply(applyAccountPolicy(original,file,true),socialPreviewPatch[file]||[],true),[softLoginPatch[file]],true),ops,true));
 }else {
  fs.writeFileSync(p,applyAccountPolicy(apply(apply(apply(original,ops),[softLoginPatch[file]]),socialPreviewPatch[file]||[]),file));
 }
}
