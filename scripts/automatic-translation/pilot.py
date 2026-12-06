"""Bounded offline M2M100 pilot: only a repository-owned public guide.
No live DOM, accounts, API calls or production writes. Generated files are artifacts.
"""
import argparse, hashlib, html, json, os, re, resource, time
from pathlib import Path
from bs4 import BeautifulSoup
from quality import Memory, CLARIFY, choose, script_ok
ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "parkplatz-merker/index.html"
REFERENCE = ROOT / "en/parking-spot/index.html"
OUT = ROOT / "test-results/m2m100-pilot"
CACHE = ROOT / "test-results/m2m100-cache/memory.json"
MODEL = "facebook/m2m100_418M"
REVISION = "55c2e61bbf05dfb8d7abccdc3fae6fc8512fd636"
LANGS = ("en", "fr", "es", "pl", "ar", "ja")
NAMES = {"de":"Deutsch","en":"English","fr":"Français","es":"Español","pl":"Polski","ar":"العربية","ja":"日本語"}
# Conservative first slice: intro and step headings, no timing/legal/security claims.
SELECTOR = "main section.intro h1, main section.intro p, main #schritte h2, main #schritte h3"
PROTECTED = re.compile(r"Toolya|Amazon|https?://[^\s]+|\{\{[^{}]+\}\}|\{[^{}]+\}|%s|\d+(?:[.,:]\d+)*")
def extract(raw):
    soup = BeautifulSoup(raw, "html.parser")
    result = []
    for node in soup.select(SELECTOR):
        if node.find(["script","style","input","textarea","select","a","iframe"]) or any(p.has_attr("data-private") or p.get("translate")=="no" for p in [node,*node.parents] if getattr(p,"attrs",None) is not None):
            continue
        text = " ".join(node.get_text(" ",strip=True).split())
        if text and len(text)<=500:
            result.append({"tag":node.name,"text":text,"id":hashlib.sha256(text.encode()).hexdigest()})
    if not result or len(result)>16 or result[0]["tag"]!="h1":
        raise ValueError("Unexpected source structure; stop")
    return result
def validate(source, translated):
    if not isinstance(translated,str) or not translated.strip() or len(translated)>max(80,len(source)*5):
        raise ValueError("Invalid output length")
    if sorted(PROTECTED.findall(source))!=sorted(PROTECTED.findall(translated)):
        raise ValueError("Protected token mismatch")
    if re.search(r"[<>]|[\x00-\x08\x0b\x0c\x0e-\x1f]",translated):
        raise ValueError("Unexpected markup/control character")
    return translated.strip()
def render(lang, rows, values):
    esc = html.escape
    nav = " ".join(f'<a lang="{l}" hreflang="{l}" href="{l}.html"'+(' aria-current="page"' if lang==l else '')+f'>{esc(NAMES[l])}</a>' for l in ("de",*LANGS))
    body = "".join(f'<{r["tag"]}>{esc(v)}</{r["tag"]}>' for r,v in zip(rows,values,strict=True))
    direction = "rtl" if lang=="ar" else "ltr"
    return f'<!doctype html><html lang="{lang}" dir="{direction}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>Toolya · M2M100 pilot</title><style>*{{box-sizing:border-box}}body{{margin:0;background:#f6f7fb;color:#19243a;font:16px/1.6 system-ui,sans-serif}}main,header{{max-width:740px;margin:auto;padding:16px}}nav{{display:flex;flex-wrap:wrap;gap:8px}}nav a{{padding:10px;border:1px solid #68718b;border-radius:8px;color:#2343a2}}a:focus-visible{{outline:3px solid #a34a00}}article{{background:white;padding:16px;border-radius:14px;overflow-wrap:anywhere}}h1{{font-size:clamp(1.5rem,5vw,2.1rem);line-height:1.2}}h2,h3{{line-height:1.35}}</style></head><body><header><strong translate="no">Toolya · M2M100 pilot · noindex</strong><nav aria-label="Language">{nav}</nav></header><main><article>{body}</article></main></body></html>'
def run():
    import torch
    from transformers import M2M100ForConditionalGeneration, M2M100Tokenizer
    from sacrebleu.metrics import CHRF
    torch.set_num_threads(min(4,os.cpu_count() or 1))
    rows=extract(SOURCE.read_text(encoding="utf-8"))
    OUT.mkdir(parents=True,exist_ok=True)
    (OUT/"de.html").write_text(render("de",rows,[r["text"] for r in rows]),encoding="utf-8")
    start=time.monotonic()
    tokenizer=M2M100Tokenizer.from_pretrained(MODEL,revision=REVISION,src_lang="de",trust_remote_code=False)
    model=M2M100ForConditionalGeneration.from_pretrained(MODEL,revision=REVISION,trust_remote_code=False,weights_only=True).eval()
    load_s=time.monotonic()-start
    # Public model files only; translation takes place on CPU, never via inference endpoint.
    report={"model":MODEL,"revision":REVISION,"model_load_seconds":round(load_s,3),"source":str(SOURCE.relative_to(ROOT)),"source_sha256":hashlib.sha256(SOURCE.read_bytes()).hexdigest(),"rows":len(rows),"languages":{}}
    memory=Memory(CACHE)
    metric=CHRF()
    def infer_batch(sources,source_lang,target_lang):
        tokenizer.src_lang=source_lang
        inputs=tokenizer(sources,return_tensors="pt",padding=True,truncation=False)
        if inputs.input_ids.shape[1]>256: raise ValueError("Input exceeds pilot bound")
        with torch.inference_mode():
            output=model.generate(**inputs,forced_bos_token_id=tokenizer.get_lang_id(target_lang),max_new_tokens=192,num_beams=3)
        return tokenizer.batch_decode(output,skip_special_tokens=True)
    def infer_cached(source,source_lang,target_lang,method):
        return memory.resolve(REVISION,source,target_lang,source_lang+":"+method,
            lambda: infer_batch([source],source_lang,target_lang)[0],validate)
    errors=[]
    for lang in LANGS:
        started=time.monotonic()
        texts=[];invalid=[];comparisons=[]
        for i,r in enumerate(rows):
            source=r["text"]
            try:
                direct=infer_cached(source,"de",lang,"direct")
                if not script_ok(lang,direct): raise ValueError("Unexpected target script")
                # Only test alternate phrasing where a known German ambiguity was found.
                # This is not a target-language dictionary or an automatic release gate.
                if source in CLARIFY:
                    alternate=infer_cached(CLARIFY[source],"de",lang,"clarified")
                    validate(source,alternate)
                    back_direct=infer_cached(direct,lang,"de","back")
                    back_alt=infer_cached(alternate,lang,"de","back")
                    q=choose(source,lang,direct,alternate,back_direct,back_alt,
                        lambda a,b:metric.sentence_score(a,[b]).score)
                    comparisons.append({"source":source,**q})
                    texts.append(q["selected"]["output"])
                else:
                    texts.append(direct)
            except ValueError as exc:
                invalid.append({"index":i,"reason":str(exc)})
                texts.append(source)
        memory.save()
        report["languages"][lang]={"seconds":round(time.monotonic()-started,3),"invalid":invalid,"samples":[{"source":r["text"],"output":t} for r,t in zip(rows,texts,strict=True)],"candidate_comparisons":comparisons,"release_approved":False}
        if invalid: errors.append(lang)
        else:
            page=render(lang,rows,texts)
            (OUT/f"{lang}.html").write_text(page,encoding="utf-8")
            report["languages"][lang]["html_bytes"]=len(page.encode())
        if lang=="en":
            ref=BeautifulSoup(REFERENCE.read_text(encoding="utf-8"),"html.parser").select_one("main h1").get_text(" ",strip=True)
            report["english_title_reference"]={"existing":ref,"generated":texts[0],"chrF":round(CHRF().sentence_score(texts[0],[ref]).score,2),"note":"Single existing title, not a general quality or pass score"}
    report["cache"]={"hits":memory.hits,"misses":memory.misses,"entries":len(memory.data)}
    report["max_rss_kib"]=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    (OUT/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps(report,ensure_ascii=False,indent=2),flush=True)
    if errors: raise SystemExit("Protected-token or output gate failed: "+", ".join(errors))
def self_test():
    sample='<main><section class="intro"><h1>Toolya <b>Parkplatz</b></h1><p>Hallo</p><p data-private>SECRET</p><p><input value="SECRET"></p><p translate="no">SECRET</p></section><section id="schritte"><h2>Schritte</h2></section></main>'
    rows=extract(sample);assert [r["text"] for r in rows]==["Toolya Parkplatz","Hallo","Schritte"]
    assert validate("Toolya 42 {{name}}","Toolya 42 {{name}}")=="Toolya 42 {{name}}"
    for bad in ["Toolya 43 {{name}}","Toolya 42","<script>Toolya 42 {{name}}</script>"]:
        try: validate("Toolya 42 {{name}}",bad)
        except ValueError: pass
        else: raise AssertionError(bad)
    result=render("ar",rows,["<unsafe>","Hallo","Schritte"])
    assert 'dir="rtl"' in result and '&lt;unsafe&gt;' in result and 'SECRET' not in result and "noindex,nofollow" in result
    print("PASS extraction, private exclusion, token validation, escaping, RTL")
if __name__=="__main__":
    parser=argparse.ArgumentParser();parser.add_argument("--self-test",action="store_true");args=parser.parse_args()
    self_test() if args.self_test else run()
