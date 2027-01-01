// Reine Such- und Auswahllogik des „Hier kann ich helfen“-Finders.
// Keine Netzwerk- oder Speicherzugriffe: alles läuft auf dem Gerät und ist testbar.

// `tag` steht so in der Spalte `interests` des öffentlichen Verzeichnisses.
export const categories = Object.freeze([
  {id:'katzen', tag:'Katzen', icon:'🐱', label:'Katzen', words:['katze','kater','kitten','cat','cats','gatto','gatti','chat','stubentiger','samtpfote']},
  {id:'hunde', tag:'Hunde', icon:'🐶', label:'Hunde', words:['hund','welpe','dog','dogs','puppy','cane','cani','vierbeiner']},
  {id:'wildtiere', tag:'Wildtiere', icon:'🦔', label:'Wildtiere', words:['wildtier','igel','eichhornchen','eichhoernchen','fledermaus','vogel','taube','wildlife','hedgehog','squirrel','zoo','affe','bar','waschbar']},
  {id:'tierheime', tag:'Tierheime', icon:'🐾', label:'Tierheime', words:['tierheim','tierschutz','gnadenhof','lebenshof','tierasyl','tier','tiere','shelter','animal','animals','haustier','kleintier','kaninchen','pferd']},
  {id:'kinder', tag:'Kinder & Familien', icon:'🧸', label:'Kinder & Familien', words:['kind','kinder','familie','baby','krebskrank','sternenkind','children','kids','family','fruhchen','jugend','jugendliche']},
  {id:'obdachlosenhilfe', tag:'Obdachlosenhilfe', icon:'🏠', label:'Obdachlosenhilfe', words:['obdachlos','obdachlose','wohnungslos','wohnungslose','homeless','strassenkinder']},
  {id:'schulen', tag:'Schulen', icon:'🏫', label:'Schulen', words:['schule','schulen','lehrer','bildung','school','teacher','classroom']},
  {id:'menschen', tag:'Menschen in Not', icon:'🤝', label:'Menschen in Not', words:['not','tafel','frauenhaus','gewalt','fluchtling','fluchtlinge','refugee','food','pantry','armut','lebensmittel']}
]);
const byId = new Map(categories.map(c => [c.id, c]));
export const categoryById = id => byId.get(id) || null;

export const normalize = value => String(value ?? '').toLowerCase().replace(/ß/g,'ss')
  .normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();

// Alte und neue Schreibweisen zeigen auf denselben Ländereintrag.
const countryRows = [
  ['DE','Deutschland','Germany'],['AT','Österreich','Austria'],['CH','Schweiz','Switzerland'],
  ['LU','Luxemburg','Luxembourg'],['LI','Liechtenstein','Liechtenstein'],['US','USA','USA','United States'],
  ['GB','Großbritannien','United Kingdom','Vereinigtes Königreich'],['CA','Kanada','Canada'],['IT','Italien','Italy'],
  ['FR','Frankreich','France'],['ES','Spanien','Spain'],['PT','Portugal','Portugal'],['HU','Ungarn','Hungary'],
  ['NL','Niederlande','Netherlands'],['BE','Belgien','Belgium'],['NO','Norwegen','Norway'],['IE','Irland','Ireland'],
  ['JP','Japan','Japan'],['KE','Kenia','Kenya'],['TZ','Tansania','Tanzania'],['PE','Peru','Peru'],['VN','Vietnam','Vietnam'],
  ['PL','Polen','Poland'],['RO','Rumänien','Romania']
];
const countryIndex = new Map();
for (const row of countryRows) for (const name of row) countryIndex.set(normalize(name), row);
export const countryCode = value => countryIndex.get(normalize(value))?.[0] || '';
export function countryName(value, language = 'de') {
  const row = countryIndex.get(normalize(value));
  return row ? row[language === 'en' ? 2 : 1] : String(value ?? '').trim();
}
const homeCountries = {de:['DE','AT','CH','LU','LI'], en:['GB','US','CA','IE']};

const stem = word => word.length > 4 ? word.replace(/(innen|en|er|es|n|e|s)$/,'') : word;
const wordCategories = new Map();
for (const category of categories) for (const word of category.words) {
  const key = stem(normalize(word));
  wordCategories.set(key, [...(wordCategories.get(key) || []), category.tag]);
}
export const categoriesForWord = word => wordCategories.get(stem(normalize(word))) || [];

// Ein Tippfehler darf sein: Abstand 1 (ausgelassen, zu viel, vertauscht oder falsch).
export function nearly(a, b) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const restA = a.slice(i), restB = b.slice(i);
  return restA.slice(1) === restB.slice(1) || restA === restB.slice(1) || restA.slice(1) === restB
    || (restA.length > 1 && restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2));
}

const cache = new WeakMap();
function facts(profile) {
  let value = cache.get(profile);
  if (value) return value;
  const row = countryIndex.get(normalize(profile.country));
  const name = normalize(profile.display_name);
  const place = normalize(profile.city);
  const rest = normalize([profile.bio, ...(profile.interests || []), ...(profile.lists || []).flatMap(l => [l.name, l.occasion])].join(' '));
  value = {name, place, rest, country:normalize((row || [profile.country]).join(' ')), words:[...new Set((name + ' ' + place).split(' '))]};
  cache.set(profile, value);
  return value;
}

// 0 = kein Treffer. Name zählt am meisten, dann Ort, dann Thema und Beschreibung.
export function relevance(profile, query) {
  const q = normalize(query);
  if (!q) return 1;
  const f = facts(profile);
  let score = f.name === q ? 100 : f.name.startsWith(q) ? 40 : f.name.includes(q) ? 30 : 0;
  for (const token of q.split(' ')) {
    const root = stem(token);
    const tags = categoriesForWord(token);
    let best = 0;
    if ((' ' + f.name).includes(' ' + root)) best = 12;
    else if (token.length > 2 && f.name.includes(root)) best = 9;
    else if ((' ' + f.place).includes(' ' + token)) best = 10;
    else if (tags.some(tag => profile.interests?.includes(tag))) best = profile.interests.length === 1 ? 8 : 7;
    else if (token.length > 2 && f.country.includes(token)) best = 4;
    else if (token.length > 2 && f.rest.includes(root)) best = 3;
    else if (token.length > 4 && f.words.some(word => nearly(word, token))) best = 2;
    if (!best) return 0;
    score += best;
  }
  return score;
}

export function parsePlaces(text) {
  const index = {zips:new Map(), names:new Map()};
  let country = '', lastName = '';
  for (const line of text.split('\n')) {
    if (!line || line[0] === '#') continue;
    if (line[0] === '@') { country = line.slice(1); lastName = ''; continue; }
    const [zip, lat, lon, names] = line.split(';');
    const label = names ? names.split('/')[0] : lastName;
    if (names) lastName = label;
    const point = {country, zip, lat:Number(lat), lon:Number(lon), label};
    index.zips.set(country + zip, point);
    // Zeilen ohne Namen gehören zum Ort darüber und zeigen, wie groß er ist.
    for (const name of names ? names.split('/') : [label]) {
      const key = normalize(name);
      const list = index.names.get(key) || [];
      const known = list.find(p => p.country === country && distance(p, point) < 15);
      if (known) known.size++; else list.push({...point, label:name, size:1});
      index.names.set(key, list);
    }
  }
  return index;
}

// Zusammengefasste Postleitzahlen stehen unter der nächstkleineren Nummer.
function zipPoint(index, country, zip) {
  const direct = index.zips.get(country + zip);
  if (direct) return direct;
  for (let value = Number(zip) - 1, steps = 0; value > 0 && steps < 400; value--, steps++) {
    const hit = index.zips.get(country + String(value).padStart(zip.length, '0'));
    if (hit) return {...hit, zip};
  }
  return null;
}

const placeOrder = ['DE','AT','CH','LU','LI'];
export function findPlace(index, input, country = '') {
  const text = String(input ?? '').trim();
  const zip = text.match(/(?:^|\D)(\d{4,5})(?:\D|$)/)?.[1];
  const prefix = {D:'DE', A:'AT', CH:'CH', L:'LU'}[text.match(/^(D|A|CH|L)\s*-?\s*\d/i)?.[1]?.toUpperCase()];
  if (prefix) country = prefix;
  const rank = p => p.country === country ? -1 : placeOrder.indexOf(p.country);
  if (zip) {
    const wanted = normalize(text.replace(zip, '').replace(/\b(?:D|A|CH|L)\s*-/i, ''));
    const options = placeOrder.filter(c => c === 'DE' ? zip.length === 5 : zip.length === 4)
      .map(c => zipPoint(index, c, zip)).filter(Boolean).sort((a, b) => rank(a) - rank(b));
    return options.find(p => wanted && normalize(p.label).startsWith(wanted)) || options[0] || null;
  }
  const key = normalize(text);
  if (key.length < 2) return null;
  // „Frankfurt“ meint eher Frankfurt am Main: Langformen zählen mit, der größte Ort gewinnt.
  const options = [...(index.names.get(key) || [])];
  if (key.length > 2) for (const [name, points] of index.names) if (name.startsWith(key + ' ')) options.push(...points);
  if (options.length) return options.sort((a, b) => Number(b.country === country) - Number(a.country === country)
    || b.size - a.size || a.label.length - b.label.length || rank(a) - rank(b))[0];
  if (key.length < 3) return null;
  if (key.length > 4) for (const [name, points] of index.names) if (nearly(name, key)) return points[0];
  return null;
}

export function distance(a, b) {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function profileDistance(index, origin, profile) {
  const country = countryCode(profile.country);
  if (!index || !origin || !placeOrder.includes(country) || !String(profile.city || '').trim()) return null;
  const point = findPlace(index, profile.city, country);
  return point && point.country === country ? distance(origin, point) : null;
}

export const hasList = profile => Boolean(profile?.user_id && profile.display_name && Array.isArray(profile.lists) && profile.lists.some(l => l?.url));

const isHome = (profile, language) => (homeCountries[language] || homeCountries.de).includes(countryCode(profile.country));

// Filtert und sortiert. Mit Ort: nach Entfernung. Sonst: Relevanz, dann Länder der eigenen Sprache.
export function findProfiles(profiles, {query = '', category = '', country = '', origin = null, radius = 0, index = null, language = 'de'} = {}) {
  const tag = categoryById(category)?.tag;
  const wantedCountry = countryCode(country) || normalize(country);
  const rows = [];
  for (const profile of profiles) {
    if (tag && !profile.interests?.includes(tag)) continue;
    if (wantedCountry && (countryCode(profile.country) || normalize(profile.country)) !== wantedCountry) continue;
    const score = relevance(profile, query);
    if (!score) continue;
    const km = origin ? profileDistance(index, origin, profile) : null;
    if (origin && (km === null || (radius && km > radius))) continue;
    rows.push({profile, score, km, home:isHome(profile, language)});
  }
  return rows.sort((a, b) => origin ? a.km - b.km || b.score - a.score
    : b.score - a.score || Number(b.home) - Number(a.home) || a.profile.display_name.localeCompare(b.profile.display_name, 'de'));
}

// Ohne Treffer werden die Filter schrittweise gelockert, damit nie eine leere Seite entsteht.
export function findSimilar(profiles, options) {
  const steps = [];
  if (options.origin && options.radius) steps.push(['radius', {...options, radius:0}]);
  if (options.query && options.category) steps.push(['category', {...options, category:''}]);
  if (options.query && (options.category || options.country || options.origin)) steps.push(['query', {...options, query:''}]);
  if (options.country || options.origin) steps.push(['place', {...options, country:'', origin:null}]);
  steps.push(['any', {language:options.language, category:options.category}], ['any', {language:options.language}]);
  for (const [reason, next] of steps) {
    const rows = findProfiles(profiles, next);
    if (rows.length) return {reason, rows:rows.slice(0, 6)};
  }
  return {reason:'any', rows:[]};
}

export const audiences = Object.freeze({
  tiere:['Katzen','Hunde','Wildtiere','Tierheime'],
  kinder:['Kinder & Familien','Schulen'],
  menschen:['Menschen in Not','Obdachlosenhilfe'],
  egal:[]
});

// Drei Vorschläge: nah, wenn ein Ort bekannt ist, sonst bunt gemischt.
export function pickThree(profiles, {who = 'egal', origin = null, index = null, scope = 'home', language = 'de', random = Math.random} = {}) {
  const tags = audiences[who] || [];
  let pool = profiles.filter(p => hasList(p) && (tags.length ? p.interests?.some(t => tags.includes(t)) : p.interests?.length));
  if (!pool.length) pool = profiles.filter(hasList);
  if (origin) {
    const near = pool.map(profile => ({profile, km:profileDistance(index, origin, profile)})).filter(r => r.km !== null).sort((a, b) => a.km - b.km);
    if (near.length) return near.slice(0, 3);
  }
  if (scope !== 'world') {
    const home = pool.filter(p => isHome(p, language));
    if (home.length) pool = home;
  }
  const rest = [...pool];
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const picked = [];
  const seen = new Set();
  for (const p of rest) { const key = p.interests?.[0] || ''; if (picked.length < 3 && !seen.has(key)) { picked.push(p); seen.add(key); } }
  for (const p of rest) if (picked.length < 3 && !picked.includes(p)) picked.push(p);
  return picked.map(profile => ({profile, km:null}));
}
