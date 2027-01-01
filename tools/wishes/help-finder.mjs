// Luftschiff-Assistent mit Toolya und Toolina sowie die Bausteine für Vereine.
import {findPlace, pickThree} from './help-finder-model.mjs';

const make = (tag, cls = '') => { const node = document.createElement(tag); if (cls) node.className = cls; return node; };
const mail = (subject, body) => 'mailto:info@toolya.app?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);

export function suggestionMail(ui, query) {
  const name = String(query || '').trim();
  return mail(ui('Wunschliste für Toolya vorschlagen'),
    ui('Hallo Toolya, diese Wunschliste fehlt noch:') + '\n\n' + ui('Name des Vereins oder Projekts:') + ' ' + name + '\n'
    + ui('Link zur Amazon-Wunschliste:') + '\n' + ui('Website, auf der die Liste steht:') + '\n');
}

function qrImage(url) {
  const {modules} = window.EstateQR.create(url, {errorCorrectionLevel:'M'});
  const scale = 8, edge = 4, size = (modules.size + edge * 2) * scale;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff'; context.fillRect(0, 0, size, size);
  context.fillStyle = '#04182b';
  for (let y = 0; y < modules.size; y++) for (let x = 0; x < modules.size; x++)
    if (modules.data[y * modules.size + x]) context.fillRect((x + edge) * scale, (y + edge) * scale, scale, scale);
  return canvas.toDataURL('image/png');
}

export function clubPanel({profile, url, ui, localize, designLink}) {
  const root = make('div', 'help-club');
  const line = (tag, value, cls) => { const node = make(tag, cls); return localize(node, () => { node.textContent = ui(value); }); };
  const note = make('p', 'help-club-status'); note.setAttribute('role', 'status');
  const say = value => { localize(note, () => { note.textContent = ui(value); }); };
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); say('Link kopiert.'); }
    catch { field.focus(); field.select(); say('Kopieren hat nicht geklappt. Markiere den Link und kopiere ihn von Hand.'); }
  };
  const buttons = make('div', 'help-buttons');
  if (typeof navigator.share === 'function') {
    const share = line('button', 'Weitersagen', 'help-action'); share.type = 'button';
    share.onclick = async () => {
      try { await navigator.share({title:profile.display_name, text:ui('Hier siehst du, was gerade gebraucht wird:') + ' ' + profile.display_name, url}); }
      catch (error) { if (error?.name !== 'AbortError') await copy(); }
    };
    buttons.append(share);
  }
  const copyButton = line('button', 'Link kopieren', buttons.children.length ? 'secondary' : 'help-action'); copyButton.type = 'button'; copyButton.onclick = copy;
  buttons.append(copyButton, designLink);
  const field = make('input', 'help-club-link'); field.type = 'text'; field.readOnly = true; field.value = url;
  localize(field, () => field.setAttribute('aria-label', ui('Link zu dieser Wunschliste')));
  const text = make('div');
  text.append(line('h3', 'Weitersagen hilft'), line('p', 'Teile den Link oder zeig den QR-Code: im Tierheim, auf der Vereinsseite oder im Aushang.'), field, buttons, note);
  root.append(text);
  if (window.EstateQR) {
    const image = make('img', 'help-club-qr'); image.width = image.height = 160; image.src = qrImage(url);
    localize(image, () => { image.alt = ui('QR-Code zur Wunschliste von ') + profile.display_name; });
    root.append(image);
  }
  return root;
}

export function mountGuide({directory, places, card, ui, localize, language}) {
  const stage = document.getElementById('helpStage'), guide = document.getElementById('helpGuide'), start = document.getElementById('helpStart');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const answers = {who:'egal', origin:null, scope:'home'};
  let round = 0;
  const line = (tag, value, cls) => { const node = make(tag, cls); return localize(node, () => { node.textContent = ui(value); }); };
  const button = (value, action, cls = 'help-choice') => { const node = line('button', value, cls); node.type = 'button'; node.onclick = action; return node; };
  const show = (step, title, ...nodes) => {
    stage.dataset.step = step;
    const heading = line('h3', title, 'help-question'); heading.tabIndex = -1;
    guide.hidden = false; start.hidden = true;
    guide.replaceChildren(heading, ...nodes);
    heading.focus({preventScroll:true});
  };
  const stop = () => { round++; guide.hidden = true; guide.replaceChildren(); start.hidden = false; stage.dataset.step = 'start'; start.focus({preventScroll:true}); };

  function askWho() {
    const choices = make('div', 'help-choices');
    for (const [id, label] of [['tiere','🐾 Tieren'],['kinder','🧸 Kindern und Familien'],['menschen','🤝 Menschen in Not'],['egal','✨ Überrascht mich']])
      choices.append(button(label, () => { answers.who = id; askWhere(); }));
    show('who', 'Wem möchtest du helfen?', choices, button('Abbrechen', stop, 'help-quiet'));
  }

  function askWhere() {
    const form = make('form', 'help-where');
    const label = line('label', 'Dein Ort oder deine Postleitzahl'); label.htmlFor = 'helpPlace';
    const input = make('input'); input.id = 'helpPlace'; input.maxLength = 60; input.autocomplete = 'off';
    input.setAttribute('aria-describedby', 'helpPlaceNote');
    const note = make('p', 'help-hint'); note.id = 'helpPlaceNote'; note.setAttribute('role', 'status');
    const go = line('button', 'In meiner Nähe', 'help-action'); go.type = 'submit';
    form.append(label, input, go, note);
    form.onsubmit = async event => {
      event.preventDefault();
      if (!input.value.trim()) { localize(note, () => { note.textContent = ui('Trag zuerst deinen Ort ein oder wähle unten eine andere Antwort.'); }); input.focus(); return; }
      const current = ++round; go.disabled = true;
      try {
        answers.index = await places();
        if (current !== round) return;
        answers.origin = findPlace(answers.index, input.value);
        if (answers.origin) { void fly(); return; }
        localize(note, () => { note.textContent = ui('Diesen Ort kennen wir nicht. Versuch es mit der Postleitzahl.'); });
      } catch { localize(note, () => { note.textContent = ui('Die Ortssuche ist gerade nicht erreichbar. Versuch es gleich noch einmal.'); }); }
      go.disabled = false; input.focus();
    };
    const choices = make('div', 'help-choices');
    choices.append(
      button('Im deutschsprachigen Raum', () => { answers.origin = null; answers.scope = 'home'; void fly(); }),
      button('Überall auf der Welt', () => { answers.origin = null; answers.scope = 'world'; void fly(); }));
    show('where', 'Und wo?', form, choices, button('Zurück', askWho, 'help-quiet'));
  }

  async function fly() {
    const current = ++round;
    show('fly', 'Das Luftschiff ist unterwegs …');
    try {
      const [profiles] = await Promise.all([directory(), new Promise(resolve => setTimeout(resolve, calm.matches ? 0 : 2600))]);
      if (current !== round) return;
      const picked = pickThree(profiles, {...answers, language:language()});
      const cards = make('div', 'help-picks');
      cards.append(...picked.map(row => card(row.profile, false, row.km)));
      const again = make('div', 'help-buttons');
      if (!answers.origin) again.append(button('Drei andere zeigen', () => void fly(), 'help-action'));
      again.append(button('Neu fragen', askWho, 'secondary'), button('Schließen', stop, 'secondary'));
      show('land', picked.length ? 'Gelandet! Hier freut man sich über deine Hilfe:' : 'Dazu haben wir noch keine Wunschliste.', cards, again);
      stage.scrollIntoView({block:'start', behavior:calm.matches ? 'auto' : 'smooth'});
    } catch {
      if (current !== round) return;
      show('who', 'Das Luftschiff kommt gerade nicht durch.', button('Erneut versuchen', () => void fly(), 'help-action'), button('Abbrechen', stop, 'help-quiet'));
    }
  }
  start.onclick = askWho;
}
