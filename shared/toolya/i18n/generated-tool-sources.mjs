import {AUTO_TOOL_ROWS} from './generated-tool-auto-sources.mjs';
/** Explicit low-risk source bindings in the checked-in canonical tool pages.
 * Existing English reference copy only; no new target-language dictionaries.
 * All generated candidates require review; sensitive messages are excluded.
 * A selector is a source audit anchor, not permission to translate live data.
 */
const staticRows={
 "baking": [
  [
   "#btn-tab-rechner",
   "🧮 Backform-Rechner",
   "🧮 Cake pan calculator"
  ],
  [
   "#btn-tab-rezepte",
   "📚 Meine Rezepte",
   "📚 My recipes"
  ],
  [
   "span[data-tool-en=\"My ingredients\"]",
   "Meine Zutaten",
   "My ingredients"
  ]
 ],
 "budget": [
  [
   "p[data-tool-en=\"Monthly income\"]",
   "Monats-Einnahmen",
   "Monthly income"
  ],
  [
   "p[data-tool-en=\"Monthly expenses\"]",
   "Monats-Ausgaben",
   "Monthly expenses"
  ],
  [
   "p[data-tool-en=\"Expenses by category\"]",
   "Ausgaben nach Kategorie",
   "Expenses by category"
  ]
 ],
 "car": [
  [
   "p[data-tool-en=\"Registered vehicles\"]",
   "Registrierte Fahrzeuge",
   "Registered vehicles"
  ],
  [
   "span[data-tool-en=\"Vehicle name\"]",
   "Fahrzeugname",
   "Vehicle name"
  ],
  [
   "span[data-tool-en=\"Entry type\"]",
   "Art des Eintrags",
   "Entry type"
  ]
 ],
 "estate": [
  [
   "h2",
   "Meine Unterlagen",
   "My documents"
  ],
  [
   "h2",
   "Meine Vertrauenspersonen",
   "My trusted contacts"
  ],
  [
   "button[data-tab=\"settings\"]",
   "⚙ Weitere Einstellungen",
   "⚙ More settings"
  ]
 ],
 "housemates": [
  [
   "p[data-tool-en=\"Active sticky notes\"]",
   "Aktive Sticky Notes",
   "Active sticky notes"
  ],
  [
   "summary[data-tool-en=\"4. Kitchen & inventory\"]",
   "4. Küche & Inventar",
   "4. Kitchen & inventory"
  ],
  [
   "span[data-tool-en=\"Filter transactions by type\"]",
   "Buchungen nach Typ filtern",
   "Filter transactions by type"
  ]
 ],
 "loans": [
  [
   "span[data-tool-en=\"Description\"]",
   "Bezeichnung",
   "Description"
  ],
  [
   "span[data-tool-en=\"Item category\"]",
   "Kategorie des Gegenstands",
   "Item category"
  ],
  [
   "p[data-tool-en=\"On loan for over 30 days\"]",
   "Über 30 Tage verliehen",
   "On loan for over 30 days"
  ]
 ],
 "meters": [
  [
   "p[data-tool-en=\"Recorded readings\"]",
   "Erfasste Ablesungen",
   "Recorded readings"
  ],
  [
   "label[data-tool-en=\"Meter type:\"]",
   "Zähler-Typ:",
   "Meter type:"
  ],
  [
   "span[data-tool-en=\"Filter history by meter type\"]",
   "Verlauf nach Zählertyp filtern",
   "Filter history by meter type"
  ]
 ],
 "moving": [
  [
   "p[data-tool-en=\"Recorded boxes\"]",
   "Erfasste Kisten",
   "Recorded boxes"
  ],
  [
   "p[data-tool-en=\"Locations\"]",
   "Standorte",
   "Locations"
  ],
  [
   "#movingPackingDetails > summary",
   "Packoptionen",
   "Packing options"
  ],
  [
   "summary[data-tool-en=\"More filters\"]",
   "Weitere Filter",
   "More filters"
  ]
 ],
 "parking": [
  [
   "p[data-tool-en=\"Saved parking sessions\"]",
   "Gespeicherte Parkvorgänge",
   "Saved parking sessions"
  ],
  [
   "#nearby-title",
   "In der Nähe",
   "Nearby"
  ],
  [
   "span[data-tool-en=\"Parking photo\"]",
   "Parkplatzfoto",
   "Parking photo"
  ]
 ],
 "pet-health": [
  [
   "p[data-tool-en=\"Registered pets\"]",
   "Registrierte Haustiere",
   "Registered pets"
  ],
  [
   "span[data-tool-en=\"Pet name\"]",
   "Name des Haustiers",
   "Pet name"
  ],
  [
   "span[data-tool-en=\"Entry type\"]",
   "Art des Eintrags",
   "Entry type"
  ]
 ],
 "plants": [
  [
   "h2[data-tool-en=\"Add a plant\"]",
   "Pflanze anlegen",
   "Add a plant"
  ],
  [
   "span[data-tool-en=\"Location\"]",
   "Standort",
   "Location"
  ],
  [
   "#plant-care-calendar-title",
   "Pflegekalender",
   "Care calendar"
  ]
 ],
 "wishes": [
  [
   "#discoverTitle",
   "Wunschliste einer Person oder Organisation suchen",
   "Search for a person’s or organisation’s wish list"
  ],
  [
   "#wishlistCloudTitle",
   "Veröffentlichte Wunschlisten",
   "Published wish lists"
  ],
  [
   "h3",
   "Babywunschliste",
   "Baby registry"
  ],
  [
   "h3",
   "Hochzeitsliste",
   "Wedding registry"
  ],
  [
   "h3",
   "Normale Wunschliste",
   "Regular wish list"
  ]
 ]
};
const dynamicRows={
 "car": [
  [
   "Noch keine Fahrzeuge erfasst.",
   "No vehicles recorded yet."
  ]
 ],
 "loans": [
  [
   "Keine Gegenstände für diesen Filter gefunden.",
   "No items match this filter."
  ]
 ],
 "pet-health": [
  [
   "Noch keine Haustiere erfasst.",
   "No pets recorded yet."
  ]
 ]
};
export const GENERATED_TOOL_SLUGS=Object.freeze(Object.keys(staticRows));
export function generatedToolExplicitBindings(tool){
 if(!Object.hasOwn(staticRows,tool))return [];
 return staticRows[tool].map(([selector,source,referenceEn])=>({selector,source,referenceEn}));
}
export function generatedToolBindings(tool){
 if(!Object.hasOwn(staticRows,tool))return [];
 const automatic=(AUTO_TOOL_ROWS[tool]||[]).map(([tag,source,referenceEn])=>({selector:tag+'[data-tool-en]',source,referenceEn,legacyMarker:true}));
 return [...generatedToolExplicitBindings(tool),...automatic];
}
export function generatedToolDynamicEntries(tool){
 return Object.hasOwn(dynamicRows,tool)?dynamicRows[tool].map(([source,referenceEn])=>({source,referenceEn})):[];
}
export function generatedToolSourceEntries(){
 return GENERATED_TOOL_SLUGS.flatMap(tool=>{
  const ns='tool_'+tool;
  const rows=[...generatedToolBindings(tool),...generatedToolDynamicEntries(tool)];
  return rows.map(({source,referenceEn})=>Object.freeze({namespace:ns,key:source,source,referenceEn}));
 });
}
