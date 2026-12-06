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
SELECTOR="main p, main li, main aside"
INLINE={"strong","b","em","i","span","a","time","small","sup","sub"}
MARKER=re.compile(r"\[\[\s*(/?)\s*([0-9]+)\s*\]\]")
def normalize(s):return " ".join(s.split())
def blocks(soup):
    for index,node in enumerate(soup.select(SELECTOR)):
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
    validate(source,plain)
    return plain,spans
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
    print("PASS contextual markup restoration, exact alignment, malformed marker rejection, private exclusion")
def run():
    raw=guide.SOURCE.read_text(encoding="utf-8");original=guide.prepare(raw);rows=list(blocks(original))
    if not rows or len(rows)>40:raise ValueError("Mixed block count outside bound")
    base_unique={digest(s):s for s,*_ in guide.slots(original)}
    old=Memory(ROOT/"test-results/full-guide-cache/memory.json")
    memory=Memory(ROOT/"test-results/context-guide-cache/memory.json")
    engine=None;loads=0
    def infer(inputs,lang):
        nonlocal engine,loads
        if engine is None:
            import torch
            from transformers import M2M100Tokenizer,M2M100ForConditionalGeneration
            torch.set_num_threads(4)
            tok=M2M100Tokenizer.from_pretrained(MODEL,revision=REVISION,src_lang="de",trust_remote_code=False)
            mod=M2M100ForConditionalGeneration.from_pretrained(MODEL,revision=REVISION,trust_remote_code=False,weights_only=True).eval()
            engine=(torch,tok,mod);loads+=1
        torch,tok,mod=engine
        batch=tok(inputs,return_tensors="pt",padding=True,truncation=False)
        if batch.input_ids.shape[1]>384:raise ValueError("Context token limit")
        with torch.inference_mode():
            output=mod.generate(**batch,forced_bos_token_id=tok.get_lang_id(lang),num_beams=3,max_new_tokens=384)
        return tok.batch_decode(output,skip_special_tokens=True)
    OUT.mkdir(parents=True,exist_ok=True)
    report={"model":MODEL,"revision":REVISION,"source_sha256":digest(raw),"mixed_blocks":len(rows),"release_approved":False,"languages":{}}
    def cached(inputs,lang,method):
        results={};pending=[]
        for s in dict.fromkeys(inputs):
            k=key(REVISION,s,lang,method)
            if k in memory.data:results[s]=memory.data[k];memory.hits+=1
            else:pending.append((s,k))
        for n in range(0,len(pending),4):
            chunk=pending[n:n+4]
            for (s,k),out in zip(chunk,infer([s for s,k in chunk],lang),strict=True):
                if not isinstance(out,str) or not out.strip() or len(out)>5000:raise ValueError("Invalid raw model output")
                memory.data[k]=out;results[s]=out;memory.misses+=1
            memory.save()
        return results
    for lang in ("fr","es"):
        start=time.monotonic();base={}
        for i,s in base_unique.items():
            k=key(REVISION,s,lang,"full-guide-v1:"+digest(CLARIFY.get(s,s)))
            if k in old.data:
                try:base[i]=validate(s,old.data[k])
                except ValueError:pass
        # A cache miss is explicitly a missing baseline, not a fabricated complete page.
        baseline,count,missing=guide.render(raw,lang,base)
        soup=BeautifulSoup(baseline,"html.parser")
        target_nodes=soup.select(SELECTOR)
        if len(target_nodes)!=len(original.select(SELECTOR)):raise ValueError("Block structure changed")
        direct=cached([r[2] for r in rows],lang,"context-plain-v1")
        marked=cached([r[3] for r in rows],lang,"context-marked-v1")
        samples=[];accepted=0
        for index,node,source,prompt,tags in rows:
            target=target_nodes[index];item={"index":index,"source":source,"direct":direct[source],"marked":marked[prompt],"needs_review":True}
            phrases=[]
            for tag in tags:
                text=normalize(tag.get_text())
                phrases.append(text if text in {"Toolya","Amazon"} else base.get(digest(text)))
            try:
                plain,spans=aligned_spans(source,direct[source],phrases);item["selected"]="context-aligned"
            except ValueError as e:
                item["alignment_error"]=str(e)
                try:plain,spans=marked_spans(source,marked[prompt],len(tags));item["selected"]="context-marked"
                except ValueError as err:
                    item["marker_error"]=str(err);item["selected"]="german-fallback"
            if item["selected"]=="german-fallback":
                fallback=copy.copy(node);fallback["lang"]="de";target.replace_with(fallback)
            else:
                restore(soup,target,tags,plain,spans,lang);item["restored"]=plain;accepted+=1
            samples.append(item)
        (OUT/f"{lang}.html").write_text(str(soup),encoding="utf-8")
        report["languages"][lang]={"seconds":round(time.monotonic()-start,3),"baseline_slots":count,"baseline_missing":len(missing),"restored_blocks":accepted,"fallback_blocks":len(rows)-accepted,"samples":samples}
    original_html,_,_=guide.render(raw,"de",base_unique);(OUT/"de.html").write_text(original_html,encoding="utf-8")
    report.update({"model_loads":loads,"cache":{"hits":memory.hits,"misses":memory.misses}})
    (OUT/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps({**report,"languages":{k:{a:b for a,b in v.items() if a!="samples"} for k,v in report["languages"].items()}},ensure_ascii=False,indent=2))
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--self-test",action="store_true");a=p.parse_args()
    self_test() if a.self_test else run()
