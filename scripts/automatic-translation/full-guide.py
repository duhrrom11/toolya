"""Offline whole-guide candidate generator. Never publishes or grants semantic approval.
Preserve inline markup using text-node slots; flag fragmented context for review.
"""
import argparse,base64,html,json,re,time
from pathlib import Path
from bs4 import BeautifulSoup,NavigableString,Comment
from inventory import ROOT,REGISTRY,blocked,digest
from pilot import validate
from quality import Memory,CLARIFY
from compare_large import MODEL,REVISION
SOURCE=ROOT/"umzugskisten/index.html"
CSS=ROOT/"parkplatz-merker/guide.css"
OUT=ROOT/"test-results/full-guide"
NAMES={"de":"Deutsch","fr":"Français","es":"Español"}
IMAGES={"/assets/toolya/home/moving.webp":("assets/toolya/home/moving.webp","image/webp"),"./musteretikett-qr.png":("umzugskisten/musteretikett-qr.png","image/png")}
ATTRS={"aria-label","alt","title"}
# Explicit page profiles, checked against the existing public route registry.
# New pages remain mixed-language review previews where a sensitive block is
# retained in German. Never send that block or its fragments to the model.
PAGE="moving-boxes"
PROFILES={
    "moving-boxes":("umzugskisten/index.html",{
        "/assets/toolya/home/moving.webp":("assets/toolya/home/moving.webp","image/webp"),
        "./musteretikett-qr.png":("umzugskisten/musteretikett-qr.png","image/png")}),
    "plant-care":("pflanzenpflege/index.html",{
        "/assets/toolya/home/plants.webp":("assets/toolya/home/plants.webp","image/webp")}),
    "lent-items":("verliehene-dinge/index.html",{
        "/assets/toolya/home/verliehene-dinge.webp":("assets/toolya/home/verliehene-dinge.webp","image/webp")}),
    "parking-spot":("parkplatz-merker/index.html",{
        "/assets/toolya/home/parkplatz-merker.webp":("assets/toolya/home/parkplatz-merker.webp","image/webp")}),
    "toolya-dashboard":("toolya-dashboard/index.html",{
        "./erinnerung-beispiel.webp":("toolya-dashboard/erinnerung-beispiel.webp","image/webp")}),
}
REVIEW_ATTR="data-translation-review-only"
SENSITIVE=re.compile(r"gesundheit|medikament|diagnos|tierarzt|nachlass|testament|erbe[nr]?\b|rechtlich|datenschutz|impressum|passwort|sicherheits|notfall|finanz|budget|haushaltsbuch|euro|kosten|zahlung|steuer|versicherung|tüv|fahrzeug|zähler|strom|gaszähler|allerg|rezept|temperatur|giftig|schädlich|ausgaben|einnahmen|beträge|betrag|kaution|schulden|geld|düng|dosier|konto|anmeld|anmelden|melde dich an|telefon|whatsapp|privat|zugriff|berechtig|authentifiz|GPS|koordinat|personenbezogen|haftung|garantie",re.I)
PARKING_REVIEW=re.compile(r"Parkzeit|Parkdauer|Parkscheib|Parkgebühr|Gebühr|Timer|Countdown|Benachrichtigung|Beschilderung|erlaubte|Standort|Position|Route|Gebühren|Parkzeit|Bargeld|Connect",re.I)
# Account/storage/notification behavior is specialist-review-only on this
# public guide, including whole sections and authored screenshot captions.
DASHBOARD_REVIEW=re.compile(r"browserprofil|browser|synchron|lokale einträge|lokal[en]? aufgaben|konto|anmeld|zugriff|berechtig|speicherung|gerät|push|e-mail|benachrichtig|nachricht|löschen|entfernen|fällig|zeitpunkt|gemeinsame einkaufsliste",re.I)
def configure_page(page):
    global PAGE,SOURCE,IMAGES
    if page not in PROFILES:raise ValueError("Unsupported guide profile")
    relative,images=PROFILES[page]
    registry=json.loads(REGISTRY.read_text(encoding="utf-8"))
    matches=[r for r in registry["marketingPages"] if r["key"]==page and r["de"]==relative]
    if len(matches)!=1:raise ValueError("Guide registry changed")
    source=(ROOT/relative).resolve()
    if not source.is_relative_to(ROOT) or not source.is_file():raise ValueError("Invalid guide source")
    PAGE,SOURCE,IMAGES=page,source,images
def review_only(node):
    return any(p.has_attr(REVIEW_ATTR) for p in [node,*node.parents] if getattr(p,"attrs",None) is not None)
def mark_review_only(soup):
    # Evaluate whole authored paragraphs/lists, not isolated label fragments.
    # Metadata and fixed navigation labels are also in scope. This is a
    # conservative exclusion, not proof that other text is safe or approved.
    selector="title,meta[name=description],meta[property='og:title'],meta[property='og:description'],main h1,main h2,main h3,main h4,main p,main li,main aside,main nav,header,footer,body > a"
    if PAGE=="toolya-dashboard":selector+=",main section#speicherung,main section#einkaufsliste,main section#beispiel,main details,main summary,main figure,main figcaption,main img"
    for node in soup.select(selector):
        if node.name is None or review_only(node):continue
        source=node.get("content","") if node.name=="meta" else node.get_text(" ",strip=True)
        attrs=" ".join(str(n.get(a,"")) for n in [node,*node.find_all(True)] for a in ATTRS)
        dashboard_hold=PAGE=="toolya-dashboard" and (node.name in {"details","figure","img"} or node.get("id") in {"speicherung","einkaufsliste","beispiel"} or DASHBOARD_REVIEW.search(source+" "+attrs))
        if node.name=="footer" or node.name=="aside" or SENSITIVE.search(source+" "+attrs) or (PAGE=="parking-spot" and PARKING_REVIEW.search(source+" "+attrs)) or dashboard_hold:
            node[REVIEW_ATTR]="specialist-review";node["lang"]="de"
def review_evidence(soup):
    return [{"tag":n.name,"source":n.get("content","") if n.name=="meta" else n.get_text(" ",strip=True),"reason":"specialist-review"} for n in soup.select("["+REVIEW_ATTR+"]")]

def prepare(raw):
    soup=BeautifulSoup(raw,"html.parser")
    for node in list(soup.find_all(True)):
        if node.name is None:continue
        if blocked(node) or node.name in {"script","link","iframe","base","object","embed"}:node.decompose()
    for node in soup.select("meta"):
        if node.get("name") not in {"viewport","description"} and not node.has_attr("charset") and node.get("property") not in {"og:title","og:description"}:node.decompose()
    for node in soup.find_all(True):
        for attr in list(node.attrs):
            if attr.startswith("on") or attr in {"style","srcset","action","formaction","ping","data-set-locale"}:del node[attr]
    for node in soup.select("a[href]"):
        href=node["href"]
        if not re.fullmatch(r"#[a-zA-Z0-9_-]+",href):
            node.name="span";node.attrs.pop("href",None);node.attrs.pop("download",None)
            if node.get("lang") and PAGE=="moving-boxes":node.attrs.pop("lang",None)
    for node in soup.select("img"):
        # Only the two explicitly allowed repository-owned images survive.
        if node.get("src") not in IMAGES:node.decompose()
        elif PAGE=="toolya-dashboard":node["loading"]="eager"
    for node in soup.select("[hreflang]"):
        node.attrs.pop("hreflang",None)
    if PAGE!="moving-boxes":mark_review_only(soup)
    return soup
def slots(soup):
    rows=[]
    def add(source,node,attr=None,fragment=False):
        source=source.strip()
        if not source or not re.search(r"[A-Za-zÄÖÜäöüß]",source) or source in {"Toolya","English","Deutsch","Français","Español"}:return
        if len(source)>1000:raise ValueError("Text slot exceeds bound")
        rows.append((source,node,attr,fragment))
    for node in soup.find_all(string=True):
        if isinstance(node,Comment) or not isinstance(node,NavigableString):continue
        parent=node.parent
        if parent.name in {"title"} or any(p.name=="body" for p in node.parents):
            if any(blocked(p) or p.get("lang") in {"en","fr","es"} or p.has_attr(REVIEW_ATTR) for p in node.parents if getattr(p,"attrs",None) is not None):continue
            add(str(node),node,fragment=bool(parent.find(True) or parent.name in {"strong","b","em","span","a"}))
    for node in soup.select("meta[name=description],meta[property='og:title'],meta[property='og:description']"):
        if not review_only(node):add(node.get("content",""),node,"content")
    for node in soup.select("body *"):
        if any(blocked(p) or p.has_attr(REVIEW_ATTR) or p.get("lang") in {"en","fr","es"} for p in [node,*node.parents] if getattr(p,"attrs",None) is not None):continue
        for attr in ATTRS:
            if node.has_attr(attr):add(node[attr],node,attr)
    return rows
def render(raw,lang,values):
    soup=prepare(raw);rows=slots(soup);missing=[];count=0
    for source,node,attr,fragment in rows:
        value=values.get(digest(source))
        if value is None:
            missing.append(source)
            if attr is None and node.parent.name!="title":
                span=soup.new_tag("span",lang="de");span.string=str(node);node.replace_with(span)
            continue
        value=validate(source,value)
        if attr:node[attr]=value
        else:
            rawtext=str(node)
            translated=re.match(r"^\s*",rawtext).group()+value+re.search(r"\s*$",rawtext).group()
            if PAGE!="moving-boxes" and node.parent.name!="title":
                span=soup.new_tag("span",lang=lang);span.string=translated;node.replace_with(span)
            else:node.replace_with(translated)
        count+=1
    for node in soup.select("img[src]"):
        rel,mime=IMAGES[node["src"]];raw_image=(ROOT/rel).read_bytes()
        if len(raw_image)>1_000_000:raise ValueError("Image exceeds preview bound")
        node["src"]="data:"+mime+";base64,"+base64.b64encode(raw_image).decode("ascii")
    # Mixed-language drafts are explicitly labelled, never released.
    soup.html["lang"]=lang if not missing and not soup.select_one("["+REVIEW_ATTR+"]") else "de"
    soup.html["dir"]="ltr"
    meta=soup.new_tag("meta",attrs={"name":"robots","content":"noindex,nofollow"});soup.head.append(meta)
    meta=soup.new_tag("meta",attrs={"http-equiv":"Content-Security-Policy","content":"default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"});soup.head.append(meta)
    css=CSS.read_text(encoding="utf-8")
    if re.search(r"</style|@import|url\s*\(",css,re.I):raise ValueError("unsafe CSS")
    style=soup.new_tag("style");style.string=css+"\nheader nav a{min-height:44px;display:inline-flex;align-items:center}";soup.head.append(style)
    banner=soup.new_tag("p",attrs={"lang":"de","role":"note"});banner.string="Unveröffentlichte maschinelle Vorschau · keine aktiven Konto-/Downloadlinks · fachliche Prüfung erforderlich"
    soup.body.insert(0,banner)
    nav=soup.new_tag("nav",attrs={"aria-label":"Language / Sprache"})
    for l,name in NAMES.items():
        a=soup.new_tag("a",href=l+".html",lang=l);a.string=name
        if l==lang:a["aria-current"]="page"
        nav.append(a)
    soup.body.insert(1,nav)
    return str(soup),count,missing
def run():
    raw=SOURCE.read_text(encoding="utf-8");rows=slots(prepare(raw));unique={digest(s):s for s,*_ in rows}
    if not unique or len(unique)>150:raise ValueError("Full guide candidate bound exceeded")
    import torch
    from transformers import M2M100Tokenizer,M2M100ForConditionalGeneration
    torch.set_num_threads(4)
    t=time.monotonic();tok=M2M100Tokenizer.from_pretrained(MODEL,revision=REVISION,src_lang="de",trust_remote_code=False)
    mod=M2M100ForConditionalGeneration.from_pretrained(MODEL,revision=REVISION,trust_remote_code=False,weights_only=True).eval()
    memory=Memory(ROOT/"test-results/full-guide-cache/memory.json")
    OUT.mkdir(parents=True,exist_ok=True)
    report={"model":MODEL,"revision":REVISION,"source_sha256":digest(raw),"unique_slots":len(unique),"occurrences":len(rows),"fragmented_occurrences":sum(r[3] for r in rows),"model_load_seconds":round(time.monotonic()-t,3),"release_approved":False,"languages":{}}
    # Translate in small batches to bound memory, preserving text slots and input order.
    for lang in ("fr","es"):
        start=time.monotonic();values={};invalid=[];pending=[]
        from quality import key
        for i,s in unique.items():
            prompt=CLARIFY.get(s,s);method="full-guide-v1:"+digest(prompt)
            k=key(REVISION,s,lang,method)
            if k in memory.data:
                try:values[i]=validate(s,memory.data[k]);memory.hits+=1;continue
                except ValueError:pass
            pending.append((i,s,prompt,k))
        for n in range(0,len(pending),4):
            chunk=pending[n:n+4]
            batch=tok([r[2] for r in chunk],return_tensors="pt",padding=True,truncation=False)
            if batch.input_ids.shape[1]>384:raise ValueError("input token bound")
            with torch.inference_mode():
                out=mod.generate(**batch,forced_bos_token_id=tok.get_lang_id(lang),num_beams=3,max_new_tokens=384)
            for (i,s,prompt,k),v in zip(chunk,tok.batch_decode(out,skip_special_tokens=True),strict=True):
                try:
                    v=validate(s,v)
                    if v==s:raise ValueError("Untranslated output")
                    values[i]=v;memory.data[k]=v;memory.misses+=1
                except ValueError as e:invalid.append({"source":s,"candidate":v,"reason":str(e)})
            memory.save()
        page,count,missing=render(raw,lang,values)
        (OUT/f"{lang}.html").write_text(page,encoding="utf-8")
        report["languages"][lang]={"seconds":round(time.monotonic()-start,3),"translated_occurrences":count,"missing":missing,"invalid":invalid,"samples":[{"source":s,"output":values.get(i)} for i,s in unique.items()]}
    original,_,_=render(raw,"de",unique);(OUT/"de.html").write_text(original,encoding="utf-8")
    report["cache"]={"hits":memory.hits,"misses":memory.misses}
    (OUT/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps({**report,"languages":{k:{a:b for a,b in v.items() if a!="samples"} for k,v in report["languages"].items()}},ensure_ascii=False,indent=2))
def self_test():
    sample='<html lang="de"><head><title>Testseite</title><meta name="description" content="Beschreibung"></head><body><main><h1>Titel</h1><p>Hallo <strong>Toolya</strong> Welt</p><p data-private>PRIVATE</p><a href="/tools/x/">Öffnen</a><nav aria-label="Inhalt"><a href="#x">Abschnitt</a></nav><script>PRIVATE</script></main></body></html>'
    rows=slots(prepare(sample));assert "PRIVATE" not in [r[0] for r in rows]
    values={digest(s):s for s,*_ in rows};page,count,missing=render(sample,"fr",values)
    soup=BeautifulSoup(page,"html.parser")
    assert count==len(rows) and not missing and soup.select_one("strong").text=="Toolya"
    assert soup.select_one("meta[name=description]")["content"]=="Beschreibung"
    assert "PRIVATE" not in page and not soup.select("script,a[href^='/tools/']")
    assert soup.select_one("nav[aria-label=Inhalt] a")["href"]=="#x"
    assert soup.select_one("meta[name=robots]")["content"]=="noindex,nofollow"
    print("PASS whole-guide slots, markup, metadata, accessibility, private subtree exclusion, inert external links")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--self-test",action="store_true");a=p.parse_args()
    self_test() if a.self_test else run()
