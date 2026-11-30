// Exact approved homepage redesign; historical performance snapshots only.
// Validate all replaced lines and exact resulting content, never deploy.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const patch=require('../docs/home-adventure-replay.json');
const root=path.resolve(process.argv[2]||'');
assert.ok(process.argv[2]&&root!==process.cwd(),'isolated snapshot required');
const reverse=process.argv[3]==='--reverse';
const normalizeCurrent=process.argv[3]==='--normalize-current';
const navigation={
  "index.html": {
    "before": "<nav class=\"ty-adventure-nav\" aria-label=\"Hauptnavigation\">\n<details><summary>Tools</summary><div class=\"ty-adventure-dropdown\"><a href=\"#toolDiscovery\">Alle Online-Tools</a><a href=\"/dashboard/\">Mein Dashboard</a><a href=\"/tools/wishes/public.html\">Amazon-Wunschlisten</a></div></details>\n<details><summary>Lösungen</summary><div class=\"ty-adventure-dropdown\"><a href=\"/haushaltsbuch/\">Haushalt und Finanzen</a><a href=\"/umzugskisten/\">Umzug organisieren</a><a href=\"/pflanzenpflege/\">Pflanzen pflegen</a><a href=\"/autokosten/\">Mobilität</a></div></details>\n<details><summary>Ressourcen</summary><div class=\"ty-adventure-dropdown\"><a href=\"#anleitungen\">Anleitungen</a><a href=\"#faq-title\">Häufige Fragen</a><a href=\"/toolya-dashboard/\">Dashboard erklärt</a></div></details>\n<details><summary>Über uns</summary><div class=\"ty-adventure-dropdown\"><a href=\"/hautnah/\">Toolya Inside</a><a href=\"/privacy.html\">Datenschutz</a><a href=\"/legal.html\">Impressum</a></div></details>\n</nav>",
    "after": "<nav class=\"ty-adventure-nav\" aria-label=\"Hauptnavigation\">\n<details><summary>Tools</summary><div class=\"ty-adventure-dropdown\"><a href=\"#toolDiscovery\">Alle Online-Tools</a><a href=\"/dashboard/\">Mein Dashboard</a></div></details>\n<details><summary>Ressourcen</summary><div class=\"ty-adventure-dropdown\"><a href=\"#anleitungen\">Anleitungen</a><a href=\"#faq-title\">Häufige Fragen</a><a href=\"/toolya-dashboard/\">Dashboard erklärt</a></div></details>\n<details><summary>Über uns</summary><div class=\"ty-adventure-dropdown\"><a href=\"/hautnah/\">Toolya Inside</a><a href=\"/privacy.html\">Datenschutz</a><a href=\"/legal.html\">Impressum</a></div></details>\n</nav>"
  },
  "en/index.html": {
    "before": "<nav class=\"ty-adventure-nav\" aria-label=\"Main navigation\">\n<details><summary>Tools</summary><div class=\"ty-adventure-dropdown\"><a href=\"#toolDiscovery\">All online tools</a><a href=\"/dashboard/?lang=en\">My dashboard</a><a href=\"/tools/wishes/public.html?lang=en\">Amazon wish lists</a></div></details>\n<details><summary>Solutions</summary><div class=\"ty-adventure-dropdown\"><a href=\"/en/household-budget/\">Home and finances</a><a href=\"/en/moving-boxes/\">Organise a move</a><a href=\"/en/plant-care/\">Care for plants</a><a href=\"/en/vehicle-costs/\">Transport</a></div></details>\n<details><summary>Resources</summary><div class=\"ty-adventure-dropdown\"><a href=\"#anleitungen\">Guides</a><a href=\"#faq-title\">Frequently asked questions</a><a href=\"/en/toolya-dashboard/\">Dashboard guide</a></div></details>\n<details><summary>About us</summary><div class=\"ty-adventure-dropdown\"><a href=\"/en/unplugged/\">Toolya Inside</a><a href=\"/en/privacy.html\">Privacy</a><a href=\"/en/legal.html\">Legal notice</a></div></details>\n</nav>",
    "after": "<nav class=\"ty-adventure-nav\" aria-label=\"Main navigation\">\n<details><summary>Tools</summary><div class=\"ty-adventure-dropdown\"><a href=\"#toolDiscovery\">All online tools</a><a href=\"/dashboard/?lang=en\">My dashboard</a></div></details>\n<details><summary>Resources</summary><div class=\"ty-adventure-dropdown\"><a href=\"#anleitungen\">Guides</a><a href=\"#faq-title\">Frequently asked questions</a><a href=\"/en/toolya-dashboard/\">Dashboard guide</a></div></details>\n<details><summary>About us</summary><div class=\"ty-adventure-dropdown\"><a href=\"/en/unplugged/\">Toolya Inside</a><a href=\"/en/privacy.html\">Privacy</a><a href=\"/en/legal.html\">Legal notice</a></div></details>\n</nav>"
  }
};
for(const [file,ops] of Object.entries(patch)){
 const p=path.join(root,file);let original=fs.readFileSync(p,'utf8');
 if(normalizeCurrent){const {before,after}=navigation[file];if(original.includes(before)){assert.equal(original.split(before).length,2,file+' ambiguous previous navigation');original=original.replace(before,after);}else{assert.equal(original.split(after).length,2,file+' unexpected current navigation');}}
 const lines=original.split('\n');
 for(const op of [...ops].reverse()){
  const invert=reverse||normalizeCurrent;
  const start=invert?op.target:op.start,before=invert?op.after:op.before,after=invert?op.before:op.after;
  assert.deepEqual(lines.slice(start,start+before.length),before,file+' unexpected redesign source at '+start);
  lines.splice(start,before.length,...after);
 }
 fs.writeFileSync(p,normalizeCurrent?original:lines.join('\n'));
}
