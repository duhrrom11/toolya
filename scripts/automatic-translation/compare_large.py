"""Bounded comparison of larger M2M100 model with the existing 418M pilot.
No user data, paid inference, release approval or production writes.
"""
import json,os,resource,time
from pathlib import Path
from pilot import ROOT,SOURCE,LANGS,extract,validate
from quality import CLARIFY,script_ok
MODEL="facebook/m2m100_1.2B"
REVISION="c24bcaa3d5101a2535d96f0029af4bebf124cfe6"
OUT=ROOT/"test-results/m2m100-comparison"
def run():
    import torch
    from transformers import M2M100ForConditionalGeneration,M2M100Tokenizer
    torch.set_num_threads(min(4,os.cpu_count() or 1))
    rows=extract(SOURCE.read_text(encoding="utf-8"))
    OUT.mkdir(parents=True,exist_ok=True)
    start=time.monotonic()
    tokenizer=M2M100Tokenizer.from_pretrained(MODEL,revision=REVISION,src_lang="de",trust_remote_code=False)
    model=M2M100ForConditionalGeneration.from_pretrained(MODEL,revision=REVISION,trust_remote_code=False,weights_only=True).eval()
    report={"model":MODEL,"revision":REVISION,"model_load_seconds":round(time.monotonic()-start,3),"rows":len(rows),"release_approved":False,"languages":{}}
    def infer(sources,lang):
        tokenizer.src_lang="de"
        batch=tokenizer(sources,return_tensors="pt",padding=True,truncation=False)
        if batch.input_ids.shape[1]>256:raise ValueError("input bound")
        with torch.inference_mode():
            result=model.generate(**batch,forced_bos_token_id=tokenizer.get_lang_id(lang),num_beams=3,max_new_tokens=192)
        return tokenizer.batch_decode(result,skip_special_tokens=True)
    for lang in LANGS:
        started=time.monotonic()
        direct=infer([r["text"] for r in rows],lang)
        clarified_rows=[r for r in rows if r["text"] in CLARIFY]
        alternatives=dict(zip([r["text"] for r in clarified_rows],infer([CLARIFY[r["text"]] for r in clarified_rows],lang),strict=True))
        samples=[]
        for r,v in zip(rows,direct,strict=True):
            s=r["text"];item={"source":s}
            for method,output in (("direct",v),("clarified",alternatives.get(s))):
                if output is None:continue
                try:
                    output=validate(s,output)
                    if not script_ok(lang,output):raise ValueError("unexpected script")
                    item[method]={"output":output,"structural_valid":True}
                except ValueError as exc:item[method]={"output":output,"structural_valid":False,"reason":str(exc)}
            samples.append(item)
        report["languages"][lang]={"seconds":round(time.monotonic()-started,3),"samples":samples}
        # Preserve evidence progressively in case the bounded run later fails.
        report["peak_rss_kib"]=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
        (OUT/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps(report,ensure_ascii=False,indent=2),flush=True)
if __name__=="__main__":run()
