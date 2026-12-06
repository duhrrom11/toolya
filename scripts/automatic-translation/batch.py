"""Generate bounded, static translation candidates from Toolya's public inventory.
No runtime DOM, private data, manual target dictionaries, or publishing.
"""
import argparse, json, os, re, time
from pathlib import Path
from bs4 import BeautifulSoup
from inventory import ROOT, REGISTRY, ELIGIBLE, extract, digest, blocked, TAGS
from pilot import validate, MODEL as SMALL, REVISION as SMALL_REV
from compare_large import MODEL as LARGE, REVISION as LARGE_REV
from quality import Memory, CLARIFY, script_ok
from integrate import safe_copy
import html
OUT=ROOT/"test-results/translation-batch"
PROFILES={"small":(SMALL,SMALL_REV),"large":(LARGE,LARGE_REV)}
LOCALES=("fr","es","pl","ar","ja")
NAMES={"de":"Deutsch","fr":"Français","es":"Español","pl":"Polski","ar":"العربية","ja":"日本語"}
def sources():
    pages={}
    for entry in json.loads(REGISTRY.read_text(encoding="utf-8"))["marketingPages"]:
        k=entry["key"];relative=entry["de"]
        if k not in ELIGIBLE:continue
        if not re.fullmatch(r"(?:[a-z0-9-]+/)?index\.html",relative):raise ValueError("Invalid public path")
        p=(ROOT/relative).resolve()
        if not p.is_relative_to(ROOT):raise ValueError("Path outside repository")
        raw=p.read_text(encoding="utf-8")
        rows=extract(raw)
        if not rows or len(rows)>500:raise ValueError("Unexpected source size")
        pages[k]={"raw":raw,"sha256":digest(raw),"rows":rows}
    if set(pages)!=ELIGIBLE:raise ValueError("Missing pilot pages")
    return pages
def select(pages,limit):
    unique={}
    for page in pages.values():
        for row in page["rows"]:
            if not row["mixed_markup"] and len(row["source"])<=500:
                unique.setdefault(row["id"],row["source"])
    if limit<1 or limit>1000:raise ValueError("Batch bound")
    if len(unique)>1000:raise ValueError("Inventory exceeds batch bound; split reviewed scope")
    # Round-robin across all eligible pages, deduplicate identical source text.
    queues=[list(dict.fromkeys(r["id"] for r in page["rows"] if r["id"] in unique)) for page in pages.values()]
    order=[];seen=set()
    for pos in range(max(map(len,queues),default=0)):
        for q in queues:
            if pos<len(q) and q[pos] not in seen:
                seen.add(q[pos]);order.append(q[pos])
    return {i:unique[i] for i in order[:limit]},len(unique)
def render(raw,lang,values,langs,keys=()):
    soup=BeautifulSoup(raw,"html.parser")
    main=soup.select_one("main")
    if main is None:raise ValueError("No main element")
    if blocked(main):raise ValueError("Blocked main element")
    for node in list(main.find_all(True)):
        if node.name is not None and blocked(node):node.decompose()
    main["lang"]="de"
    count=0
    for node in main.find_all(TAGS):
        if node.find(True) or any(blocked(n) for n in [node,*node.parents] if getattr(n,"attrs",None) is not None):continue
        source=" ".join(node.get_text(" ",strip=True).split())
        if digest(source) not in values:continue
        v=validate(source,values[digest(source)])
        node.clear();node.append(v);node["lang"]=lang
        if lang=="ar":node["class"]=node.get("class",[])+["pilot-rtl"]
        count+=1
    links=" ".join(f'<a lang="{l}" href="{l}.html"'+(' aria-current="page"' if l==lang else '')+f'>{html.escape(NAMES[l])}</a>' for l in ("de",*langs))
    site_links=" ".join(f'<a href="../{k}/{lang}.html">{html.escape(k)}</a>' for k in keys if k in ELIGIBLE)
    page=f'<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>Toolya · Übersetzungspilot</title><style>*{{box-sizing:border-box}}body{{margin:0;font:16px/1.6 system-ui,sans-serif;background:#f6f7fb;color:#19243a;overflow-wrap:anywhere}}header,main{{max-width:780px;margin:auto;padding:16px}}nav{{display:flex;flex-wrap:wrap;gap:8px}}nav a{{padding:8px;min-height:44px;display:inline-flex;align-items:center;color:#2343a2;border:1px solid #68718b;border-radius:8px}}h1{{font-size:clamp(1.5rem,5vw,2.1rem);line-height:1.2}}.pilot-rtl{{direction:rtl;text-align:start}}a:focus-visible{{outline:3px solid #a34a00}}</style></head><body><header><strong>Toolya · Pilot</strong><nav aria-label="Sprache">{links}</nav><nav aria-label="Pilot-Seiten">{site_links}</nav><p>Unveröffentlichte maschinelle Teilübersetzung. Ungeprüfte Inhalte bleiben deutsch. Keine aktiven Kontofunktionen.</p></header>{safe_copy(main)}</body></html>'
    return page,count
def run(profile,langs,limit):
    model_id,revision=PROFILES[profile]
    pages=sources(); selected,eligible=select(pages,limit)
    memory=Memory(ROOT/"test-results/translation-batch-cache"/"memory.json")
    engine=None;load_seconds=0;generation_calls=0
    def infer(source,lang):
        nonlocal engine,load_seconds,generation_calls
        if engine is None:
            import torch
            from transformers import M2M100ForConditionalGeneration,M2M100Tokenizer
            torch.set_num_threads(min(4,os.cpu_count() or 1))
            t=time.monotonic()
            tok=M2M100Tokenizer.from_pretrained(model_id,revision=revision,src_lang="de",trust_remote_code=False)
            mod=M2M100ForConditionalGeneration.from_pretrained(model_id,revision=revision,trust_remote_code=False,weights_only=True).eval()
            engine=(torch,tok,mod);load_seconds=time.monotonic()-t
        torch,tok,mod=engine
        inp=tok(source,return_tensors="pt",truncation=False)
        if inp.input_ids.shape[1]>256:raise ValueError("Input token bound")
        with torch.inference_mode():
            output=mod.generate(**inp,forced_bos_token_id=tok.get_lang_id(lang),num_beams=3,max_new_tokens=192)
        generation_calls+=1
        return tok.batch_decode(output,skip_special_tokens=True)[0]
    OUT.mkdir(parents=True,exist_ok=True)
    report={"model":model_id,"revision":revision,"release_approved":False,"eligible_unique":eligible,"selected_unique":len(selected),"pages":{},"languages":{}}
    def guarded(s,t,lang):
        v=validate(s,t)
        if not script_ok(lang,v):raise ValueError("Unexpected target script")
        if v==s:raise ValueError("Untranslated output")
        return v
    for lang in langs:
        t=time.monotonic();values={};invalid=[]
        for i,s in selected.items():
            try:
                # Model generates each target; cache key includes actual model input and source.
                prompt=CLARIFY.get(s,s)
                v=memory.resolve(revision,s,lang,"public-batch-v1:"+digest(prompt),
                    lambda:infer(prompt,lang),lambda a,b:guarded(a,b,lang))
                values[i]=v
            except ValueError as e:invalid.append({"id":i,"reason":str(e)})
        memory.save()
        (OUT/f"{lang}.json").write_text(json.dumps({"locale":lang,"release_approved":False,"translations":values},ensure_ascii=False,indent=2),encoding="utf-8")
        report["languages"][lang]={"seconds":round(time.monotonic()-t,3),"generated_or_cached":len(values),"invalid":invalid}
        for key,page in pages.items():
            folder=OUT/key;folder.mkdir(exist_ok=True)
            generated,count=render(page["raw"],lang,values,langs,pages.keys())
            (folder/f"{lang}.html").write_text(generated,encoding="utf-8")
            report["pages"].setdefault(key,{"source_sha256":page["sha256"],"candidates":len(page["rows"]),"translated_occurrences":{}})["translated_occurrences"][lang]=count
            original,_=render(page["raw"],"de",{},langs,pages.keys())
            (folder/"de.html").write_text(original,encoding="utf-8")
    report.update({"model_load_seconds":round(load_seconds,3),"generation_calls":generation_calls,"cache":{"hits":memory.hits,"misses":memory.misses,"entries":len(memory.data)}})
    (OUT/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps(report,ensure_ascii=False,indent=2),flush=True)
def self_test():
    sample='<main><h1>Öffentlicher Titel</h1><p>Öffentlicher Text</p><p><strong>Gemischt</strong></p><p data-private>PRIVATE</p><form><input value="PRIVATE"><p>PRIVATE</p></form><a href="/tools/parking/">Konto</a></main>'
    rows=extract(sample);page,count=render(sample,"fr",{digest("Öffentlicher Titel"):"Titre public"},["fr"])
    assert count==1 and 'lang="fr">Titre public' in page and 'href="/tools/' not in page and '<input' not in page and '<form' not in page and 'PRIVATE' not in page
    assert len(rows)==3 and rows[2]["mixed_markup"]
    print("PASS bounded batch, original links disabled, safe partial rendering")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--self-test",action="store_true");p.add_argument("--profile",choices=PROFILES,default="small");p.add_argument("--langs",nargs="+",choices=LOCALES,default=["fr","es"]);p.add_argument("--limit",type=int,default=24);p.add_argument("--all",action="store_true",help="All eligible plain-text candidates, bounded to 1000 unique segments");a=p.parse_args()
    self_test() if a.self_test else run(a.profile,a.langs,1000 if a.all else a.limit)
