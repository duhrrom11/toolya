"""Independent FR/ES quality benchmark with pinned language-pair OPUS-MT models.
Only public authored copy; no API inference, no release approval or writes to public routes.
"""
import argparse, gc, importlib.util, json, os, re, time
from pathlib import Path
from inventory import ROOT, digest
from pilot import validate
spec=importlib.util.spec_from_file_location("context_guide",Path(__file__).with_name("context-guide.py"))
context=importlib.util.module_from_spec(spec);spec.loader.exec_module(context)
MODELS={
    "fr":("Helsinki-NLP/opus-mt-de-fr","2b4fe242d21e50e89d2917fa4d0b3616d157e339"),
    "es":("Helsinki-NLP/opus-mt-de-es","0c0187af74abb222c9d53a672e41dec7dc867b3f")
}
OUT=ROOT/"test-results/translation-engine-comparison"
def sample_sources():
    raw=context.guide.SOURCE.read_text(encoding="utf-8")
    page=context.guide.prepare(raw)
    title=page.select_one("main h1").get_text(strip=True)
    intro=page.select_one("main section.intro p").get_text(strip=True)
    sentences=list(dict.fromkeys(s for _,_,_,marked,_ in context.blocks(page) for s,_,_ in context.sentence_units(marked)))
    # Exact, reproducible public samples containing previously troublesome concepts.
    terms=("Melde dich","Wasserkocher","A4-Raster","Zählerstände","Kistennummer","Kiste umstellst","Beschrifte","QR-Etiketten","Standort Name")
    selected=[title,intro]
    for term in terms:
        match=next((s for s in sentences if term in s),None)
        if match and match not in selected:selected.append(match)
    if len(selected)<6 or len(selected)>12:raise ValueError("Unexpected benchmark scope")
    return raw,selected
def check(source,output):
    output=validate(source,output)
    if source==output:raise ValueError("Untranslated output")
    if source.endswith((".", "!", "?")) and not output.endswith((".", "!", "?")):raise ValueError("Missing sentence termination")
    return output
def run():
    import torch
    from transformers import MarianMTModel,MarianTokenizer
    torch.set_num_threads(min(4,os.cpu_count() or 1))
    raw,selected=sample_sources()
    OUT.mkdir(parents=True,exist_ok=True)
    report={"source_sha256":digest(raw),"sample_count":len(selected),"release_approved":False,"languages":{}}
    for lang,(model,revision) in MODELS.items():
        started=time.monotonic()
        tokenizer=MarianTokenizer.from_pretrained(model,revision=revision,trust_remote_code=False)
        engine=MarianMTModel.from_pretrained(model,revision=revision,trust_remote_code=False,weights_only=True).eval()
        load=round(time.monotonic()-started,3)
        rows=[];start=time.monotonic()
        for i in range(0,len(selected),4):
            chunk=selected[i:i+4]
            batch=tokenizer(chunk,return_tensors="pt",padding=True,truncation=False)
            if batch.input_ids.shape[1]>384:raise ValueError("Input bound exceeded")
            with torch.inference_mode():
                outputs=engine.generate(**batch,num_beams=4,max_new_tokens=384)
            for source,output in zip(chunk,tokenizer.batch_decode(outputs,skip_special_tokens=True),strict=True):
                item={"source":source,"output":output,"needs_semantic_review":True}
                try:check(source,output);item["structural_valid"]=True
                except ValueError as exc:item.update(structural_valid=False,error=str(exc))
                rows.append(item)
        report["languages"][lang]={"model":model,"revision":revision,"load_seconds":load,"inference_seconds":round(time.monotonic()-start,3),"samples":rows}
        (OUT/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
        del engine,tokenizer
        gc.collect()
    print(json.dumps(report,ensure_ascii=False,indent=2),flush=True)
def self_test():
    raw,rows=sample_sources()
    assert len(rows)==len(set(rows)) and all(len(s)<=1000 for s in rows)
    assert check("Toolya 42.","Toolya número 42.")=="Toolya número 42."
    for bad in ["Toolya 43.","Toolya 42.","<b>Toolya 42.</b>"]:
        try:check("Toolya 42.",bad)
        except ValueError:pass
        else:raise AssertionError(bad)
    print("PASS benchmark source scope and structural rejection gates; semantic review remains mandatory")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--self-test",action="store_true");a=p.parse_args()
    self_test() if a.self_test else run()
