import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const pairs={
  "baking": [
    [
      "toolya-rezepte-vor-cloud.json",
      "toolya-recipes-before-cloud.json"
    ]
  ],
  "plants": [
    [
      "toolya-pflanzen-vor-cloud.json",
      "toolya-plants-before-cloud.json"
    ]
  ],
  "meters": [
    [
      "toolya-zaehler-vor-cloud.json",
      "toolya-meter-readings-before-cloud.json"
    ],
    [
      "energie-backup-",
      "energy-backup-"
    ]
  ],
  "parking": [
    [
      "toolya-parking-vor-cloud.json",
      "toolya-parking-before-cloud.json"
    ]
  ],
  "loans": [
    [
      "toolya-verleih-vor-cloud.json",
      "toolya-lent-items-before-cloud.json"
    ]
  ],
  "pet-health": [
    [
      "toolya-haustiere-vor-cloud.json",
      "toolya-pets-before-cloud.json"
    ],
    [
      "haustier-backup-",
      "pet-health-backup-"
    ]
  ],
  "budget": [
    [
      "toolya-cloud-vor-import-haushaltsbuch.json",
      "toolya-cloud-before-import-household-budget.json"
    ],
    [
      "toolya-bestand-vor-cloud.json",
      "toolya-household-budget-before-cloud.json"
    ],
    [
      "haushaltsbuch-backup-",
      "household-budget-backup-"
    ]
  ],
  "car": [
    [
      "toolya-cloud-vor-import-autokosten.json",
      "toolya-cloud-before-import-vehicle-costs.json"
    ],
    [
      "toolya-bestand-vor-cloud.json",
      "toolya-vehicle-costs-before-cloud.json"
    ],
    [
      "kfz-backup-",
      "vehicle-costs-backup-"
    ]
  ]
};
test('backup download names follow locale without changing the existing German names or JSON extension',()=>{
 const date='2026-12-02';
 const Clock=class extends Date{constructor(){super(date+'T12:00:00Z')}};
 for(const [tool,names] of Object.entries(pairs)){
  const source=readFileSync(new URL('../../tools/'+tool+'/index.html',import.meta.url),'utf8');
  for(const [de,en] of names){
   const lines=source.split('\n').filter(line=>line.includes("'"+de+"'")&&line.includes("'"+en+"'"));
   assert.equal(lines.length,1,tool+' '+de);
   const line=lines[0];
   const expr=de.endsWith('.json')?line.slice(line.indexOf("(window.__toolyaUILocale"),line.indexOf(")",line.indexOf("(window.__toolyaUILocale"))+1):line.slice(line.indexOf('`'),line.lastIndexOf('`')+1);
   assert.ok(expr,tool+' '+de);
   for(const [locale,expected] of [['de',de],['en',en]]){
    const value=runInNewContext(expr,{window:{__toolyaUILocale:locale},Date:Clock});
    assert.equal(value,expected.endsWith('.json')?expected:expected+date+'.json');
   }
  }
 }
});
