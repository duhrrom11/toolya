"""Generate bounded review-only app resource candidates from the existing static contract.
No user data, live DOM, production catalogue edits or automatic approvals.
"""
import argparse,gc,importlib.util,json,os,re,time
from pathlib import Path
from inventory import ROOT,digest
from pilot import validate
from quality import Memory,key
from compare_large import MODEL,REVISION
spec=importlib.util.spec_from_file_location("opus",Path(__file__).with_name("compare-opus.py"))
opus=importlib.util.module_from_spec(spec);spec.loader.exec_module(opus)
SRC=ROOT/"test-results/generated-app-inventory/sources.json"
OUT=ROOT/"test-results/generated-app-candidates"
# German application context only. No target-language dictionaries.
PROMPTS={
    "Einstellungen":"Konfiguration der Anwendung",
    "Parkplatz-Merker":"Werkzeug zum Speichern des Standorts eines geparkten Autos",
    "Verliehene Dinge":"Meine Gegenstände, die ich an andere Personen verleihe",
    "Gießen und Pflanzenpflege im Blick behalten":"Das Bewässern und Pflegen der Zimmerpflanzen überwachen",
    "Verliehene Dinge und Rückgabetermine verwalten":"Gegenstände verwalten, die ich anderen Personen geliehen habe, und ihre Rückgabetermine verfolgen",
    "+ Termin hinzufügen":"+ Einen neuen Kalendereintrag hinzufügen",
    "Tag":"Ein Tag im Kalender",
    "Eigenen Termin hinzufügen":"Einen eigenen Kalendereintrag hinzufügen",
    "Undatierte Einträge":"Einträge ohne Datum",
    "Gespeicherte Termine":"Gespeicherte Kalendereinträge",
    "🧮 Backform-Rechner":"🧮 Rechner zum Umrechnen von Backformen für Kuchen",
    "⚙ Weitere Einstellungen":"⚙ Weitere Optionen zur Konfiguration der Anwendung",
    "Meine Vertrauenspersonen":"Personen, denen ich vertraue",
    "Buchungen nach Typ filtern":"Finanzielle Transaktionen nach ihrem Typ filtern",
    "Über 30 Tage verliehen":"Meine Gegenstände, die ich seit mehr als 30 Tagen an andere Personen verleihe",
    "Erfasste Ablesungen":"Erfasste Messwerte der Verbrauchszähler",
    "Erfasste Kisten":"In der Inventarliste eingetragene Umzugskartons",
    "Pflanze anlegen":"Eine Zimmerpflanze in der Pflanzenliste hinzufügen",
    "Noch keine Fahrzeuge erfasst.":"In der Fahrzeugliste ist noch kein Fahrzeug eingetragen.",
    "Noch keine Haustiere erfasst.":"In der Haustierliste ist noch kein Haustier eingetragen.",
    "Pflanzenpflege-App mit Gießplan":"Anwendung zur Pflege von Pflanzen mit Bewässerungsplan",
    "Tagebuchnotiz":"Notiz im persönlichen Pflanzentagebuch",
}
def prompt_for(source):return PROMPTS.get(source,source)
# Existing checked-in English references provide a second source-language path.
# Only an exact, shared leading step/icon is detached; never infer or invent one.
PREFIX=re.compile(r'^(?:[0-9]+\.|[+🧮📚⚙✏📦]\ufe0f?) ')
def split_prefix(value):
    m=PREFIX.match(value)
    return (m.group(),value[m.end():]) if m else ('',value)
# Exact EN source clarifications for observed ambiguity in the existing
# reference labels; the original reference remains in source evidence.
REFERENCE_CLARIFY={
    ("Verliehene Dinge","Lent items"):"Items I lend to other people",
    ("Parkplatz-Merker","Parking spot saver"):"Tool to remember where a car is parked",
    ("Tagebuchnotiz","Journal note"):"Note in the plant diary",
    ("Über 30 Tage verliehen","On loan for over 30 days"):"My items lent to other people for over 30 days",
}
def reference_prompt(row):
    prefix,_=split_prefix(row['source'])
    ref_prefix,body=split_prefix(row['referenceEn'])
    body=REFERENCE_CLARIFY.get((row['source'],row['referenceEn']),body)
    if prefix!=ref_prefix or not body.strip():raise ValueError('Reference prefix mismatch')
    return prefix,body
def restore_reference(prefix,value):
    if split_prefix(value.strip())[0]:raise ValueError('Unexpected generated step or icon')
    return prefix+value.strip()
def checked_profile(source,output,profile):
    result=checked(source,output)
    if profile=='m2m-en' and split_prefix(source)[0]!=split_prefix(result)[0]:raise ValueError('Reference prefix changed')
    return result
def load():
    data=json.loads(SRC.read_text(encoding="utf-8"))
    rows=data["entries"]
    if data["schema"]!=1 or data["releaseApproved"] is not False or not 1<=len(rows)<=300:raise ValueError("Invalid source inventory")
    canonical=[{k:r[k] for k in ("namespace","key","source","referenceEn")} for r in rows]
    if digest(json.dumps(canonical,ensure_ascii=False,separators=(",",":")))!=data["sourceSha256"]:raise ValueError("Source hash mismatch")
    if len({(r["namespace"],r["key"]) for r in rows})!=len(rows):raise ValueError("Duplicate key")
    for r in rows:
        if r["namespace"] not in {"marketing","dashboard","tool_baking","tool_budget","tool_car","tool_estate","tool_housemates","tool_loans","tool_meters","tool_moving","tool_parking","tool_pet-health","tool_plants","tool_wishes"} or r["key"]!=r["source"] or r["id"]!=digest(r["source"]) or not r["referenceEn"].strip():raise ValueError("Unexpected source")
        if not 1<=len(r["source"])<=500 or any(c in r["source"] for c in "<>{}"):raise ValueError("Unsafe source")
    return data
def checked(source,output):
    output=validate(source,output)
    if output==source:raise ValueError("Untranslated")
    if any(c in output for c in "<>{}"):raise ValueError("Unsafe output")
    if source.startswith("+ ") and not output.startswith("+ "):raise ValueError("Lost add-action symbol")
    if len(output)>500:raise ValueError("App output bound")
    return output
def observed_review_flags(row,lang):
    # Advisory, never a proof of good semantics. Keep raw candidates visible.
    source=row["source"];value=row.get("output","");flags=[]
    if source in {"Verliehene Dinge","Über 30 Tage verliehen","Verliehene Dinge und Rückgabetermine verwalten"}:
        if lang=="fr" and re.search(r"\bemprunt(?:é|és|ée|ées|er)\b",value,re.I):flags.append("possible-reversed-lending-direction")
        if lang=="es" and re.search(r"\blent[oa]s?\b",value,re.I):flags.append("observed-lent-slow-false-friend")
    if source=="Tagebuchnotiz":
        if lang=="es" and re.search(r"\bnoticias?\b",value,re.I):flags.append("observed-diary-news-false-friend")
        if lang=="fr" and value=="JournalNote":flags.append("observed-untranslated-diary-compound")
    if source=="Parkplatz-Merker" and re.search(r"\bSPOT SAVER\b",value,re.I):flags.append("observed-untranslated-parking-label")
    return flags
def review_matrix(rows,profiles,lang):
    keys=[(r["namespace"],r["key"]) for r in rows]
    if set(profiles)!={"opus","m2m","m2m-en"} or any([(r["namespace"],r["key"]) for r in candidates]!=keys for candidates in profiles.values()):
        raise ValueError("Candidate/source matrix mismatch")
    entries=[]
    for i,source in enumerate(rows):
        choices=[]
        for profile,candidates in profiles.items():
            row=candidates[i]
            if any(row[k]!=source[k] for k in ("namespace","key","source","referenceEn","id")):raise ValueError("Candidate source mismatch")
            choices.append({"profile":profile,"sourceLocale":row["sourceLocale"],"prompt":row["prompt"],"model":row["model"],"revision":row["revision"],"output":row["output"],"structuralValid":row["structuralValid"],"observedReviewFlags":observed_review_flags(row,lang),**({"error":row["error"]} if "error" in row else {})})
        valid=[x for x in choices if x["structuralValid"]]
        entries.append({**source,"needsSemanticReview":True,"candidates":choices,"structuralCoverage":bool(valid),"distinctValidOutputs":len({x["output"] for x in valid})})
    return {"entries":entries,"structurallyCovered":sum(x["structuralCoverage"] for x in entries),"reviewFlaggedCandidates":sum(bool(c["observedReviewFlags"]) for x in entries for c in x["candidates"]),"releaseApproved":False}

def run():
    import torch
    from transformers import MarianTokenizer,MarianMTModel,M2M100Tokenizer,M2M100ForConditionalGeneration
    torch.set_num_threads(min(4,os.cpu_count() or 1))
    data=load();rows=data["entries"]
    memory=Memory(ROOT/"test-results/generated-app-cache/memory.json")
    OUT.mkdir(parents=True,exist_ok=True)
    report={"schema":1,"sourceSha256":data["sourceSha256"],"source_count":len(rows),"releaseApproved":False,"languages":{}}
    matrices={}
    for lang in ("fr","es"):
        report["languages"][lang]={}
        profiles={}
        for profile in ("opus","m2m","m2m-en"):
            model,revision=opus.MODELS[lang] if profile=="opus" else (MODEL,REVISION)
            t=time.monotonic();tok=mod=None;pending=[];result=[]
            source_locale="en" if profile=="m2m-en" else "de"
            for row in rows:
                source=row["source"]
                prefix=""
                if profile=="m2m-en":
                    # Reject a changed/ambiguous reference prefix before inference.
                    try:prefix,prompt=reference_prompt(row)
                    except ValueError as exc:
                        result.append({**row,"prompt":row["referenceEn"],"sourceLocale":source_locale,"model":model,"revision":revision,"needsSemanticReview":True,"output":"","structuralValid":False,"error":str(exc)})
                        continue
                    method="generated-app-v1:m2m-en:reference-v1:"+digest(row["referenceEn"])
                    if (source,row["referenceEn"]) in REFERENCE_CLARIFY:method+=":clarified:"+digest(prompt)
                else:
                    prompt=prompt_for(source)
                    method="generated-app-v1:"+profile+(":"+digest(prompt) if prompt!=source else "")
                item={**row,"prompt":prompt,"sourceLocale":source_locale,"model":model,"revision":revision,"needsSemanticReview":True}
                result.append(item)
                k=key(revision,source,lang,method)
                if k in memory.data:
                    try:item.update(output=checked_profile(source,memory.data[k],profile),structuralValid=True);memory.hits+=1;continue
                    except ValueError:pass
                pending.append((item,k,prefix))
            for n in range(0,len(pending),4):
                if mod is None:
                    if profile=="opus":
                        tok=MarianTokenizer.from_pretrained(model,revision=revision,trust_remote_code=False)
                        mod=MarianMTModel.from_pretrained(model,revision=revision,trust_remote_code=False,weights_only=True).eval()
                    else:
                        tok=M2M100Tokenizer.from_pretrained(model,revision=revision,src_lang=source_locale,trust_remote_code=False)
                        mod=M2M100ForConditionalGeneration.from_pretrained(model,revision=revision,trust_remote_code=False,weights_only=True).eval()
                chunk=pending[n:n+4]
                batch=tok([item["prompt"] for item,k,prefix in chunk],return_tensors="pt",padding=True,truncation=False)
                if batch.input_ids.shape[1]>256:raise ValueError("Input bound")
                options={"num_beams":4 if profile=="opus" else 3,"max_new_tokens":192}
                if profile!="opus":options["forced_bos_token_id"]=tok.get_lang_id(lang)
                with torch.inference_mode():out=mod.generate(**batch,**options)
                for (item,k,prefix),value in zip(chunk,tok.batch_decode(out,skip_special_tokens=True),strict=True):
                    memory.misses+=1
                    try:
                        if profile=="m2m-en":value=restore_reference(prefix,value)
                        value=checked_profile(item["source"],value,profile);memory.data[k]=value;item.update(output=value,structuralValid=True)
                    except ValueError as exc:item.update(output=value,structuralValid=False,error=str(exc))
                memory.save()
            # Candidate has the existing bundle shape, but explicit false review flags.
            bundle={"schema":1,"locale":lang,"sourceSha256":data["sourceSha256"],"complete":all(r["structuralValid"] for r in result),"semanticReview":False,"privacyReview":False,"mobileReview":False,"entries":result}
            (OUT/f"{lang}-{profile}.json").write_text(json.dumps(bundle,ensure_ascii=False,indent=2),encoding="utf-8")
            report["languages"][lang][profile]={"model":model,"revision":revision,"sourceLocale":source_locale,"valid":sum(r["structuralValid"] for r in result),"seconds":round(time.monotonic()-t,3)}
            profiles[profile]=result
            del mod,tok
            gc.collect()
        matrix=review_matrix(rows,profiles,lang)
        matrices[lang]=matrix
        report["languages"][lang]["reviewMatrix"]={k:v for k,v in matrix.items() if k!="entries"}
    (OUT/"review-matrix.json").write_text(json.dumps({"schema":1,"sourceSha256":data["sourceSha256"],"releaseApproved":False,"languages":matrices},ensure_ascii=False,indent=2),encoding="utf-8")
    report["cache"]={"hits":memory.hits,"misses":memory.misses}
    (OUT/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps(report,ensure_ascii=False,indent=2))
def self_test():
    rows=load()["entries"]
    assert len(rows)==177
    assert {"Direkt zum Inhalt","Alle Tools","Mein Dashboard","Einstellungen","Anleitung zum Toolya-Dashboard","DEIN ALLTAG · DEIN ÜBERBLICK","Zuletzt verwendet","Tools entdecken"} <= {r['source'] for r in rows if r['namespace']=='dashboard'}
    assert {"Erntegewicht (g)","Foto auswählen","Tagebuchnotiz"} <= {r["source"] for r in rows if r["namespace"]=="tool_plants"}
    assert not any(r["namespace"]=="tool_baking" and r["source"] in {"Faktor","So voll wird die Form:"} for r in rows)
    assert set(PROMPTS)<=set(r["source"] for r in rows)
    assert set(REFERENCE_CLARIFY)<={(r["source"],r["referenceEn"]) for r in rows}
    assert observed_review_flags({"source":"Verliehene Dinge","output":"Objets empruntés"},"fr")==["possible-reversed-lending-direction"]
    assert observed_review_flags({"source":"Tagebuchnotiz","output":"Noticia del diario"},"es")==["observed-diary-news-false-friend"]
    assert observed_review_flags({"source":"Andere Beschriftung","output":"Noticia del diario"},"es")==[]
    row=rows[0]
    fixture={**row,"sourceLocale":"de","prompt":row["source"],"model":"fixture","revision":"a"*40,"output":"Synthetic fixture","structuralValid":True}
    profiles={p:[dict(fixture)] for p in ("opus","m2m","m2m-en")}
    matrix=review_matrix([row],profiles,"fr")
    assert matrix["structurallyCovered"]==1 and matrix["entries"][0]["distinctValidOutputs"]==1 and not matrix["releaseApproved"]
    profiles["opus"][0]["key"]="different"
    try:review_matrix([row],profiles,"fr")
    except ValueError:pass
    else:raise AssertionError("Mismatched candidate matrix accepted")
    assert prompt_for("Tag")!="Tag"
    assert prompt_for("Heute")=="Heute"
    assert checked("Toolya 42","Toolya número 42")=="Toolya número 42"
    for value in ("Toolya 43","Toolya 42","<b>Toolya 42</b>"):
        try:checked("Toolya 42",value)
        except ValueError:pass
        else:raise AssertionError("Invalid candidate accepted")
    assert reference_prompt({"source":"3. QR-Code drucken","referenceEn":"3. Print the QR code"})==("3. ","Print the QR code")
    assert reference_prompt({"source":"📚 Meine Rezepte","referenceEn":"📚 My recipes"})==("📚 ","My recipes")
    assert checked_profile("3. QR-Code drucken",restore_reference("3. ","Imprimer le code QR"),"m2m-en")=="3. Imprimer le code QR"
    for invalid in (lambda:reference_prompt({"source":"3. QR-Code drucken","referenceEn":"4. Print the QR code"}),lambda:restore_reference("3. ","3. Imprimer"),lambda:checked_profile("📚 Meine Rezepte","Mes recettes","m2m-en")):
        try:invalid()
        except ValueError:pass
        else:raise AssertionError("Invalid reference prefix accepted")
    print("PASS exact app source scope, hash, structural validation and reference prefix checks")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--self-test",action="store_true");a=p.parse_args()
    self_test() if a.self_test else run()
