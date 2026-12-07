"""Context-preserving translation candidates for complete authored paragraphs.
Only offline, noindex previews. A structural match never grants semantic approval.
"""
import argparse,copy,importlib.util,json,re,time
from pathlib import Path
from bs4 import BeautifulSoup,NavigableString,Tag,Comment
from inventory import ROOT,digest
from pilot import validate
from quality import Memory,CLARIFY,key
from compare_large import MODEL,REVISION

spec=importlib.util.spec_from_file_location("full_guide",Path(__file__).with_name("full-guide.py"))
guide=importlib.util.module_from_spec(spec);spec.loader.exec_module(guide)
OUT=ROOT/"test-results/context-guide"
# Same pinned model revisions as the independently verified OPUS benchmark.
OPUS_MODELS={
    "fr":("Helsinki-NLP/opus-mt-de-fr","2b4fe242d21e50e89d2917fa4d0b3616d157e339"),
    "es":("Helsinki-NLP/opus-mt-de-es","0c0187af74abb222c9d53a672e41dec7dc867b3f"),
}
def model_config(profile,lang):
    if profile=="opus":return OPUS_MODELS[lang]
    if profile=="m2m100":return MODEL,REVISION
    raise ValueError("Unknown model profile")
def candidate_valid(source,output):
    output=validate(source,output)
    # A previous model silently dropped the Mac Command-key glyph.
    if source.count("⌘+P")!=output.count("⌘+P"):
        raise ValueError("Protected keyboard shortcut mismatch")
    # Exact template delimiters and service/format identifiers are not prose.
    if source.count("|")!=output.count("|"):
        raise ValueError("Protected template separator mismatch")
    for token in ("Google","ICS"):
        pattern=r"(?<!\w)"+re.escape(token)+r"(?!\w)"
        if len(re.findall(pattern,source))!=len(re.findall(pattern,output)):
            raise ValueError("Protected service/format identifier mismatch")
    if source.count("Monstera")!=output.count("Monstera"):
        raise ValueError("Protected botanical name mismatch")
    # Observed French false friend: a living plant is not a factory.
    if re.search(r"Pflanz|Gieß|Monstera|Jede behält",source,re.I) and re.search(r"\busines?\b",output,re.I):
        raise ValueError("Observed plant/factory mistranslation")
    return output
SELECTOR="main p, main li, main aside"
INLINE={"strong","b","em","i","span","a","time","small","sup","sub"}
MARKER=re.compile(r"\[\[\s*(/?)\s*([0-9]+)\s*\]\]")
def normalize(s):return " ".join(s.split())
def blocks(soup):
    for index,node in enumerate(soup.select(SELECTOR)):
        if guide.review_only(node) or node.select_one("["+guide.REVIEW_ATTR+"]"):continue
        tags=[c for c in node.children if isinstance(c,Tag)]
        if not tags or any(t.name not in INLINE or t.find(True) or not normalize(t.get_text()) for t in tags):continue
        source=normalize(node.get_text("",strip=False))
        if not source or len(source)>1000 or "[[" in source or "]]" in source:continue
        parts=[];n=0
        for c in node.children:
            if isinstance(c,Comment):continue
            if isinstance(c,Tag):
                n+=1;parts.append(f"[[{n}]]{c.get_text()}[[/{n}]]")
            else:parts.append(str(c))
        yield index,node,source,normalize("".join(parts)),tags
# Sentence boundaries are conservative: never split inside a marked inline node.
# Keep tag ids global across the paragraph; remap locally for each model call.
BOUNDARY=re.compile(r'(?<=[.!?])\s+(?=[A-ZÄÖÜ„“])')
SENTENCE_CLARIFY={
    "Melde dich an.":"Melde dich bei deinem Benutzerkonto an.",
    "Beschrifte eine Seite, die auch im Stapel sichtbar bleibt.":"Schreibe die Kennzeichnung auf eine Seite des Kartons, die auch im Stapel sichtbar bleibt.",
    "Wähle im Druckdialog die passenden Kisten und das A4-Raster.":"Wähle im Druckdialog die passenden Kartons und das Layout mit mehreren Etiketten auf einem Blatt im Format A4.",
    "Vergib jeder Kiste eine eindeutige Nummer und schreibe dieselbe Nummer auf das Etikett.":"Ordne jedem Karton eine eindeutige Nummer zu und schreibe dieselbe Nummer auf das Etikett.",
    "Wenn du eine Kiste umstellst, aktualisiere ihren Standort im Werkzeug.":"Wenn du einen Karton an einen anderen Ort stellst, aktualisiere seinen Standort in der Anwendung.",
    "Prüfe zuerst die Erde.":"Prüfe zuerst die Feuchtigkeit der Erde im Pflanzentopf.",
    "Suche unter Pflanze anlegen nach einem Namen wie Monstera oder Orchidee.":"Suche in der Funktion zum Hinzufügen einer Pflanze nach dem Namen einer Pflanze, beispielsweise Monstera oder Orchidee.",
    "Kommt der Akkuschrauber am 12. Mai zurück, öffnest du den Eintrag in der Verleih-Zentrale und wählst Zurückgegeben.":"Wenn du die elektrische Schraubmaschine am 12. Mai zurückbekommst, öffnest du den Eintrag in der Übersicht der an andere Personen verliehenen Gegenstände und wählst Zurückgegeben.",
}

# Exact German source paraphrases for observed model errors. These are prompts,
# not a maintained target-language dictionary. Existing DE/EN pages stay intact.
BASE_CLARIFY={
    "Kisten beschriften":"Etiketten auf die Umzugskisten kleben",
    "Kiste beschriften":"Ein Etikett auf die Umzugskiste kleben",
    "Standort anlegen":"Einen neuen Standort hinzufügen",
    "Standort Name":"Name des Standorts",
    "Standort speichern":"Den Standort in der Anwendung speichern",
    "Kiste speichern & QR-Code":"Die Umzugskiste speichern und den QR-Code erzeugen",
    "Kisten und Inhalte finden":"Nach Umzugskisten und deren Inhalt suchen",
    "Was gehört auf eine beschriftete Umzugskiste?":"Welche Informationen sollen auf dem Etikett einer Umzugskiste stehen?",
    "Zählerstände dokumentieren":"Die Messwerte der Stromzähler und Wasserzähler dokumentieren",
    "Rückgabeerinnerungen für verliehene Dinge":"Erinnerungen an die Rückgabe von Gegenständen, die man anderen Personen geliehen hat",
    "Inventar als PDF":"Inventarliste als PDF",
    "Zum Inhalt":"Zum Hauptinhalt der Seite springen",
    "Pflanzenpflege-App mit Gießplan für deine Pflanzen":"Anwendung zur Pflege von Pflanzen mit einem Zeitplan für das Bewässern deiner Pflanzen",
    "Pflanzenpflege-App mit Gießplan":"Anwendung zur Pflanzenpflege mit einem Zeitplan für die Bewässerung",
    "Gießplan erstellen":"Einen Zeitplan für das Bewässern der Pflanzen erstellen",
    "Gießplan erstellen und Gießen eintragen":"Einen Bewässerungsplan erstellen und das Bewässern der Pflanzen dokumentieren",
    "Fälligkeit ansehen und Gießen festhalten":"Den nächsten Termin für das Bewässern der Pflanzen ansehen und die erfolgte Bewässerung dokumentieren",
    "Gießplan bei Bedarf ändern":"Den Zeitplan für die Bewässerung der Pflanzen bei Bedarf ändern",
    "Pflanze anlegen":"Eine Pflanze zur Pflanzenliste hinzufügen",
    "Gießen":"Die Pflanze mit Wasser versorgen",
    "Wie unterscheide ich zwei Gießpläne?":"Wie unterscheide ich zwei Zeitpläne für die Bewässerung von Pflanzen?",
    "Häufige Fragen zum Gießplan":"Häufige Fragen zum Zeitplan für die Bewässerung von Pflanzen",
    "Wie berechnet Toolya den nächsten Gießtermin?":"Wie berechnet Toolya den nächsten Termin für die Bewässerung der Pflanze?",
    "Woher kommt die angezeigte Gießmenge?":"Woher stammt die angezeigte Menge Wasser für die Pflanze?",
    "Verliehene Gegenstände verwalten und Rückgaben verfolgen":"Gegenstände verwalten, die andere Personen von mir geliehen haben, und ihre Rückgabe verfolgen",
    "Verliehene Dinge öffnen":"Die Liste der Gegenstände öffnen, die andere Personen von mir geliehen haben",
    "Verleih eintragen":"Einen Gegenstand erfassen, den eine andere Person von mir geliehen hat",
    "Vorlage für die Verleihliste":"Vorlage für die Liste der Gegenstände, die andere Personen von mir geliehen haben",
    "Verliehene Dinge erfassen und als zurückgegeben markieren":"Gegenstände erfassen, die andere Personen von mir geliehen haben, und ihre Rückgabe dokumentieren",
    "Verleih-Zentrale & Historie":"Übersicht und Verlauf der an andere Personen verliehenen Gegenstände",
    "Verleihliste für Gegenstände: Vorlage zum Kopieren":"Liste der an andere Personen verliehenen Gegenstände: Vorlage zum Kopieren",
    "Häufige Fragen zu verliehenen Gegenständen":"Häufige Fragen zu Gegenständen, die andere Personen von mir geliehen haben",
    "Rückgabetermin in den Kalender übernehmen":"Den Termin für die Rückgabe des Gegenstands in den Kalender eintragen",
}
# This exact authored copyable template is segmented before model inference.
# The separators and order are generated by code, not by the model.
TEMPLATE_LABEL="Zeile zum Kopieren:"
TEMPLATE_BODY="Gegenstand (mit Zubehör) | Verliehen an | Ausgeliehen am | Rückgabe geplant für | Zurückgegeben am"
TEMPLATE_SOURCE=TEMPLATE_LABEL+" "+TEMPLATE_BODY
TEMPLATE_FIELDS=tuple(TEMPLATE_BODY.split(" | "))
TEMPLATE_PROMPTS=(
    "Gegenstand (mit Zubehör)",
    "Name der Person, die den Gegenstand von mir geliehen hat",
    "Datum, an dem ich den Gegenstand verliehen habe",
    "Vereinbartes Datum für die Rückgabe des Gegenstands",
    "Datum der tatsächlichen Rückgabe des Gegenstands",
)
def join_template(outputs):
    if len(outputs)!=len(TEMPLATE_FIELDS):raise ValueError("Template field count")
    fields=[]
    for source,value in zip(TEMPLATE_FIELDS,outputs,strict=True):
        value=candidate_valid(source,value)
        if value==source or "|" in value or "\n" in value or "\r" in value:
            raise ValueError("Invalid template field")
        fields.append(value)
    return candidate_valid(TEMPLATE_BODY," | ".join(fields))

# Compare exact authored source paraphrases without guessing semantic equivalence.
TITLE_PROMPTS=(
    "Umzugskisten organisieren und mit Etiketten versehen",
    "Die Kisten für den Wohnungsumzug organisieren und Etiketten darauf kleben",
)
# These prompts preserve the same original inline labels and numeric examples.
# Explicitly mapped only to the exact source; never modify arbitrary live text.
MARKED_CLARIFY={
    "Gib bei Standort Name den Raum oder Lagerort ein, zum Beispiel „Küche in der neuen Wohnung“.":"Gib den Raum oder Lagerort in das Feld [[1]]Standort Name[[/1]] ein, beispielsweise die Küche in der neuen Wohnung.",
    "Wähle beim Öffnen in der Tabellen-App für die Spalte Kistennummer das Format Text, damit eine Nummer wie 07 ihre führende Null behält.":"Öffne die Tabelle und wähle für die Spalte [[1]]Kistennummer[[/1]] das Format [[2]]Text[[/2]], damit die Nummer [[3]]07[[/3]] weiterhin mit einer Null beginnt.",
    "Öffne Kisten und Inhalte finden und suche etwa nach „Wasserkocher“.":"Öffne die Funktion [[1]]Kisten und Inhalte finden[[/1]] und suche zum Beispiel nach einem elektrischen Gerät zum Kochen von Wasser.",
}

def sentence_units(marked):
    positions=[];opened=None;cursor=0
    # Do not split dates/ordinals such as 12. Mai into separate sentences.
    def boundaries(start,end):
        return [(b.start(),b.end()) for b in BOUNDARY.finditer(marked,start,end) if not re.search(r"\d\.$",marked[:b.start()])]
    for m in MARKER.finditer(marked):
        if opened is None:
            positions.extend(boundaries(cursor,m.start()))
        n=int(m[2])
        if m[1]:
            if opened!=n:raise ValueError("Malformed source markers")
            opened=None
        else:
            if opened is not None:raise ValueError("Nested source markers")
            opened=n
        cursor=m.end()
    if opened is not None:raise ValueError("Unclosed source marker")
    positions.extend(boundaries(cursor,len(marked)))
    start=0;units=[]
    for end,next_start in [*positions,(len(marked),len(marked))]:
        part=marked[start:end].strip();start=next_start
        if not part:continue
        ids=[int(m[2]) for m in MARKER.finditer(part) if not m[1]]
        local=MARKER.sub(lambda m:"[["+m[1]+str(ids.index(int(m[2]))+1)+"]]",part)
        units.append((normalize(MARKER.sub("",part)),local,ids))
    if not units:raise ValueError("Empty sentence split")
    return units
def join_sentences(results):
    plain="";spans=[]
    for value,local_spans,ids in results:
        if plain:plain+=" "
        offset=len(plain);plain+=value
        spans.extend((a+offset,b+offset,ids[n-1]) for a,b,n in local_spans)
    return plain,spans
def sentence_valid(source,value):
    value=candidate_valid(source,value)
    if value==source and re.search(r"[a-zäöüß]{3,}",source) and source not in {"Toolya","Amazon"}:
        raise ValueError("Untranslated sentence")
    if source.endswith((".","!","?")) and not value.endswith((".","!","?")):
        raise ValueError("Missing sentence termination")
    return value


# Alternate prompt: quote one inline label instead of asking the model to
# reproduce fragile numbered markup. Do not guess missing quote boundaries.
QUOTE_PAIR=re.compile(r'«([^«»“”„"]+)»|“([^«»“”„"]+)”|„([^«»“”„"]+)“|"([^«»“”„"]+)"')
QUOTE_CHARS=re.compile(r'[«»“”„"]')
def quote_prompt(marked):
    if QUOTE_CHARS.search(marked):return None
    if sum(not m[1] for m in MARKER.finditer(marked))!=1:return None
    return MARKER.sub(lambda m:"»" if m[1] else "«",marked)
def quoted_span(source,output):
    matches=list(QUOTE_PAIR.finditer(output))
    if len(matches)!=1:raise ValueError("Ambiguous quoted label")
    m=matches[0]
    if QUOTE_CHARS.search(output[:m.start()]+output[m.end():]):
        raise ValueError("Unexpected extra quote")
    phrase=next(g for g in m.groups() if g is not None).strip()
    if not phrase:raise ValueError("Empty quoted label")
    suffix=output[m.end():]
    if re.match(r"^\s+[.,!?;:]",suffix):suffix=suffix.lstrip()
    plain=output[:m.start()]+phrase+suffix
    sentence_valid(source,plain)
    return plain,[(m.start(),m.start()+len(phrase),1)]

def marked_spans(source,output,tag_count):
    plain=[];spans=[];pos=0;opened=None;seen=set();cursor=0
    for m in MARKER.finditer(output):
        part=output[cursor:m.start()];plain.append(part);pos+=len(part)
        n=int(m[2])
        if n<1 or n>tag_count:raise ValueError("Unexpected marker")
        if not m[1]:
            if opened is not None or n in seen:raise ValueError("Duplicate or nested marker")
            opened=(n,pos)
        else:
            if opened is None or opened[0]!=n or pos<=opened[1]:raise ValueError("Unmatched or empty marker")
            spans.append((opened[1],pos,n));seen.add(n);opened=None
        cursor=m.end()
    plain.append(output[cursor:]);plain="".join(plain)
    if opened is not None or seen!=set(range(1,tag_count+1)) or "[[" in plain or "]]" in plain:raise ValueError("Missing or damaged marker")
    if "[" in plain or "]" in plain:raise ValueError("Unexpected residual bracket")
    validate(source,plain)
    return plain,spans

# Repair only a missing final bracket of an otherwise recognizable closing
# marker. Never reconstruct lost IDs, lost words, or missing opening markers.
PARTIAL_CLOSE=re.compile(r"\[\[/([1-9][0-9]*)\](?!\])")
def recover_marker_spans(source,output,tag_count):
    try:
        plain,spans=marked_spans(source,output,tag_count)
        return plain,spans,False
    except ValueError as original:
        corrected,count=PARTIAL_CLOSE.subn(lambda m:"[[/"+m[1]+"]]",output)
        if not count or count>tag_count:raise original
        plain,spans=marked_spans(source,corrected,tag_count)
        return plain,spans,True

def aligned_spans(source,output,phrases):
    validate(source,output);spans=[]
    for n,phrase in enumerate(phrases,1):
        if not phrase:raise ValueError("Missing translated inline phrase")
        matches=list(re.finditer(r"(?<!\w)"+re.escape(phrase)+r"(?!\w)",output,re.I))
        if len(matches)!=1:raise ValueError("Ambiguous inline phrase")
        m=matches[0];spans.append((m.start(),m.end(),n))
    spans.sort()
    if any(a[1]>b[0] for a,b in zip(spans,spans[1:])):raise ValueError("Overlapping inline phrases")
    return output,spans
def restore(soup,target,tags,plain,spans,lang):
    target.clear();pos=0
    for start,end,n in sorted(spans):
        target.append(NavigableString(plain[pos:start]))
        original=tags[n-1]
        tag=soup.new_tag(original.name,attrs=copy.deepcopy(original.attrs))
        # Never construct a link or markup from model output.
        tag.string=plain[start:end];target.append(tag);pos=end
    target.append(NavigableString(plain[pos:]));target["lang"]=lang
def self_test():
    p,sp=restore_label_anchor("Tippe auf Start.",'Tap "ZXQLABEL".','Press "ZXQLABEL".',"Begin")
    assert p=='Press "Begin".' and p[sp[0][0]:sp[0][1]]=="Begin"
    p,sp=restore_label_anchor("Suche Monstera unter Start.",'Find ZXQBOTANICAL in "ZXQLABEL".','Find ZXQBOTANICAL in "ZXQLABEL".',"Begin")
    assert p=='Find Monstera in "Begin".' and p[sp[0][0]:sp[0][1]]=="Begin"
    p,sp=restore_label_anchor("Suche Monstera unter Start.",'Find Monstera in "ZXQLABEL".','Find Monstera in "ZXQLABEL".',"Begin")
    assert p=='Find Monstera in "Begin".' and p[sp[0][0]:sp[0][1]]=="Begin"
    for bad in ('Find Monstrua in "ZXQLABEL".','Find MonsteraX in "ZXQLABEL".','Find Monstera Monstera in "ZXQLABEL".'):
        try:restore_label_anchor("Suche Monstera unter Start.",'Find Monstera in "ZXQLABEL".',bad,"Begin")
        except ValueError:pass
        else:raise AssertionError("Altered botanical name accepted")

    # Reproduce the exact known mutated proper-name token without approving
    # a sentence. Generic, joined, duplicated or unknown names stay rejected.
    for prompt in (BOTANICAL_PRIOR_PROMPT,FOLLOWUP_SENTENCES["plant-care"][BOTANICAL_SOURCE][1]):
        raw='Find Monstrua or orchid in "ZXQLABEL".'
        repaired,changed=restore_observed_botanical_name(BOTANICAL_SOURCE,prompt,raw)
        assert changed and repaired=='Find Monstera or orchid in "ZXQLABEL".'
        plain,spans=restore_label_anchor(BOTANICAL_SOURCE,prompt,repaired,"Begin")
        assert "Monstera" in plain and plain[spans[0][0]:spans[0][1]]=="Begin"
        for bad_name in ('MonstruaX','Monstrua Monstrua','Monstera Monstrua','OtherName'):
            wrong='Find '+bad_name+' in "ZXQLABEL".'
            assert restore_observed_botanical_name(BOTANICAL_SOURCE,prompt,wrong)==(wrong,False)
        assert restore_observed_botanical_name("Other source",prompt,raw)==(raw,False)
    watering="Wenn du die Pflanze gegossen hast, tippe auf Gießen."
    prior='Nachdem du der Zimmerpflanze Wasser gegeben hast, tippe auf "ZXQLABEL".'
    raw='Après avoir donné de l\'eau à la plante, appuyez sur "ZXQLABEL."'
    corrected,changed=repair_anchor_termination(watering,prior,raw)
    assert changed and corrected.endswith('"ZXQLABEL".')
    plain,spans=restore_label_anchor(watering,prior,corrected,"Fixture label")
    assert plain.endswith('"Fixture label".') and plain[spans[0][0]:spans[0][1]]=="Fixture label"
    assert repair_anchor_termination("Other source",prior,raw)==(raw,False)
    assert repair_anchor_termination(watering,prior,raw+' ZXQLABEL')==(raw+' ZXQLABEL',False)
    for source, prompt in FR_PLANT_PROMPTS.items():
        assert followup_profile("plant-care","fr",source,"English",("fixture","rev"))==(prompt,OPUS_MODELS["fr"],"context-followup-de-fr-v1","de")
        assert followup_profile("plant-care","es",source,"English",("fixture","rev"))==("English",("fixture","rev"),"context-followup-en-v1","en")
        assert sorted(re.findall(r"\d+",source))==sorted(re.findall(r"\d+",prompt))
    assert FR_PLANT_PROMPTS["Wenn du die Pflanze gegossen hast, tippe auf Gießen."].count(ANCHOR)==1
    for bad in (lambda:followup_semantic_guard("Die Karte zeigt den alten Termin weiter an.","L'entrée de l'usine indique la date."),lambda:followup_semantic_guard("Pflanzenpflege öffnen","Soins ménagères"),lambda:followup_semantic_guard("Datum des letzten Gießens","Fecha de la última rebaja")):
        try:bad()
        except ValueError:pass
        else:raise AssertionError("Observed false friend accepted")
    for bad in (lambda:candidate_valid("Monstera","Monstrua"),lambda:candidate_valid("Pflanzenpflege","Entretien de l\'usine")):
        try:bad()
        except ValueError:pass
        else:raise AssertionError("Known semantic/name regression accepted")
    for value in ("Press.", "ZXQLABEL ZXQLABEL.", "Press XZXQLABEL."):
        try:restore_label_anchor("Tippe auf Start.","Tap ZXQLABEL.",value,"Begin")
        except ValueError:pass
        else:raise AssertionError("Invalid anchor accepted")
    assert exact_plain_override("First. Second.",{"Second.":"Changed."},{"First.":"Start."})=="Start. Changed."
    assert exact_plain_override("First.",{"First.":None},{}) is None
    try:exact_plain_override("First. Second.",{"Second.":"Changed."},{})
    except ValueError:pass
    else:raise AssertionError("Missing sentence accepted")
    sample='<main><p>Öffne <strong>Toolya</strong> und wähle <a href="#x">Start</a>.</p><p data-private>PRIVATE</p></main>'
    s=guide.prepare(sample);[(i,node,source,marked,tags)]=list(blocks(s))
    assert "PRIVATE" not in source and "[[1]]Toolya[[/1]]" in marked
    plain,spans=marked_spans(source,"Choisir [[2]]Départ[[/2]] dans [[1]]Toolya[[/1]].",2)
    restore(s,node,tags,plain,spans,"fr")
    assert node.select_one("a")["href"]=="#x" and node.select_one("strong").text=="Toolya"
    assert node.text==plain and node["lang"]=="fr"
    p,x=aligned_spans(source,"Choisir Départ dans Toolya.",["Toolya","Départ"]);assert len(x)==2
    for bad in ["Toolya sans marqueur","[[1]]Toolya[[/2]] [[2]]X[[/2]]","[[1]]Toolya[[/1]] [[1]]X[[/1]]","[[1]]Toolya[[/1]] [[2]]<script>[[/2]]"]:
        try:marked_spans(source,bad,2)
        except ValueError:pass
        else:raise AssertionError(bad)
    try:aligned_spans(source,"Toolya Toolya Départ",["Toolya","Départ"])
    except ValueError:pass
    else:raise AssertionError("Ambiguous alignment accepted")
    units=sentence_units("Melde dich an. Gib bei [[1]]Standort Name[[/1]] den Raum ein. Tippe auf [[2]]Speichern[[/2]].")
    assert [u[0] for u in units]==["Melde dich an.","Gib bei Standort Name den Raum ein.","Tippe auf Speichern."]
    assert units[2][1]=="Tippe auf [[1]]Speichern[[/1]]." and units[2][2]==[2]
    assert len(sentence_units("Lies [[1]]Abschnitt A. Abschnitt B[[/1]]. Dann weiter."))==2
    plain,spans=join_sentences([("A.",[],[]),("B C.",[(2,3,1)],[2])])
    assert plain=="A. B C." and spans==[(5,6,2)]
    try:sentence_valid("Melde dich an.","Connectez-vous")
    except ValueError:pass
    else:raise AssertionError("Missing termination accepted")
    assert quote_prompt("Tippe auf [[1]]Speichern[[/1]].")=="Tippe auf «Speichern»."
    assert quote_prompt('Wähle [[1]]Start[[/1]] und „Beispiel“.') is None
    assert quote_prompt("Wähle [[1]]A[[/1]] und [[2]]B[[/2]].") is None
    assert quoted_span("Tippe auf Speichern.","Appuyez sur « Enregistrer ».")==("Appuyez sur Enregistrer.",[(12,23,1)])
    for bad in ['Appuyez sur « Enregistrer.', 'Appuyez sur « A » et « B ».','Appuyez sur « A » "B.']:
        try:quoted_span("Tippe auf Speichern.",bad)
        except ValueError:pass
        else:raise AssertionError("Invalid quote accepted")
    assert recover_marker_spans("Tippe auf Speichern.","Pulse en [[1]]Guardar[[/1].",1)==("Pulse en Guardar.",[(9,16,1)],True)
    assert recover_marker_spans("Tippe auf Speichern.","Pulse en [[1]]Guardar[[/1]].",1)[2] is False
    for bad in ["Pulse en [[1]]Guardar[[/2].","Pulse en Guardar[[/1].","Pulse en [[1]]Guardar[[/1]. [9]","Pulse en [[1]]Guardar[[/1]. [[1]]Otra[[/1].","Pulse en [[1]][[/1]."]:
        try:recover_marker_spans("Tippe auf Speichern.",bad,1)
        except ValueError:pass
        else:raise AssertionError("Unsafe marker repair accepted")
    for source,prompt in MARKED_CLARIFY.items():
        units=sentence_units(prompt)
        assert len(units)==1
        ids=units[0][2]
        assert ids==list(range(1,len(ids)+1))
        assert sorted(re.findall(r"\d+",MARKER.sub("",prompt)))==sorted(re.findall(r"\d+",source))
    assert len(TITLE_PROMPTS)==2 and len(set(TITLE_PROMPTS))==2
    assert model_config("opus","fr")[0]=="Helsinki-NLP/opus-mt-de-fr"
    assert model_config("opus","es")[1]!=model_config("opus","fr")[1]
    assert candidate_valid("Strg+P und ⌘+P","Ctrl+P et ⌘+P")=="Ctrl+P et ⌘+P"
    try:candidate_valid("Strg+P und ⌘+P","Ctrl+P et +P")
    except ValueError:pass
    else:raise AssertionError("Lost shortcut accepted")
    # Real profile scope and synthetic sensitive mixed-block regression.
    assert len(sentence_units("Am 12. Mai kommt die Kiste zurück. Dann weiter."))==2
    assert join_template(["Field A","Field B","Field C","Field D","Field E"])=="Field A | Field B | Field C | Field D | Field E"
    for invalid in (lambda:join_template(["A","B"]),lambda:join_template(["Field A","Field B | X","Field C","Field D","Field E"]),lambda:candidate_valid("A | B","A B"),lambda:candidate_valid("Google und ICS","Google")):
        try:invalid()
        except ValueError:pass
        else:raise AssertionError("Unsafe template or identifier accepted")
    guide.configure_page("plant-care")
    guarded=guide.prepare('<html lang="de"><head><title>Pflanzenpflege</title><meta name="description" content="Düngung und Dosierung"></head><body><main><p>Öffne <strong>Pflanzenliste</strong>.</p><p>Prüfe die <strong>Dosierung</strong> des Düngers.</p><p data-private>PRIVATE</p></main><footer>Datenschutz</footer></body></html>')
    assert [r[0] for r in blocks(guarded)]==[0]
    allowed=[r[0] for r in guide.slots(guarded)]
    assert not any("Dosierung" in s or "Düng" in s or "PRIVATE" in s or "Datenschutz" in s for s in allowed)
    assert len(guide.review_evidence(guarded))==3
    guide.configure_page("lent-items")
    real=guide.prepare(guide.SOURCE.read_text(encoding="utf-8"))
    assert guide.review_evidence(real) and list(blocks(real)) and guide.slots(real)
    assert sum(source==TEMPLATE_SOURCE for _,_,source,_,_ in blocks(real))==1
    assert TEMPLATE_BODY in [r[0] for r in guide.slots(real)]
    followup_scope("lent-items",{digest(s):s for s,*_ in guide.slots(real)},list(blocks(real)))
    guide.configure_page("plant-care")
    real=guide.prepare(guide.SOURCE.read_text(encoding="utf-8"))
    followup_scope("plant-care",{digest(s):s for s,*_ in guide.slots(real)},list(blocks(real)))
    guide.configure_page("parking-spot")
    parking=guide.prepare(guide.SOURCE.read_text(encoding="utf-8"))
    parking_slots={s for s,*_ in guide.slots(parking)}
    assert parking_slots and list(blocks(parking))
    assert "Parkplatz-Merker öffnen" in parking_slots
    assert not any(guide.PARKING_REVIEW.search(s) or guide.SENSITIVE.search(s) for s in parking_slots)
    assert guide.review_evidence(parking)
    guide.configure_page("toolya-dashboard")
    dashboard=guide.prepare(guide.SOURCE.read_text(encoding="utf-8"))
    dashboard_slots=[s for s,*_ in guide.slots(dashboard)]
    assert dashboard_slots and list(blocks(dashboard))
    assert "Mein Dashboard öffnen" in dashboard_slots
    assert not any(guide.DASHBOARD_REVIEW.search(s) or guide.SENSITIVE.search(s) for s in dashboard_slots)
    assert dashboard.select_one("section#speicherung["+guide.REVIEW_ATTR+"]")
    assert dashboard.select_one("section#einkaufsliste["+guide.REVIEW_ATTR+"]")
    assert dashboard.select_one("details["+guide.REVIEW_ATTR+"]")
    assert len(dashboard.select("img[src]"))==1
    assert all(not guide.review_only(node) for _,node,_,_,_ in blocks(dashboard))
    assert not any("PRIVATE" in s for s,*_ in guide.slots(guide.prepare('<main><p data-private>PRIVATE</p><p>Aufgaben hinzufügen</p><p>Mit dem Konto synchronisieren.</p></main>')))
    guide.configure_page("moving-boxes")
    print("PASS contextual markup restoration, protected shortcuts, profile scope and sensitive block exclusion")

# Exact-source routing from reviewed regression evidence, not a language-wide
# quality decision. No target strings are checked in. The French watering
# action has no acceptable candidate in this experiment and is withheld.
REVIEW_ROUTES={
    "lending-title":"opus-en-active","lending-cta":"opus-en-active",
    "recipient":"opus-en-active","handover-date":"opus-en-active",
    "returned":"opus-en-active","calendar-once":"opus-en-active",
    "duration":"opus-en-active","add-plant":"opus-en-reference",
    "water-interval":"opus-en-active","water-schedule":"m2m-de-active",
    "water-action":"opus-en-active",
}
def reviewed_routes(page,raw,lang):
    spec=importlib.util.spec_from_file_location("semantic_regressions",Path(__file__).with_name("semantic-regressions.py"))
    regression=importlib.util.module_from_spec(spec);spec.loader.exec_module(regression)
    report=json.loads((regression.OUT/"report.json").read_text(encoding="utf-8"))
    expected=regression.load_cases()
    if report.get("schema")!=1 or report.get("releaseApproved") is not False or report.get("selection") is not None or report.get("cases")!=expected:
        raise ValueError("Regression evidence missing, changed or unexpectedly approved")
    values={};evidence=[]
    for row in expected:
        if row["page"]!=page or row["id"] not in REVIEW_ROUTES:continue
        if row["sourceSha256"]!=digest(raw):raise ValueError("Stale public source evidence")
        source=row["source"];profile=REVIEW_ROUTES[row["id"]]
        item={"id":row["id"],"source":source,"profile":profile,"needs_review":True}
        if row["id"]=="water-action" and lang=="fr":
            values[source]=None;item["reason"]="No acceptable French candidate in regression review";evidence.append(item);continue
        model,revision,source_locale=regression.profile_config(profile,lang)
        p=report["languages"][lang][profile]
        if (p["model"],p["revision"],p["sourceLocale"])!=(model,revision,source_locale):raise ValueError("Model provenance mismatch")
        matches=[x for x in p["candidates"] if x["id"]==row["id"]]
        if len(matches)!=1:raise ValueError("Missing regression candidate")
        x=matches[0];prompt=regression.prompt_for(row,profile)
        if x["source"]!=source or x["prompt"]!=prompt or x["structuralValid"] is not True or x["needsSemanticReview"] is not True:raise ValueError("Invalid regression evidence")
        value=regression.checked(row,x["output"],prompt)
        values[source]=value;item.update(model=model,revision=revision,prompt=prompt,candidate=value);evidence.append(item)
    return values,evidence

def exact_plain_override(source,routes,translated_units):
    """For a plain slot, preserve every sentence; never replace a substring."""
    if source in routes:return routes[source]
    units=sentence_units(normalize(source))
    if not any(s in routes for s,_,_ in units):return None
    if any(ids for _,_,ids in units):raise ValueError("Unexpected inline markers")
    results=[]
    for sentence,_,_ in units:
        value=routes[sentence] if sentence in routes else translated_units.get(sentence)
        if value is None:raise ValueError("Untranslated sentence in reviewed plain slot")
        results.append(sentence_valid(sentence,value))
    return candidate_valid(source," ".join(results))


# Exact source follow-up cases from run 47704654906. English prompts are
# source-language clarifications only. All newly generated candidates are
# unreviewed and remain restricted to isolated, noindex previews.
FOLLOWUP_PLAIN={
    "lent-items":{
        "Verleih eintragen":"Record an item you lend to another person",
        "Termin ändern oder Rückgabe festhalten":"Change the date or record the return of the item",
        "Ergänze Zubehör, wenn ihr bei der Rückgabe prüfen wollt, ob alles dabei ist.":"List the accessories if you want to check that everything is included when the borrower gives the item back.",
        "Vorlage für die Verleihliste":"Template for a list of items you lend to others",
        "Verliehene Dinge erfassen und als zurückgegeben markieren":"Record items you lend to others and mark them as returned",
        "Verleih-Zentrale & Historie":"Overview and history of items you lend to others",
        "Verleihliste für Gegenstände: Vorlage zum Kopieren":"List of items lent to others: copyable template",
        "Häufige Fragen zu verliehenen Gegenständen":"Frequently asked questions about items you lend to others",
        "Unterscheiden sich Rückgabetermin und Ausleihdauer?":"Are the agreed return date and the length of the loan different?",
        "Für eine einfache Verleihliste reichen Gegenstand, Name, Ausleihdatum und geplanter Rückgabetermin.":"A simple list of items you lend to others only needs the item, the person's name, the date you lent it and the planned return date.",
        "Wenn sich die Rückgabe vom 10. auf den 12. Mai verschiebt, ändere das Datum im Verleih-Eintrag und passe den gespeicherten Termin auch im Kalender an.":"If the return date changes from 10 May to 12 May, change the date in the lending record and also update the saved event in your calendar.",
        "Wenn du einen Akkuschrauber am 3. Mai verleihst und die Rückgabe für den 10. Mai vereinbarst, ist der 10. Mai dein Termin.":"If you lend a cordless electric screwdriver on 3 May and agree on a return date of 10 May, your due date is 10 May.",
        "Die Anzeige „Über 30 Tage verliehen“ zählt separat die Dauer seit dem Ausleihdatum.":"The display for items on loan for over 30 days separately counts the time since you lent the item.",
        "Sie zählt aktive Ausleihen, die vor mehr als 30 Tagen begonnen haben.":"It counts active loans of your items that began more than 30 days ago.",
    },
    "plant-care":{
        "Pflanzenpflege öffnen":"Open the application for taking care of indoor plants",
        "Lege jede Pflanze einzeln an und trage denselben Standort ein.":"Create a separate entry for each indoor plant and enter the same location.",
        "Wenn du am 8. Mai kontrollierst und entscheidest, noch nicht zu gießen, lass das Datum des letzten Gießens stehen.":"If you check the plant on 8 May and decide not to water it yet, keep the date when you last watered the plant unchanged.",
        "Wenn du am 9. Mai tatsächlich gießt und das einträgst, fällt der nächste Termin bei fünf Tagen Abstand auf den 14. Mai.":"If you water the indoor plant on 9 May and record the watering, the next check will be on 14 May because the interval is five days.",
        "Die Karte zeigt den alten Termin weiter an.":"The plant entry still shows the previous scheduled date.",
        "Prüfe das zuletzt eingetragene Gießdatum, falls der angezeigte Termin unerwartet ist.":"Check the last recorded watering date if the displayed due date is unexpected.",
        "Jede behält ihren eigenen Gießrhythmus.":"Each indoor plant has its own watering schedule.",
        "Ob die Pflanze Wasser braucht, prüfst du vor dem Gießen an der Erde.":"Check the soil before watering to see whether the plant needs water.",
    },
}
# Use the actual UI meaning, not a long descriptive status as a button label.
# Checked-in DE/EN app labels remain unchanged. Candidate labels are not
# activated in the app until a separate reviewed runtime bundle is ready.
FOLLOWUP_LABELS={
    "lent-items":{"Zurückgegeben":"Already returned"},
    "plant-care":{"Gießen":"Record watering"},
}
ANCHOR="ZXQLABEL"
BOTANICAL_ANCHOR="ZXQBOTANICAL"
FOLLOWUP_SENTENCES={
    "lent-items":{
        "Öffne den Eintrag unter Verleih-Zentrale & Historie.":("Verleih-Zentrale & Historie",'Open the lending entry in the "ZXQLABEL" section.'),
        "Öffne unter Verleih-Zentrale & Historie einen aktiven Eintrag mit Rückgabedatum.":("Verleih-Zentrale & Historie",'In the "ZXQLABEL" section, open an active lending entry that has a return date.'),
        "Sobald der Gegenstand wieder bei dir ist, wähle am Eintrag Zurückgegeben.":("Zurückgegeben",'Once you get your item back, select "ZXQLABEL" in the record.'),
        "Kommt der Akkuschrauber am 12. Mai zurück, öffnest du den Eintrag in der Verleih-Zentrale und wählst Zurückgegeben.":("Zurückgegeben",'When you get the cordless electric screwdriver back on 12 May, open the lending entry in the overview and select "ZXQLABEL".'),
    },
    "plant-care":{
        "Suche unter Pflanze anlegen nach einem Namen wie Monstera oder Orchidee.":("Pflanze anlegen",'In the "ZXQLABEL" section, search for a plant name such as Monstera or an orchid.'),
        "Wenn du die Pflanze gegossen hast, tippe auf Gießen.":("Gießen",'After watering the indoor plant, tap "ZXQLABEL".'),
    },
}
# Restore an immutable literal source name only for the exact observed
# corruption in this one authored instruction. This is not a target
# translation rule. Other changed/missing/duplicated names still fail.
BOTANICAL_SOURCE="Suche unter Pflanze anlegen nach einem Namen wie Monstera oder Orchidee."
BOTANICAL_PRIOR_PROMPT='In the "ZXQLABEL" section, search for a houseplant name such as Monstera or orchid.'
def restore_observed_botanical_name(source,prompt,output):
    if source!=BOTANICAL_SOURCE or prompt not in {BOTANICAL_PRIOR_PROMPT,FOLLOWUP_SENTENCES["plant-care"][BOTANICAL_SOURCE][1]}:
        return output,False
    if prompt.count("Monstera")!=1 or output.count(ANCHOR)!=1 or "Monstera" in output:
        return output,False
    pattern=r"(?<!\w)Monstrua(?!\w)"
    if output.count("Monstrua")!=1 or len(re.findall(pattern,output))!=1:
        return output,False
    return re.sub(pattern,"Monstera",output,count=1),True

def followup_semantic_guard(source,output):
    # Reject observed false friends; a pass is not semantic approval.
    if re.search(r"Pflanz|Gieß|Monstera|Jede behält",source,re.I) and re.search(r"\bménag(?:er|ers|ère|ères)\b",output,re.I):
        raise ValueError("Observed plant/housekeeping mistranslation")
    if source=="Wenn du am 9. Mai tatsächlich gießt und das einträgst, fällt der nächste Termin bei fünf Tagen Abstand auf den 14. Mai." and re.search(r"\bversez la plante\b|irrigation s.installe",output,re.I):
        raise ValueError("Observed watering/recording mistranslation")
    if source=="Die Karte zeigt den alten Termin weiter an." and re.search(r"\busines?\b",output,re.I):
        raise ValueError("Observed plant card/factory mistranslation")
    if re.search(r"Gieß|gieß",source,re.I) and re.search(r"\brebajas?\b",output,re.I):
        raise ValueError("Observed watering/discount mistranslation")
    return output

def repair_anchor_termination(source,prompt,output):
    # The observed French candidate puts the final period inside the quoted
    # opaque UI marker. Move only that punctuation, never add missing prose.
    if source!="Wenn du die Pflanze gegossen hast, tippe auf Gießen." or prompt not in {FR_PLANT_PROMPTS[source],'Nachdem du der Zimmerpflanze Wasser gegeben hast, tippe auf "ZXQLABEL".'}:
        return output,False
    suffix='"'+ANCHOR+'."'
    if output.count(ANCHOR)==1 and output.count(suffix)==1 and output.endswith(suffix):
        return output[:-len(suffix)]+'"'+ANCHOR+'".',True
    return output,False

def restore_label_anchor(source,prompt,output,label):
    # The opaque anchor is not markup. Restore only one exact occurrence,
    # never guess a lost position or a translated marker.
    candidate_valid(prompt,output)
    # A cultivar/name is never inferred from an ambiguous model token.
    if BOTANICAL_ANCHOR in prompt:
        if prompt.count(BOTANICAL_ANCHOR)!=1 or output.count(BOTANICAL_ANCHOR)!=1 or source.count("Monstera")!=1:
            raise ValueError("Missing or duplicated botanical anchor")
        if not re.search(r"(?<!\w)"+BOTANICAL_ANCHOR+r"(?!\w)",output):
            raise ValueError("Joined botanical anchor")
        output=output.replace(BOTANICAL_ANCHOR,"Monstera")
    if BOTANICAL_ANCHOR in output:raise ValueError("Leaked botanical anchor")
    if "Monstera" in source and (output.count("Monstera")!=source.count("Monstera") or not re.search(r"(?<!\w)Monstera(?!\w)",output)):
        raise ValueError("Original botanical name changed or joined")
    if prompt.count(ANCHOR)!=1 or output.count(ANCHOR)!=1 or not label or ANCHOR in label:
        raise ValueError("Missing or duplicated exact label anchor")
    if len(label)>80 or "\n" in label or "\r" in label or label.endswith((".", "!", "?")):
        raise ValueError("Invalid UI label")
    a=output.index(ANCHOR)
    if (a and output[a-1].isalnum()) or (a+len(ANCHOR)<len(output) and output[a+len(ANCHOR)].isalnum()):
        raise ValueError("Anchor is not a standalone token")
    plain=output[:a]+label+output[a+len(ANCHOR):]
    if ANCHOR in plain:raise ValueError("Leaked label anchor")
    sentence_valid(source,plain)
    return plain,[(a,a+len(label),1)]

def followup_scope(page,model_unique,rows):
    # Both sentence and slot scopes are restricted to the already filtered
    # guide. Never translate prose that was withheld by specialist policy.
    allowed=set(model_unique.values())
    for s in list(allowed):
        allowed.update(unit for unit,_,_ in sentence_units(normalize(s)))
    marked={}
    for _,_,_,prompt,tags in rows:
        for unit,_,ids in sentence_units(prompt):
            if len(ids)==1:marked[unit]=normalize(tags[ids[0]-1].get_text())
            elif not ids:allowed.add(unit)
    plain=FOLLOWUP_PLAIN.get(page,{})
    labels=FOLLOWUP_LABELS.get(page,{})
    sentences=FOLLOWUP_SENTENCES.get(page,{})
    if not set(plain).issubset(allowed) or not set(labels).issubset(allowed):
        raise ValueError("Follow-up source changed or was excluded")
    if any(marked.get(source)!=label for source,(label,_) in sentences.items()):
        raise ValueError("Follow-up inline scope changed or was excluded")
    if any(guide.SENSITIVE.search(source) for source in [*plain,*labels,*sentences]):
        raise ValueError("Sensitive follow-up source")
    return plain,labels,sentences

# Exact German-source alternatives for the observed French factory/plant
# confusion. Do not translate target strings ourselves. The additional route
# uses the pinned German OPUS model, rather than the English homonym "plant".
FR_PLANT_PROMPTS={
    "Wenn du am 8. Mai kontrollierst und entscheidest, noch nicht zu gießen, lass das Datum des letzten Gießens stehen.":"Wenn du am 8. Mai die Zimmerpflanze kontrollierst und ihr noch kein Wasser gibst, ändere das Datum der letzten Bewässerung nicht.",
    "Wenn du am 9. Mai tatsächlich gießt und das einträgst, fällt der nächste Termin bei fünf Tagen Abstand auf den 14. Mai.":"Wenn du der Zimmerpflanze am 9. Mai Wasser gibst und dies in der Anwendung dokumentierst, ist nach fünf Tagen am 14. Mai die nächste Kontrolle fällig.",
    "Die Karte zeigt den alten Termin weiter an.":"Auf der Karte der Zimmerpflanze steht weiterhin der bisherige Termin.",
    "Gießen":"Gießen als erledigt markieren",
    "Wenn du die Pflanze gegossen hast, tippe auf Gießen.":'Nachdem du der Zimmerpflanze Wasser gegeben hast, tippe auf die Schaltfläche ZXQLABEL.',
}
def followup_profile(page,lang,source,prompt,default_engine):
    if page=="plant-care" and lang=="fr" and source in FR_PLANT_PROMPTS:
        return FR_PLANT_PROMPTS[source],OPUS_MODELS["fr"],"context-followup-de-fr-v1","de"
    return prompt,default_engine,"context-followup-en-v1","en"

def get_followup(page,lang,model_unique,rows,routes,cached):
    plain,labels,sentences=followup_scope(page,model_unique,rows)
    if not plain and not labels and not sentences:return {},{},[]
    spec=importlib.util.spec_from_file_location("semantic_regressions",Path(__file__).with_name("semantic-regressions.py"))
    regression=importlib.util.module_from_spec(spec);spec.loader.exec_module(regression)
    model,revision,_=regression.profile_config("opus-en-active",lang)
    engine=(model,revision)
    prompts={**plain,**labels}
    all_prompts={**prompts,**{source:p for source,(_,p) in sentences.items()}}
    if page=="plant-care" and not set(FR_PLANT_PROMPTS)<=set(all_prompts):raise ValueError("French follow-up scope changed")
    choices={source:followup_profile(page,lang,source,prompt,engine) for source,prompt in all_prompts.items()}
    groups={}
    for source,(prompt,selected_engine,method,source_locale) in choices.items():
        groups.setdefault((selected_engine,method),[]).append(prompt)
    outputs={}
    for (selected_engine,method),inputs in groups.items():
        outputs[(selected_engine,method)]=cached(inputs,lang,method,alternate=selected_engine)
    def selected(source):
        prompt,selected_engine,method,source_locale=choices[source]
        return prompt,outputs[(selected_engine,method)][prompt],selected_engine,source_locale
    overrides={};anchored={};evidence=[]
    for source,prompt in prompts.items():
        prompt,output,selected_engine,source_locale=selected(source)
        item={"source":source,"prompt":prompt,"output":output,"model":selected_engine[0],"revision":selected_engine[1],"sourceLocale":source_locale,"needs_review":True}
        try:
            value=followup_semantic_guard(source,candidate_valid(source,output))
            if source==value or value==prompt:raise ValueError("Untranslated")
            if source in labels and (len(value)>80 or value.endswith((".", "!", "?"))):raise ValueError("Invalid UI label")
            # ES watering already had a reviewed short action. Keep it.
            if source=="Gießen" and lang=="es" and routes.get(source):
                item["selected"]="existing-reviewed";overrides[source]=routes[source]
            else:
                item["selected"]="new-review-candidate";overrides[source]=value
        except ValueError as exc:
            item["error"]=str(exc);item["selected"]="german-fallback";overrides[source]=None
        evidence.append(item)
    for source,(label,prompt) in sentences.items():
        prompt,output,selected_engine,source_locale=selected(source)
        item={"source":source,"label_source":label,"prompt":prompt,"output":output,"model":selected_engine[0],"revision":selected_engine[1],"sourceLocale":source_locale,"needs_review":True}
        try:
            value=overrides[label] if label in overrides else routes.get(label)
            candidate,repaired=restore_observed_botanical_name(source,prompt,output)
            if repaired:item["protected_name_restored"]=True
            candidate,punctuation_repaired=repair_anchor_termination(source,prompt,candidate)
            if punctuation_repaired:item["anchor_punctuation_restored"]=True
            try:
                plain,spans=restore_label_anchor(source,prompt,candidate,value)
                followup_semantic_guard(source,plain)
            except ValueError as first:
                if source!=BOTANICAL_SOURCE or lang!="es":raise
                # Reuse the earlier exact cached candidate only when the new
                # prompt fails. Keep both raw outputs visible in review evidence.
                prior=cached([BOTANICAL_PRIOR_PROMPT],lang,"context-followup-en-v1",alternate=engine)[BOTANICAL_PRIOR_PROMPT]
                item["alternative"]={"prompt":BOTANICAL_PRIOR_PROMPT,"output":prior,"first_error":str(first)}
                candidate,repaired=restore_observed_botanical_name(source,BOTANICAL_PRIOR_PROMPT,prior)
                if not repaired:raise ValueError("No exact observed name repair")
                plain,spans=restore_label_anchor(source,BOTANICAL_PRIOR_PROMPT,candidate,value)
                followup_semantic_guard(source,plain)
                item["protected_name_restored"]=True
            anchored[source]=(plain,spans)
            item.update(selected="anchored-review-candidate",candidate=plain,label=value)
        except ValueError as exc:item.update(selected="german-fallback",error=str(exc));anchored[source]=None
        evidence.append(item)
    return overrides,anchored,evidence

def run(profile="m2m100",page="moving-boxes"):
    import gc
    guide.configure_page(page)
    dest=OUT if profile=="m2m100" else ROOT/"test-results/context-guide-opus"
    if page!="moving-boxes":dest=ROOT/"test-results/context-guide-series"/page
    raw=guide.SOURCE.read_text(encoding="utf-8");original=guide.prepare(raw);rows=list(blocks(original))
    if not rows or len(rows)>40:raise ValueError("Mixed block count outside bound")
    base_unique={digest(s):s for s,*_ in guide.slots(original)}
    template_rows={index for index,node,source,prompt,tags in rows if source==TEMPLATE_SOURCE}
    if page=="lent-items" and (len(template_rows)!=1 or digest(TEMPLATE_BODY) not in base_unique):raise ValueError("Authored template changed; review its fields")
    model_unique={i:s for i,s in base_unique.items() if s!=TEMPLATE_BODY}
    if not base_unique or len(base_unique)>180:raise ValueError("Baseline slot bound")
    old=Memory(ROOT/"test-results/full-guide-cache/memory.json")
    cache_folder="context-guide-cache" if profile=="m2m100" else "context-guide-opus-cache"
    memory=Memory(ROOT/"test-results"/cache_folder/"memory.json")
    engine=None;engine_id=None;loads=0
    def infer(inputs,lang,alternate=None):
        nonlocal engine,engine_id,loads
        model,revision=alternate or model_config(profile,lang)
        is_opus=profile=="opus" or alternate is not None
        if engine is None or engine_id!=(model,revision):
            engine=None;gc.collect()
            import torch
            torch.set_num_threads(4)
            if is_opus:
                from transformers import MarianTokenizer,MarianMTModel
                tok=MarianTokenizer.from_pretrained(model,revision=revision,trust_remote_code=False)
                mod=MarianMTModel.from_pretrained(model,revision=revision,trust_remote_code=False,weights_only=True).eval()
            else:
                from transformers import M2M100Tokenizer,M2M100ForConditionalGeneration
                tok=M2M100Tokenizer.from_pretrained(model,revision=revision,src_lang="de",trust_remote_code=False)
                mod=M2M100ForConditionalGeneration.from_pretrained(model,revision=revision,trust_remote_code=False,weights_only=True).eval()
            engine=(torch,tok,mod);engine_id=(model,revision);loads+=1
        torch,tok,mod=engine
        batch=tok(inputs,return_tensors="pt",padding=True,truncation=False)
        if batch.input_ids.shape[1]>384:raise ValueError("Context token limit")
        options={"num_beams":4 if is_opus else 3,"max_new_tokens":384}
        if not is_opus:options["forced_bos_token_id"]=tok.get_lang_id(lang)
        with torch.inference_mode():
            output=mod.generate(**batch,**options)
        return tok.batch_decode(output,skip_special_tokens=True)
    dest.mkdir(parents=True,exist_ok=True)
    report={"page":page,"image_count":len(original.select("img[src]")),"review_only":guide.review_evidence(original),"profile":profile,"model":MODEL if profile=="m2m100" else "OPUS-MT","revision":REVISION if profile=="m2m100" else None,"source_sha256":digest(raw),"mixed_blocks":len(rows),"release_approved":False,"languages":{}}
    def cached(inputs,lang,method,alternate=None):
        results={};pending=[]
        for s in dict.fromkeys(inputs):
            k=key((alternate or model_config(profile,lang))[1],s,lang,method)
            if k in memory.data:results[s]=memory.data[k];memory.hits+=1
            else:pending.append((s,k))
        for n in range(0,len(pending),4):
            chunk=pending[n:n+4]
            for (s,k),out in zip(chunk,infer([s for s,k in chunk],lang,alternate),strict=True):
                if not isinstance(out,str) or not out.strip() or len(out)>5000:raise ValueError("Invalid raw model output")
                memory.data[k]=out;results[s]=out;memory.misses+=1
            memory.save()
        return results
    for lang in ("fr","es"):
        start=time.monotonic();base={}
        routes,route_evidence=reviewed_routes(page,raw,lang) if page in {"plant-care","lent-items"} and profile=="m2m100" else ({},[])
        if profile=="opus":
            prompts={i:CLARIFY.get(s,s) for i,s in model_unique.items()}
            generated=cached(list(prompts.values()),lang,"opus-baseline-v1")
            for i,s in model_unique.items():
                try:base[i]=candidate_valid(s,generated[prompts[i]])
                except ValueError:pass
        else:
            for i,s in model_unique.items():
                k=key(REVISION,s,lang,"full-guide-v1:"+digest(CLARIFY.get(s,s)))
                if k in old.data:
                    try:base[i]=candidate_valid(s,old.data[k])
                    except ValueError:pass
        # New pages do not require a separate baseline model workflow. Generate
        # only missing exact allowed slots; reuse the versioned context cache.
        if page!="moving-boxes" and profile=="m2m100":
            prompts={i:CLARIFY.get(s,s) for i,s in model_unique.items() if i not in base}
            generated=cached(list(prompts.values()),lang,"context-series-baseline-v1")
            for i,prompt in prompts.items():
                source=base_unique[i]
                try:
                    value=candidate_valid(source,generated[prompt])
                    if value==source and source not in {"Google","ICS"}:raise ValueError("Untranslated baseline")
                    base[i]=value
                except ValueError:pass
        # Re-evaluate known bad baseline labels, leaving the previous candidate
        # visible in the report. Never replace the cache for the original prompt.
        baseline_comparisons=[]
        active={i:BASE_CLARIFY[source] for i,source in base_unique.items() if source in BASE_CLARIFY}
        alternatives=cached(list(active.values()),lang,"context-plain-v1")
        for i,prompt in active.items():
            source=base_unique[i];candidate=alternatives[prompt]
            item={"source":source,"previous":base.get(i),"prompt":prompt,"candidate":candidate,"needs_review":True}
            try:
                base[i]=candidate_valid(source,candidate)
                item["selected"]="clarified"
            except ValueError as exc:item["selected"]="previous";item["error"]=str(exc)
            baseline_comparisons.append(item)
        followup,anchored,followup_evidence=get_followup(page,lang,model_unique,rows,routes,cached) if page!="moving-boxes" and profile=="m2m100" else ({},{},[])
        routes={**routes,**followup}
        # Route only complete exact slots. Split affected plain prose into
        # complete sentences so the one-time calendar import cannot disappear.
        plain_plans={}
        for i,source in model_unique.items():
            if source in routes:
                if routes[source] is None:base.pop(i,None)
                else:base[i]=candidate_valid(source,routes[source])
            elif routes:
                units=sentence_units(normalize(source))
                if any(s in routes for s,_,_ in units):
                    plain_plans[i]=units
        other_sentences=[s for units in plain_plans.values() for s,_,_ in units if s not in routes]
        other_prompts={s:SENTENCE_CLARIFY.get(s,CLARIFY.get(s,s)) for s in other_sentences}
        other_outputs=cached(list(other_prompts.values()),lang,"context-plain-v1")
        for i,units in plain_plans.items():
            try:base[i]=exact_plain_override(model_unique[i],routes,{s:other_outputs[p] for s,p in other_prompts.items()})
            except ValueError:base.pop(i,None)
        template_evidence=None
        if template_rows:
            fields=cached(TEMPLATE_PROMPTS,lang,"context-template-fields-v1")
            selected=[routes[s] if s in routes else fields[p] for s,p in zip(TEMPLATE_FIELDS,TEMPLATE_PROMPTS,strict=True)]
            template_evidence={"source":TEMPLATE_BODY,"fields":[{"source":s,"prompt":p,"candidate":value,"regression_route":s in routes} for s,p,value in zip(TEMPLATE_FIELDS,TEMPLATE_PROMPTS,selected,strict=True)],"needs_review":True}
            try:
                if any(v is None for v in selected):raise ValueError("Withheld template field")
                base[digest(TEMPLATE_BODY)]=join_template(selected)
                template_evidence["candidate"]=base[digest(TEMPLATE_BODY)]
            except ValueError as exc:template_evidence["error"]=str(exc)
        # A cache miss is explicitly a missing baseline, not a fabricated complete page.
        baseline,count,missing=guide.render(raw,lang,base)
        soup=BeautifulSoup(baseline,"html.parser")
        target_nodes=soup.select(SELECTOR)
        if len(target_nodes)!=len(original.select(SELECTOR)):raise ValueError("Block structure changed")
        # Translate complete sentence units, not whole paragraphs: the model
        # previously omitted entire instructions even with valid inline markers.
        plans={index:sentence_units(prompt) for index,node,source,prompt,tags in rows if index not in template_rows}
        units=[u for plan in plans.values() for u in plan]
        if len(units)>100:raise ValueError("Sentence count outside bound")
        inputs=[SENTENCE_CLARIFY.get(source,CLARIFY.get(source,source)) for source,_,_ in units]
        direct=cached(inputs,lang,"context-plain-v1")
        marked=cached([prompt for _,prompt,ids in units if ids],lang,"context-marked-v1")
        # Title punctuation and brand are deterministic, not model input.
        source_title=original.title.get_text()
        title_base,separator,brand=source_title.rpartition(" | ")
        title_alternatives=[]
        if separator and brand=="Toolya" and not guide.review_only(original.title):
            title_prompt="Organisiere Kartons für den Wohnungsumzug und versehe sie mit Etiketten." if title_base.replace(" & "," und ")=="Umzugskisten organisieren und beschriften" else BASE_CLARIFY.get(title_base.replace(" & "," und "),CLARIFY.get(title_base.replace(" & "," und "),title_base.replace(" & "," und ")))
            title_options=[title_prompt,*TITLE_PROMPTS] if title_base.replace(" & "," und ")=="Umzugskisten organisieren und beschriften" else [title_prompt]
            if profile=="opus":title_options.append(title_base.replace(" & "," und "))
            title_outputs=cached(title_options,lang,"context-plain-v1")
            title_alternatives=[{"prompt":p,"candidate":title_outputs[p],"needs_review":True} for p in title_options]
            # Deterministic preferred source phrasing, not a claim of correctness.
            title_candidate=routes.get(title_base.replace(" & "," und "),title_outputs[title_options[-1]])
            try:
                translated_title=validate(title_base,title_candidate)
                soup.title.string=translated_title+separator+brand
                soup.title["lang"]=lang
                # The guide heading and social title refer to the same exact source.
                if original.select_one("main h1") and not guide.review_only(original.select_one("main h1")) and original.select_one("main h1").get_text(strip=True)==title_base.replace(" & "," und "):
                    soup.select_one("main h1").string=translated_title
                    soup.select_one("main h1")["lang"]=lang
                if original.select_one("meta[property='og:title']") and not guide.review_only(original.select_one("meta[property='og:title']")) and original.select_one("meta[property='og:title']").get("content")==title_base.replace(" & "," und "):
                    soup.select_one("meta[property='og:title']")["content"]=translated_title
            except ValueError:
                soup.title.string=source_title
        samples=[];accepted=0;sentence_count=0;sentence_failures=0;title_evidence={"source":source_title,"candidate":soup.title.get_text()};method_counts={}
        for index,node,source,prompt,tags in rows:
            target=target_nodes[index];item={"index":index,"source":source,"sentences":[],"needs_review":True}
            if index in template_rows:
                label=base.get(digest(TEMPLATE_LABEL))
                body=base.get(digest(TEMPLATE_BODY))
                try:
                    if len(tags)!=1 or tags[0].name!="strong" or normalize(tags[0].get_text())!=TEMPLATE_LABEL or not label or not body:
                        raise ValueError("Incomplete authored template")
                    plain=candidate_valid(source,label+" "+body)
                    restore(soup,target,tags,plain,[(0,len(label),1)],lang)
                    item.update(selected="deterministic-template",restored=plain);accepted+=1
                except ValueError as exc:
                    fallback=copy.copy(node);fallback["lang"]="de";target.replace_with(fallback)
                    item.update(selected="german-fallback",error=str(exc))
                samples.append(item)
                continue
            # Do not let a marker fallback reintroduce a known incorrect or
            # inconsistent UI label. Exact reviewed labels must align.
            routed_tags={n+1:routes[normalize(t.get_text())] for n,t in enumerate(tags) if normalize(t.get_text()) in routes}
            results=[];failed=False
            for sentence,local_prompt,ids in plans[index]:
                sentence_count+=1
                direct_prompt=SENTENCE_CLARIFY.get(sentence,CLARIFY.get(sentence,sentence))
                output=routes.get(sentence,direct[direct_prompt])
                record={"source":sentence,"direct":output,"tag_ids":ids}
                if sentence in anchored:
                    candidate=anchored[sentence]
                    if candidate is None or len(ids)!=1:
                        failed=True;sentence_failures+=1;record.update(selected="german-fallback",reason="Unrestorable label anchor")
                    else:
                        plain,spans=candidate;results.append((plain,spans,ids));record.update(selected="anchored-review-candidate",restored=plain)
                        method_counts["anchored-review-candidate"]=method_counts.get("anchored-review-candidate",0)+1
                    item["sentences"].append(record);continue
                if any(n in routed_tags and routed_tags[n] is None for n in ids) or output is None:
                    failed=True;sentence_failures+=1;record["selected"]="german-fallback";record["reason"]="Withheld regression candidate";item["sentences"].append(record);continue
                try:
                    sentence_valid(sentence,output)
                    if ids:
                        phrases=[]
                        for n in ids:
                            phrase=normalize(tags[n-1].get_text())
                            phrases.append(phrase if phrase in {"Toolya","Amazon"} or phrase.isdecimal() else base.get(digest(phrase)))
                        plain,spans=aligned_spans(sentence,output,phrases)
                        record["selected"]="sentence-aligned"
                    else:
                        plain,spans=output,[];record["selected"]="sentence-plain"
                except ValueError as exc:
                    record["direct_error"]=str(exc)
                    try:
                        if not ids:raise ValueError("No inline marker candidate")
                        record["marked"]=marked[local_prompt]
                        plain,spans,repaired=recover_marker_spans(sentence,record["marked"],len(ids))
                        sentence_valid(sentence,plain)
                        record["selected"]="sentence-marker-repaired" if repaired else "sentence-marked"
                    except ValueError as err:
                        record["marker_error"]=str(err);record["selected"]="german-fallback"
                        # Try a clarified marked sentence only for a diagnosed source.
                        revised=MARKED_CLARIFY.get(sentence)
                        if revised and ids:
                            record["clarified_prompt"]=revised
                            candidate=cached([revised],lang,"context-marked-v1")[revised]
                            record["clarified_marked"]=candidate
                            try:
                                plain,spans,repaired=recover_marker_spans(sentence,candidate,len(ids))
                                sentence_valid(sentence,plain)
                                record["selected"]="sentence-clarified-marked"
                            except ValueError as revised_error:record["clarified_error"]=str(revised_error)
                        alternative=quote_prompt(revised or local_prompt) if ids and record["selected"]=="german-fallback" else None
                        if alternative:
                            candidate=cached([alternative],lang,"context-quoted-v1")[alternative]
                            record["quoted"]=candidate
                            try:
                                plain,spans=quoted_span(sentence,candidate)
                                record["selected"]="sentence-quoted"
                            except ValueError as quote_error:record["quote_error"]=str(quote_error)
                        if record["selected"]=="german-fallback":
                            failed=True;sentence_failures+=1
                if record["selected"]!="german-fallback":
                    if any(n in routed_tags and plain[a:b]!=routed_tags[n] for a,b,n_local in spans for n in [ids[n_local-1]]):
                        failed=True;sentence_failures+=1;record["selected"]="german-fallback";record["reason"]="Reviewed UI label mismatch"
                    else:
                        record["restored"]=plain;results.append((plain,spans,ids))
                method_counts[record["selected"]]=method_counts.get(record["selected"],0)+1
                item["sentences"].append(record)
            if not failed:
                try:
                    plain,spans=join_sentences(results)
                    candidate_valid(source,plain)
                    if sorted(n for _,_,n in spans)!=list(range(1,len(tags)+1)):raise ValueError("Incomplete inline coverage")
                except ValueError as exc:
                    failed=True;item["join_error"]=str(exc)
            if failed:
                item["selected"]="german-fallback"
                fallback=copy.copy(node);fallback["lang"]="de";target.replace_with(fallback)
            else:
                restore(soup,target,tags,plain,spans,lang);item["selected"]="sentence-context";item["restored"]=plain;accepted+=1
            samples.append(item)
        (dest/f"{lang}.html").write_text(str(soup),encoding="utf-8")
        report["languages"][lang]={"model":model_config(profile,lang)[0],"revision":model_config(profile,lang)[1],"seconds":round(time.monotonic()-start,3),"baseline_slots":count,"baseline_missing":len(missing),"restored_blocks":accepted,"fallback_blocks":len(rows)-accepted,"sentence_count":sentence_count,"sentence_failures":sentence_failures,"methods":method_counts,"title":title_evidence,"title_alternatives":title_alternatives,"baseline_comparisons":baseline_comparisons,"regression_routes":route_evidence,"followup_candidates":followup_evidence,"template":template_evidence,"baseline_candidates":[{"source":source,"output":base.get(i)} for i,source in base_unique.items()],"samples":samples}
    original_html,_,_=guide.render(raw,"de",base_unique);(dest/"de.html").write_text(original_html,encoding="utf-8")
    report.update({"segmentation":"sentence-v5-clarified","model_loads":loads,"cache":{"hits":memory.hits,"misses":memory.misses}})
    (dest/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps({**report,"languages":{k:{a:b for a,b in v.items() if a!="samples"} for k,v in report["languages"].items()}},ensure_ascii=False,indent=2))
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--self-test",action="store_true");p.add_argument("--engine",choices=("m2m100","opus"),default="m2m100");p.add_argument("--page",choices=guide.PROFILES,default="moving-boxes");a=p.parse_args()
    self_test() if a.self_test else run(a.engine,a.page)
