"""Bounded semantic regression comparison of exact public-copy cases.
No user data, target-language dictionaries, selection, publishing or approval.
Compare active-voice source prompts and existing English reference excerpts
across the pinned M2M100 and independent OPUS language-pair models.
"""
import argparse,gc,importlib.util,json,re,time
from pathlib import Path
from bs4 import BeautifulSoup
from inventory import ROOT,REGISTRY,digest,blocked
from quality import Memory,key
from compare_large import MODEL,REVISION

spec=importlib.util.spec_from_file_location("context_guide",Path(__file__).with_name("context-guide.py"))
context=importlib.util.module_from_spec(spec);spec.loader.exec_module(context)
guide=context.guide
OUT=ROOT/"test-results/semantic-regressions"
EN_OPUS={
    "fr":("Helsinki-NLP/opus-mt-en-fr","3b91f0dc557f41326e3c608efe860ca8893ac844"),
    "es":("Helsinki-NLP/opus-mt-en-es","f10bb6c27d33d69a18eddb2371b9a4cc0963b6c0"),
}
# Source-language disambiguations only, not maintained target text.
# Each production-copy case must occur in the filtered checked-in German
# guide or be an exact field of its verified copyable template.
CASES=(
    ("lent-items","lending-title","Verliehene Gegenstände verwalten und Rückgaben verfolgen",
     "Verwalte Gegenstände, die du jemandem vorübergehend gibst und später von dieser Person zurückbekommst.",
     "Track the items you lend to others and their returns.",
     "Track lent items and their return dates"),
    ("lent-items","lending-cta","Verliehene Dinge öffnen",
     "Öffne die Liste der Gegenstände, die du vorübergehend anderen Personen gibst.",
     "Open the list of items you have lent to other people.",
     "Open the lent-item tracker"),
    ("lent-items","recipient","Verliehen an",
     "Name der Person, die deinen Gegenstand vorübergehend erhält.",
     "Name of the person receiving your item on loan.",None),
    ("lent-items","handover-date","Ausgeliehen am",
     "Datum, an dem du deinen Gegenstand der anderen Person vorübergehend übergibst.",
     "Date you lent your item to the other person.",None),
    ("lent-items","returned","Zurückgegeben",
     "Der Gegenstand ist wieder bei seinem Eigentümer.",
     "The item has been returned to its owner.",None),
    ("lent-items","calendar-once","Die Kalenderdatei überträgt den Termin einmalig.",
     "Die Kalenderdatei kopiert den Termin genau einmal in den Kalender.",
     "The calendar file copies the event into the calendar only once.",
     "The import copies the event once."),
    ("lent-items","duration","Was bedeutet die Anzeige „Über 30 Tage verliehen“?",
     "Was bedeutet es, dass eine andere Person deinen Gegenstand seit mehr als 30 Tagen vorübergehend hat?",
     "What does it mean when another person has had your item on loan for more than 30 days?",None),
    ("plant-care","add-plant","Pflanze anlegen",
     "Eine Pflanze zur Liste hinzufügen",
     "Add a plant",
     "Add a plant"),
    ("plant-care","water-action","Gießen",
     "Die Pflanze mit Wasser gießen",
     "Water the plant",None),
    ("plant-care","water-interval","Toolya addiert deinen Gießrhythmus in Tagen zum Datum des letzten Gießens.",
     "Toolya addiert den Abstand zwischen zwei Bewässerungen in Tagen zum Datum, an dem du die Pflanze zuletzt bewässert hast.",
     "Toolya adds your watering interval in days to the last date you watered the plant.",None),
    ("plant-care","water-schedule","Gießplan erstellen",
     "Einen Zeitplan für das Bewässern der Pflanzen erstellen",
     "Create a schedule for watering plants",None),
)
# Explicitly synthetic role-contrast and noun probes; no names/accounts or
# production values. A difference is necessary but not sufficient evidence.
PROBES=(
    ("role-out","Ich gebe einer anderen Person meinen Gegenstand vorübergehend und bekomme ihn später zurück.",
     "I lend my item to another person and get it back later."),
    ("role-in","Eine andere Person gibt mir ihren Gegenstand vorübergehend und ich gebe ihn später zurück.",
     "I borrow another person's item and return it later."),
    ("tool-noun","Ein kabelloser elektrischer Schraubendreher mit Akku.",
     "A cordless electric screwdriver with a rechargeable battery."),
)
PROFILES=("m2m-de-raw","m2m-de-active","opus-de-active","m2m-en-active","opus-en-active","opus-en-reference")
def normalized(s):return " ".join(s.split())
def public_reference(page,excerpt):
    reg=json.loads(REGISTRY.read_text(encoding="utf-8"))
    rows=[r for r in reg["marketingPages"] if r["key"]==page]
    if len(rows)!=1:raise ValueError("Missing public registry entry")
    relative=rows[0]["en"]
    if relative not in {"en/lent-items/index.html","en/plant-care/index.html"}:raise ValueError("Unexpected reference path")
    path=(ROOT/relative).resolve()
    if not path.is_relative_to(ROOT):raise ValueError("Unsafe reference path")
    raw=path.read_text(encoding="utf-8")
    soup=BeautifulSoup(raw,"html.parser")
    matches=[]
    for node in soup.select("main h1,main h2,main h3,main p,main a,main li"):
        if any(blocked(n) for n in [node,*node.parents] if getattr(n,"attrs",None) is not None):continue
        if any(blocked(n) for n in node.find_all(True)):continue
        if excerpt in normalized(node.get_text(" ",strip=True)):matches.append(node)
    if not matches:raise ValueError("Reference excerpt no longer exists: "+excerpt)
    return digest(raw)
def load_cases():
    allowed={};hashes={}
    for page in ("lent-items","plant-care"):
        guide.configure_page(page)
        raw=guide.SOURCE.read_text(encoding="utf-8")
        hashes[page]=digest(raw)
        soup=guide.prepare(raw)
        slots={s for s,*_ in guide.slots(soup)}
        for s in list(slots):
            for unit,_,_ in context.sentence_units(normalized(s)):
                slots.add(unit)
        for _,_,_,marked,_ in context.blocks(soup):
            for unit,_,_ in context.sentence_units(marked):slots.add(unit)
        if page=="lent-items":
            if context.TEMPLATE_BODY not in slots:raise ValueError("Template no longer authorized")
            slots.update(context.TEMPLATE_FIELDS)
        allowed[page]=slots
    rows=[]
    for page,id_,source,de,en,ref in CASES:
        if source not in allowed[page]:raise ValueError("Missing or excluded exact source: "+source)
        if any(guide.SENSITIVE.search(v) for v in (source,de)):raise ValueError("Sensitive regression source")
        reference_hash=public_reference(page,ref) if ref else None
        rows.append({"id":id_,"page":page,"source":source,"sourceSha256":hashes[page],"deActive":de,"enActive":en,"referenceEn":ref,"referenceSha256":reference_hash,"synthetic":False})
    for id_,de,en in PROBES:
        rows.append({"id":id_,"page":None,"source":de,"sourceSha256":digest(de),"deActive":de,"enActive":en,"referenceEn":None,"referenceSha256":None,"synthetic":True})
    if len(rows)>20 or len({r["id"] for r in rows})!=len(rows):raise ValueError("Unexpected case inventory")
    return rows
def profile_config(profile,lang):
    if profile=="opus-en-active" or profile=="opus-en-reference":return (*EN_OPUS[lang],"en")
    if profile=="opus-de-active":return (*context.OPUS_MODELS[lang],"de")
    if profile in ("m2m-de-raw","m2m-de-active","m2m-en-active"):return MODEL,REVISION,"en" if profile=="m2m-en-active" else "de"
    raise ValueError("Unknown profile")
def prompt_for(row,profile):
    return row[{"m2m-de-raw":"source","m2m-de-active":"deActive","opus-de-active":"deActive","m2m-en-active":"enActive","opus-en-active":"enActive","opus-en-reference":"referenceEn"}[profile]]
def checked(row,value,prompt):
    value=context.candidate_valid(row["source"],value)
    # The source contains original protected numbers/brands; alternate
    # source prompts must preserve them too. Reference is comparison-only.
    context.candidate_valid(prompt,value)
    if value==row["source"] or value==prompt:raise ValueError("Untranslated")
    if "\n" in value or "\r" in value:raise ValueError("Multiline output")
    return value
def cache_key(row,profile,lang,revision,prompt):
    return key(revision,row["source"],lang,"semantic-regression-v1:"+profile+":"+digest(prompt))
def run():
    import torch
    from transformers import MarianTokenizer,MarianMTModel,M2M100Tokenizer,M2M100ForConditionalGeneration
    torch.set_num_threads(4)
    rows=load_cases();memory=Memory(ROOT/"test-results/semantic-regression-cache/memory.json")
    OUT.mkdir(parents=True,exist_ok=True)
    report={"schema":1,"releaseApproved":False,"semanticReview":False,"selection":None,"cases":rows,"languages":{}}
    # Keep one engine in memory at a time; the pinned M2M model serves both
    # source languages and both targets before loading pair-specific engines.
    tasks=[]
    for lang in ("fr","es"):
        report["languages"][lang]={}
        for profile in PROFILES:
            model,revision,source_locale=profile_config(profile,lang)
            items=[]
            report["languages"][lang][profile]={"model":model,"revision":revision,"sourceLocale":source_locale,"candidates":items}
            for row in rows:
                prompt=prompt_for(row,profile)
                if prompt is None:continue
                k=cache_key(row,profile,lang,revision,prompt)
                item={"id":row["id"],"prompt":prompt,"source":row["source"],"output":None,"structuralValid":False,"needsSemanticReview":True}
                items.append(item)
                tasks.append((model,revision,source_locale,lang,profile,row,prompt,k,item))
    # Group by exact model revision. No automatic candidate selection.
    for model,revision in dict.fromkeys((t[0],t[1]) for t in tasks):
        group=[t for t in tasks if t[:2]==(model,revision)]
        pending=[]
        def record(task,value):
            *_,row,prompt,k,item=task
            item["output"]=value
            try:item["output"]=checked(row,value,prompt);item["structuralValid"]=True
            except ValueError as exc:item["error"]=str(exc)
        for task in group:
            k=task[-2]
            if k in memory.data:
                record(task,memory.data[k]);memory.hits+=1
            else:pending.append(task)
        if not pending:continue
        print("Loading",model,revision,flush=True)
        if model==MODEL:
            tok=M2M100Tokenizer.from_pretrained(model,revision=revision,src_lang="de",trust_remote_code=False)
            mod=M2M100ForConditionalGeneration.from_pretrained(model,revision=revision,trust_remote_code=False,weights_only=True).eval()
        else:
            tok=MarianTokenizer.from_pretrained(model,revision=revision,trust_remote_code=False)
            mod=MarianMTModel.from_pretrained(model,revision=revision,trust_remote_code=False,weights_only=True).eval()
        for source_locale,lang in dict.fromkeys((t[2],t[3]) for t in pending):
            subset=[t for t in pending if t[2:4]==(source_locale,lang)]
            if model==MODEL:tok.src_lang=source_locale
            for n in range(0,len(subset),4):
                chunk=subset[n:n+4]
                batch=tok([t[-3] for t in chunk],return_tensors="pt",padding=True,truncation=False)
                if batch.input_ids.shape[1]>256:raise ValueError("Input token bound")
                options={"num_beams":4 if model!=MODEL else 3,"max_new_tokens":192}
                if model==MODEL:options["forced_bos_token_id"]=tok.get_lang_id(lang)
                with torch.inference_mode():output=mod.generate(**batch,**options)
                for task,value in zip(chunk,tok.batch_decode(output,skip_special_tokens=True),strict=True):
                    if not isinstance(value,str) or not value.strip() or len(value)>3000:raise ValueError("Raw candidate bound")
                    memory.data[task[-2]]=value;memory.misses+=1
                    record(task,value)
                memory.save()
        del tok,mod;gc.collect()
    for lang,profiles in report["languages"].items():
        for profile,result in profiles.items():
            items=result["candidates"]
            result["structuralValid"]=sum(i["structuralValid"] for i in items)
            roles={i["id"]:i for i in items if i["id"] in {"role-out","role-in"}}
            result["roleContrastDistinct"]=None if len(roles)!=2 else all(i["structuralValid"] for i in roles.values()) and normalized(roles["role-out"]["output"]).casefold()!=normalized(roles["role-in"]["output"]).casefold()
    report["cache"]={"hits":memory.hits,"misses":memory.misses}
    report["candidateCount"]=len(tasks)
    (OUT/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps(report,ensure_ascii=False,indent=2))
def self_test():
    rows=load_cases()
    assert len(rows)==14 and sum(r["synthetic"] for r in rows)==3
    assert sum(r["referenceEn"] is not None for r in rows)==4
    assert all(not r["page"] or r["sourceSha256"] for r in rows)
    assert profile_config("opus-en-active","fr")[2]=="en"
    assert profile_config("m2m-de-active","fr")[1]==REVISION
    row=next(r for r in rows if r["id"]=="duration")
    try:checked(row,"Example without the number",row["deActive"])
    except ValueError:pass
    else:raise AssertionError("Missing source number accepted")
    assert cache_key(row,"m2m-de-active","fr",REVISION,"A")!=cache_key(row,"m2m-de-active","fr",REVISION,"B")
    assert cache_key(row,"m2m-de-active","fr",REVISION,"A")!=cache_key(row,"m2m-en-active","fr",REVISION,"A")
    print("PASS exact public scope, reference excerpts, protected numbers, distinct source/profile cache keys")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--self-test",action="store_true");a=p.parse_args()
    self_test() if a.self_test else run()
