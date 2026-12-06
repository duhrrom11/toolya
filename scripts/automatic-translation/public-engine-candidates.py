"""Incremental, multi-page public-copy candidate comparison. No publishing.
Uses the existing registry, safe extraction, pinned model revisions and cache.
Only public main content; excludes financial and safety-sensitive page scopes
from this automated inference run until a separate specialist review exists.
"""
import argparse,gc,json,os,time,subprocess
from pathlib import Path
from batch import sources
from inventory import ROOT,digest
from pilot import validate
from quality import Memory,CLARIFY,key
from compare_large import MODEL,REVISION
import importlib.util
spec=importlib.util.spec_from_file_location("opus",Path(__file__).with_name("compare-opus.py"))
opus=importlib.util.module_from_spec(spec);spec.loader.exec_module(opus)
OUT=ROOT/"test-results/public-engine-candidates"
SCOPE=frozenset({"home","moving-boxes","roommate-organizer","plant-care","parking-spot","lent-items","toolya-dashboard"})
# Home and dashboard may describe sensitive tools. Exclude such candidate
# segments conservatively, including finance, medical, estate and legal terms.
import re
SENSITIVE=re.compile(r"gesundheit|medikament|diagnos|tierarzt|nachlass|testament|erbe[nr]?\b|rechtlich|datenschutz|passwort|sicherheits|notfall|finanz|budget|haushaltsbuch|euro|kosten|zahlung|steuer|versicherung|tüv|fahrzeug|zähler|strom|gaszähler|allerg|rezept|temperatur|giftig|schädlich|ausgaben|einnahmen|beträge|betrag|kaution|schulden|geld|dünge|dünger",re.I)
def inventory(pages):
    rows={};excluded=[]
    for page,entry in pages.items():
        if page not in SCOPE:continue
        for row in entry["rows"]:
            source=row["source"]
            if row["mixed_markup"] or SENSITIVE.search(source) or len(source)>500:
                excluded.append({"page":page,"id":row["id"],"reason":"mixed-markup/sensitive/bound"});continue
            item=rows.setdefault(row["id"],{"source":source,"pages":[]})
            if page not in item["pages"]:item["pages"].append(page)
    if not rows or len(rows)>500:raise ValueError("Unexpected inventory size")
    return rows,excluded
def select(rows,limit):
    if not 1<=limit<=500:raise ValueError("Invalid batch limit")
    queues=[[i for i,r in rows.items() if p in r["pages"]] for p in sorted(SCOPE)]
    order=list(dict.fromkeys(q[n] for n in range(max(map(len,queues),default=0)) for q in queues if n<len(q)))
    return {i:rows[i] for i in order[:limit]}
def checked(source,value):
    value=validate(source,value)
    if value==source:raise ValueError("Untranslated")
    if source.endswith((".","!","?")) and not value.endswith((".","!","?")):raise ValueError("Sentence termination")
    return value
def app_sources():
    # Always regenerate from the checked-in source allowlist, not uploaded JSON.
    subprocess.run(["node",str(ROOT/"scripts/automatic-translation/export-app-sources.mjs")],cwd=ROOT,check=True)
    data=json.loads((ROOT/"test-results/generated-app-inventory/sources.json").read_text(encoding="utf-8"))
    entries=data["entries"]
    if data["schema"]!=1 or data["releaseApproved"] is not False or not 1<=len(entries)<=100:raise ValueError("Invalid app source manifest")
    payload=[{k:v for k,v in r.items() if k!="id"} for r in entries]
    if digest(json.dumps(payload,ensure_ascii=False,separators=(",",":")))!=data["sourceSha256"]:raise ValueError("App source hash mismatch")
    rows={};seen=set()
    for r in entries:
        ns,key_,source=r["namespace"],r["key"],r["source"]
        if ns not in {"marketing","dashboard"} or key_!=source or digest(source)!=r["id"] or (ns,key_) in seen or len(source)>500 or re.search(r"[<>{}\x00-\x1f\x7f]",source) or SENSITIVE.search(source):raise ValueError("Unsafe app source entry")
        seen.add((ns,key_))
        row=rows.setdefault(r["id"],{"source":source,"pages":[]})
        row["pages"].append("app:"+ns)
    return data,rows
def write_app_bundles(report,app,dest):
    for lang,engines in report["languages"].items():
        for name,result in engines.items():
            lookup={r["id"]:r for r in result["samples"]}
            bundle={"schema":1,"locale":lang,"sourceSha256":app["sourceSha256"],"complete":False,"semanticReview":False,"privacyReview":False,"mobileReview":False,"entries":[]}
            for r in app["entries"]:
                candidate=lookup.get(r["id"])
                if candidate and candidate["structural_valid"]:
                    bundle["entries"].append({"namespace":r["namespace"],"key":r["key"],"source":r["source"],"output":candidate["output"],"model":result["model"],"revision":result["revision"]})
            # Coverage is evidence only, not a release flag.
            bundle["candidateCoverage"]={"valid":len(bundle["entries"]),"required":len(app["entries"])}
            (dest/f"{lang}-{name}.json").write_text(json.dumps(bundle,ensure_ascii=False,indent=2),encoding="utf-8")
def run(limit,engine_names,app_mode=False):
    import torch
    from transformers import MarianMTModel,MarianTokenizer,M2M100Tokenizer,M2M100ForConditionalGeneration
    torch.set_num_threads(min(4,os.cpu_count() or 1))
    app=None
    dest=OUT
    if app_mode:
        app,rows=app_sources();excluded=[];selected=rows
        dest=ROOT/"test-results/generated-app-candidates"
        page_report={p:{"eligible":sum(p in r["pages"] for r in rows.values()),"selected":sum(p in r["pages"] for r in selected.values())} for p in ("app:marketing","app:dashboard")}
    else:
        pages=sources();rows,excluded=inventory(pages);selected=select(rows,limit)
        page_report={p:{"source_sha256":pages[p]["sha256"],"eligible":sum(p in r["pages"] for r in rows.values()),"selected":sum(p in r["pages"] for r in selected.values())} for p in sorted(SCOPE)}
    memory=Memory(ROOT/"test-results/public-engine-cache/memory.json")
    dest.mkdir(parents=True,exist_ok=True)
    report={"schema":1,"release_approved":False,"scope":"app-owned-exact-keys" if app_mode else "public-main-copy","eligible_unique":len(rows),"selected_unique":len(selected),"excluded":excluded,"pages":page_report,"languages":{}}
    if app:report["sourceSha256"]=app["sourceSha256"]
    for lang in ("fr","es"):
        report["languages"][lang]={}
        for name in engine_names:
            model,revision=opus.MODELS[lang] if name=="opus" else (MODEL,REVISION)
            t=time.monotonic();tok=mod=None;load_seconds=0;calls=0;results=[]
            pending=[]
            for i,r in selected.items():
                source=r["source"];prompt=CLARIFY.get(source,source)
                method=("app-engine-v1:" if app_mode else "public-engine-v1:")+name+":"+digest(prompt)
                k=key(revision,source,lang,method)
                item={"id":i,"source":source,"prompt":prompt,"pages":r["pages"],"needs_semantic_review":True}
                results.append(item)
                if k in memory.data:
                    try:item.update(output=checked(source,memory.data[k]),structural_valid=True);memory.hits+=1;continue
                    except ValueError:pass
                pending.append((item,k))
            for n in range(0,len(pending),4):
                if mod is None:
                    start=time.monotonic()
                    if name=="opus":
                        tok=MarianTokenizer.from_pretrained(model,revision=revision,trust_remote_code=False)
                        mod=MarianMTModel.from_pretrained(model,revision=revision,trust_remote_code=False,weights_only=True).eval()
                    else:
                        tok=M2M100Tokenizer.from_pretrained(model,revision=revision,src_lang="de",trust_remote_code=False)
                        mod=M2M100ForConditionalGeneration.from_pretrained(model,revision=revision,trust_remote_code=False,weights_only=True).eval()
                    load_seconds=time.monotonic()-start
                chunk=pending[n:n+4]
                batch=tok([item["prompt"] for item,k in chunk],return_tensors="pt",padding=True,truncation=False)
                if batch.input_ids.shape[1]>384:raise ValueError("Token bound")
                kwargs={"num_beams":4 if name=="opus" else 3,"max_new_tokens":384}
                if name=="m2m":kwargs["forced_bos_token_id"]=tok.get_lang_id(lang)
                with torch.inference_mode():out=mod.generate(**batch,**kwargs)
                calls+=1
                for (item,k),value in zip(chunk,tok.batch_decode(out,skip_special_tokens=True),strict=True):
                    memory.misses+=1
                    try:
                        value=checked(item["source"],value);memory.data[k]=value
                        item.update(output=value,structural_valid=True)
                    except ValueError as exc:item.update(output=value,structural_valid=False,error=str(exc))
                memory.save()
            report["languages"][lang][name]={"model":model,"revision":revision,"seconds":round(time.monotonic()-t,3),"load_seconds":round(load_seconds,3),"generation_batches":calls,"valid":sum(r["structural_valid"] for r in results),"samples":results}
            del mod,tok
            gc.collect()
            (dest/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    if app:write_app_bundles(report,app,dest)
    report["cache"]={"hits":memory.hits,"misses":memory.misses,"entries":len(memory.data)}
    (dest/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps({**report,"excluded_count":len(excluded),"excluded":None,"languages":{l:{e:{k:v for k,v in d.items() if k!="samples"} for e,d in engines.items()} for l,engines in report["languages"].items()}},ensure_ascii=False,indent=2))
def self_test():
    sample={"moving-boxes":{"rows":[{"source":"Kartons sortieren","id":digest("Kartons sortieren"),"mixed_markup":False},{"source":"Gesundheit prüfen","id":"sensitive","mixed_markup":False},{"source":"Formatierter Text","id":"mixed","mixed_markup":True}]},"household-budget":{"rows":[{"source":"Privat","id":"excluded-page","mixed_markup":False}]}}
    rows,excluded=inventory(sample)
    assert list(rows)==[digest("Kartons sortieren")] and len(excluded)==2
    assert select(rows,1)==rows
    assert checked("Toolya 42.","Toolya número 42.")=="Toolya número 42."
    try:checked("Toolya 42.","Toolya número 43.")
    except ValueError:pass
    else:raise AssertionError("Wrong number accepted")
    actual,excluded=inventory(sources())
    assert len(actual)>7 and all(set(r["pages"])<=SCOPE for r in actual.values())
    print("PASS registry scope, sensitive and mixed exclusions, deduplication and protected tokens",len(actual))
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--self-test",action="store_true");p.add_argument("--limit",type=int,default=28);p.add_argument("--app",action="store_true");p.add_argument("--engines",nargs="+",choices=("opus","m2m"),default=["opus","m2m"]);a=p.parse_args()
    self_test() if a.self_test else run(a.limit,list(dict.fromkeys(a.engines)),a.app)
