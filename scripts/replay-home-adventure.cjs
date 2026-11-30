// Exact approved homepage redesign; historical performance snapshots only.
// Validate all replaced lines and exact resulting content, never deploy.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const patch=require('../docs/home-adventure-replay.json');
const transition={
  "index.html": [
    {
      "start": 111,
      "target": 111,
      "before": [
        ".ty-adventure-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;list-style:none;margin:0;padding:0}.ty-adventure-steps li{border-radius:14px;background:#f2f7ff;padding:14px}.ty-adventure-steps strong{display:block;font-size:17px;margin:8px 0 4px}.ty-adventure-steps p{font-size:14px;line-height:1.4;margin:0}.ty-adventure-panel a{color:#086b78;text-decoration:none}.ty-adventure-panel a:hover{text-decoration:underline}.ty-adventure-step-icon{font-size:25px;color:#5853bc}.ty-adventure-recommend{display:grid;gap:7px;list-style:none;padding:0;margin:0}.ty-adventure-recommend a{display:flex;justify-content:space-between;align-items:center;min-height:44px;padding:9px 12px;border-radius:12px;background:#f1f3fc;font-weight:750}.ty-adventure-recommend a::after{content:\"→\"}"
      ],
      "after": [
        ".ty-adventure-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;list-style:none;margin:0;padding:0}.ty-adventure-steps li{border-radius:14px;background:#f2f7ff;padding:14px}.ty-adventure-steps strong{display:block;font-size:17px;margin:8px 0 4px}.ty-adventure-steps p{font-size:14px;line-height:1.4;margin:0}.ty-adventure-panel a{color:#086b78;text-decoration:none}.ty-adventure-panel a:hover{text-decoration:underline}.ty-adventure-step-icon{font-size:25px;color:#5853bc}.ty-adventure-panel.ty-inside-feature{display:flex;flex-direction:column;justify-content:center;gap:8px;background:linear-gradient(145deg,#fff1dc,#f4e3ff 55%,#e0f6ff);border-color:#d7bee9;color:#291b43;overflow:hidden}",
        ".ty-inside-feature .ty-inside-feature-photo{width:100%;height:clamp(96px,10vw,148px);object-fit:cover;object-position:center 42%;border-radius:14px;display:block}",
        ".ty-inside-feature .ty-inside-feature-kicker{font-size:11px;font-weight:800;letter-spacing:.09em;color:#60418a;text-transform:uppercase}",
        ".ty-inside-feature h2{margin:0;font-size:clamp(23px,2.4vw,30px)}",
        ".ty-inside-feature p{font-size:14px;line-height:1.5;margin:0;color:#3c3152}",
        ".ty-adventure-panel .ty-inside-feature-link{display:inline-flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px;padding:10px 14px;border-radius:12px;background:#574196;color:#fff;font-weight:800;text-decoration:none}",
        ".ty-adventure-panel .ty-inside-feature-link:hover{background:#443077;color:#fff;text-decoration:underline}",
        ".ty-adventure-panel .ty-inside-feature-link:focus-visible{outline:3px solid #087f8c;outline-offset:3px}",
        "body.b3-home.b3-dark .ty-adventure-panel.ty-inside-feature{background:linear-gradient(135deg,#382c52,#243b4e);color:#fff;border-color:#967db6}",
        "body.b3-home.b3-dark .ty-inside-feature :is(p,.ty-inside-feature-kicker){color:#f2e9ff}",
        ""
      ]
    },
    {
      "start": 181,
      "target": 191,
      "before": [
        "<aside class=\"ty-adventure-panel\" aria-labelledby=\"ty-recommend-title\"><h2 id=\"ty-recommend-title\">★ Aktuell &amp; empfohlen</h2><ul class=\"ty-adventure-recommend\"><li><a href=\"#toolDiscovery\">Online-Tools im Überblick</a></li><li><a href=\"/toolya-dashboard/\">Dein Dashboard entdecken</a></li><li><a href=\"#anleitungen\">Aktuelle Anleitungen</a></li><li><a href=\"/hautnah/\">Neuigkeiten bei Toolya</a></li></ul></aside>"
      ],
      "after": [
        "<aside class=\"ty-adventure-panel ty-inside-feature\" aria-labelledby=\"ty-inside-feature-title\"><img class=\"ty-inside-feature-photo\" src=\"/assets/toolya/inside/romi-toolya-toolina.webp\" width=\"640\" height=\"360\" loading=\"lazy\" decoding=\"async\" alt=\"\"><span class=\"ty-inside-feature-kicker\">Hinter den Kulissen</span><h2 id=\"ty-inside-feature-title\">Toolya Inside</h2><p>Die Menschen, Geschichten und kleinen Alltagsabenteuer hinter deinen Tools. Entdecke unser persönliches Magazin.</p><a class=\"ty-inside-feature-link\" href=\"/hautnah/\">Toolya Inside entdecken <span aria-hidden=\"true\">→</span></a></aside>"
      ]
    },
    {
      "start": 610,
      "target": 620,
      "before": [
        "                const action = user ? \"Kontoeinstellungen öffnen\" : \"Anmelden oder registrieren\";",
        "                headerInfo.textContent = user ? \"Mein Profil\" : error ? \"Konto prüfen\" : \"Login\";"
      ],
      "after": [
        "                const dashboardReady = Boolean(user) && !passwordRecoveryActive;",
        "                const action = dashboardReady ? \"Mein Dashboard öffnen\" : user ? \"Kontoeinstellungen öffnen\" : \"Anmelden oder registrieren\";",
        "                headerInfo.textContent = dashboardReady ? \"Mein Dashboard\" : error || user ? \"Konto prüfen\" : \"Login\";",
        "                if (dashboardReady) {",
        "                    headerInfo.removeAttribute(\"aria-controls\");",
        "                    headerInfo.removeAttribute(\"aria-haspopup\");",
        "                } else {",
        "                    headerInfo.setAttribute(\"aria-controls\", \"settingsModal\");",
        "                    headerInfo.setAttribute(\"aria-haspopup\", \"dialog\");",
        "                }"
      ]
    },
    {
      "start": 623,
      "target": 641,
      "before": [
        "            openSettings();",
        "            // Beim angemeldeten Konto nicht das Loginformular in den Vordergrund stellen."
      ],
      "after": []
    },
    {
      "start": 626,
      "target": 642,
      "before": [
        "            if (statusButton?.classList.contains(\"b3-auth-signed-in\")) {",
        "                document.getElementById(\"logoutSubmit\")?.focus({preventScroll:true});"
      ],
      "after": [
        "            if (statusButton?.classList.contains(\"b3-auth-signed-in\") && !passwordRecoveryActive) {",
        "                window.location.assign(\"/dashboard/\");",
        "                return;"
      ]
    },
    {
      "start": 629,
      "target": 646,
      "before": [],
      "after": [
        "            openSettings();"
      ]
    }
  ],
  "en/index.html": [
    {
      "start": 111,
      "target": 111,
      "before": [
        ".ty-adventure-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;list-style:none;margin:0;padding:0}.ty-adventure-steps li{border-radius:14px;background:#f2f7ff;padding:14px}.ty-adventure-steps strong{display:block;font-size:17px;margin:8px 0 4px}.ty-adventure-steps p{font-size:14px;line-height:1.4;margin:0}.ty-adventure-panel a{color:#086b78;text-decoration:none}.ty-adventure-panel a:hover{text-decoration:underline}.ty-adventure-step-icon{font-size:25px;color:#5853bc}.ty-adventure-recommend{display:grid;gap:7px;list-style:none;padding:0;margin:0}.ty-adventure-recommend a{display:flex;justify-content:space-between;align-items:center;min-height:44px;padding:9px 12px;border-radius:12px;background:#f1f3fc;font-weight:750}.ty-adventure-recommend a::after{content:\"→\"}"
      ],
      "after": [
        ".ty-adventure-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;list-style:none;margin:0;padding:0}.ty-adventure-steps li{border-radius:14px;background:#f2f7ff;padding:14px}.ty-adventure-steps strong{display:block;font-size:17px;margin:8px 0 4px}.ty-adventure-steps p{font-size:14px;line-height:1.4;margin:0}.ty-adventure-panel a{color:#086b78;text-decoration:none}.ty-adventure-panel a:hover{text-decoration:underline}.ty-adventure-step-icon{font-size:25px;color:#5853bc}.ty-adventure-panel.ty-inside-feature{display:flex;flex-direction:column;justify-content:center;gap:8px;background:linear-gradient(145deg,#fff1dc,#f4e3ff 55%,#e0f6ff);border-color:#d7bee9;color:#291b43;overflow:hidden}",
        ".ty-inside-feature .ty-inside-feature-photo{width:100%;height:clamp(96px,10vw,148px);object-fit:cover;object-position:center 42%;border-radius:14px;display:block}",
        ".ty-inside-feature .ty-inside-feature-kicker{font-size:11px;font-weight:800;letter-spacing:.09em;color:#60418a;text-transform:uppercase}",
        ".ty-inside-feature h2{margin:0;font-size:clamp(23px,2.4vw,30px)}",
        ".ty-inside-feature p{font-size:14px;line-height:1.5;margin:0;color:#3c3152}",
        ".ty-adventure-panel .ty-inside-feature-link{display:inline-flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px;padding:10px 14px;border-radius:12px;background:#574196;color:#fff;font-weight:800;text-decoration:none}",
        ".ty-adventure-panel .ty-inside-feature-link:hover{background:#443077;color:#fff;text-decoration:underline}",
        ".ty-adventure-panel .ty-inside-feature-link:focus-visible{outline:3px solid #087f8c;outline-offset:3px}",
        "body.b3-home.b3-dark .ty-adventure-panel.ty-inside-feature{background:linear-gradient(135deg,#382c52,#243b4e);color:#fff;border-color:#967db6}",
        "body.b3-home.b3-dark .ty-inside-feature :is(p,.ty-inside-feature-kicker){color:#f2e9ff}",
        ""
      ]
    },
    {
      "start": 181,
      "target": 191,
      "before": [
        "<aside class=\"ty-adventure-panel\" aria-labelledby=\"ty-recommend-title\"><h2 id=\"ty-recommend-title\">★ Latest &amp; recommended</h2><ul class=\"ty-adventure-recommend\"><li><a href=\"#toolDiscovery\">Explore online tools</a></li><li><a href=\"/en/toolya-dashboard/\">Explore your dashboard</a></li><li><a href=\"#anleitungen\">Current guides</a></li><li><a href=\"/en/unplugged/\">Toolya news</a></li></ul></aside>"
      ],
      "after": [
        "<aside class=\"ty-adventure-panel ty-inside-feature\" aria-labelledby=\"ty-inside-feature-title\"><img class=\"ty-inside-feature-photo\" src=\"/assets/toolya/inside/romi-toolya-toolina.webp\" width=\"640\" height=\"360\" loading=\"lazy\" decoding=\"async\" alt=\"\"><span class=\"ty-inside-feature-kicker\">Behind the scenes</span><h2 id=\"ty-inside-feature-title\">Toolya Inside</h2><p>The people, stories and little everyday adventures behind your tools. Discover our personal magazine.</p><a class=\"ty-inside-feature-link\" href=\"/en/unplugged/\">Discover Toolya Inside <span aria-hidden=\"true\">→</span></a></aside>"
      ]
    },
    {
      "start": 580,
      "target": 590,
      "before": [
        "                const action = user ? \"Open account settings\" : \"Sign in or register\";",
        "                headerInfo.textContent = user ? \"My profile\" : error ? \"Check account\" : \"Login\";"
      ],
      "after": [
        "                const dashboardReady = Boolean(user) && !passwordRecoveryActive;",
        "                const action = dashboardReady ? \"Open my dashboard\" : user ? \"Open account settings\" : \"Sign in or register\";",
        "                headerInfo.textContent = dashboardReady ? \"My dashboard\" : error || user ? \"Check account\" : \"Login\";",
        "                if (dashboardReady) {",
        "                    headerInfo.removeAttribute(\"aria-controls\");",
        "                    headerInfo.removeAttribute(\"aria-haspopup\");",
        "                } else {",
        "                    headerInfo.setAttribute(\"aria-controls\", \"settingsModal\");",
        "                    headerInfo.setAttribute(\"aria-haspopup\", \"dialog\");",
        "                }"
      ]
    },
    {
      "start": 593,
      "target": 611,
      "before": [
        "            openSettings();",
        "            // Beim angemeldeten Konto nicht das Loginformular in den Vordergrund stellen."
      ],
      "after": []
    },
    {
      "start": 596,
      "target": 612,
      "before": [
        "            if (statusButton?.classList.contains(\"b3-auth-signed-in\")) {",
        "                document.getElementById(\"logoutSubmit\")?.focus({preventScroll:true});"
      ],
      "after": [
        "            if (statusButton?.classList.contains(\"b3-auth-signed-in\") && !passwordRecoveryActive) {",
        "                window.location.assign(\"/dashboard/?lang=en\");",
        "                return;"
      ]
    },
    {
      "start": 599,
      "target": 616,
      "before": [],
      "after": [
        "            openSettings();"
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
