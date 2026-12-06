"""Build an isolated copy using Toolya's original public guide layout.
No changes to existing routes; unreviewed content remains noindex.
"""
import json,html,re
from pathlib import Path
from bs4 import BeautifulSoup
from pilot import ROOT,SOURCE,OUT,LANGS,NAMES,extract,SELECTOR,validate
ALLOWED={"main","section","article","div","h1","h2","h3","h4","h5","h6","p","ol","ul","li","aside","strong","b","em","i","small","br","hr","nav","a","time","span","figure","figcaption","details","summary","dl","dt","dd","table","thead","tbody","tfoot","tr","th","td","sub","sup","blockquote"}
def safe_copy(node):
    from bs4 import NavigableString,Comment
    if isinstance(node,Comment): return ""
    if isinstance(node,NavigableString): return html.escape(str(node))
    if node.name not in ALLOWED: return ""
    attrs=[]
    for k in ("id","class","lang","datetime"):
        if k in node.attrs:
            v=node[k];v=" ".join(v) if isinstance(v,list) else str(v)
            attrs.append(f' {k}="{html.escape(v,quote=True)}"')
    if node.name=="a":
        href=node.get("href","")
        if re.fullmatch(r"#[a-zA-Z0-9_-]+",href):
            attrs.append(f' href="{href}"')
        else:
            return '<span lang="de">'+''.join(safe_copy(c) for c in node.children)+'</span>'
    if node.name in {"br","hr"}: return "<"+node.name+">"
    return "<"+node.name+"".join(attrs)+">"+"".join(safe_copy(c) for c in node.children)+"</"+node.name+">"
def build():
    report=json.loads((OUT/"report.json").read_text(encoding="utf-8"))
    raw=SOURCE.read_text(encoding="utf-8");rows=extract(raw)
    import hashlib
    if report["source_sha256"]!=hashlib.sha256(SOURCE.read_bytes()).hexdigest(): raise ValueError("Stale source")
    css=(ROOT/"parkplatz-merker/guide.css").read_text(encoding="utf-8")
    if re.search(r"</style|@import|url\s*\(",css,re.I):raise ValueError("External CSS or unsafe style")
    dest=OUT/"integrated";dest.mkdir(exist_ok=True)
    for lang in ("de",*LANGS):
        soup=BeautifulSoup(raw,"html.parser")
        mapping={r["text"]:r["text"] for r in rows}
        if lang!="de":
            result=report["languages"][lang]
            if result["invalid"]: raise ValueError("Failed locale "+lang)
            for item in result["samples"]:
                if item["source"] not in mapping:raise ValueError("Unknown source")
                mapping[item["source"]]=validate(item["source"],item["output"])
        main=soup.select_one("main")
        main["lang"]="de"
        for node in main.select(SELECTOR.removeprefix("main " ).replace(", main ",", ")):
            source=" ".join(node.get_text(" ",strip=True).split())
            if source not in mapping:continue
            node.clear();node.append(mapping[source]);node["lang"]=lang
            if lang=="ar": node["class"]=node.get("class",[])+["pilot-rtl"]
        links=" ".join(f'<a lang="{l}" href="{l}.html"'+(' aria-current="page"' if l==lang else '')+f'>{html.escape(NAMES[l])}</a>' for l in ("de",*LANGS))
        page=f'<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>Toolya – Übersetzungsvorschau</title><style>{css} .pilot-rtl{{direction:rtl;text-align:start}} header nav a{{display:inline-flex;min-height:44px;align-items:center}}</style></head><body><header><strong class="brand">Toolya · Pilot</strong><nav aria-label="Sprache">{links}</nav><p>Unveröffentlichte maschinelle Teilübersetzung. Ungeprüfte Inhalte bleiben deutsch. Kontofunktionen deaktiviert.</p></header>{safe_copy(main)}</body></html>'
        (dest/f"{lang}.html").write_text(page,encoding="utf-8")
    print("PASS generated original-layout partial public guide previews; no production writes")
if __name__=="__main__":build()
