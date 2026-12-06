"""Read-only inventory of static public Toolya copy for incremental translation.
Uses the existing i18n page registry; never reads authenticated routes or live DOM.
Candidates are NOT approved translations. Sensitive surfaces remain out of scope.
"""
import argparse, hashlib, json, re
from pathlib import Path
from bs4 import BeautifulSoup
ROOT=Path(__file__).resolve().parents[2]
REGISTRY=ROOT/"docs/i18n/quality-config.json"
OUT=ROOT/"test-results/translation-inventory"
# Public informational candidates only; health, estate, legal and privacy require separate expert review.
# Financial and technical guide text is candidate-only, never auto-approved.
ELIGIBLE=frozenset({"home","moving-boxes","roommate-organizer","plant-care","cake-pan-calculator","vehicle-costs","household-budget","parking-spot","lent-items","meter-readings","publish-amazon-wishlist","toolya-dashboard"})
BLOCKED={"script","style","noscript","form","input","textarea","select","button","iframe","template","object","embed","output","pre","code"}
TAGS={"h1","h2","h3","h4","p","li"}
def digest(value):return hashlib.sha256(value.encode("utf-8")).hexdigest()
def blocked(node):
    return node.name in BLOCKED or node.get("translate")=="no" or node.has_attr("data-private") or node.has_attr("contenteditable") or node.has_attr("hidden") or node.get("aria-hidden")=="true" or node.has_attr("data-user-content") or node.get("role") in {"status","alert","log","timer"} or node.has_attr("aria-live") or "hidden" in node.get("class",[])
def extract(raw):
    soup=BeautifulSoup(raw,"html.parser")
    result=[]
    for node in soup.select("main h1,main h2,main h3,main h4,main p,main li"):
        if any(blocked(n) for n in [node,*node.parents] if getattr(n,"attrs",None) is not None):continue
        if any(blocked(n) or n.name in TAGS for n in node.find_all(True)):continue
        value=" ".join(node.get_text(" ",strip=True).split())
        if not value or len(value)>1000 or not re.search(r"[A-Za-zÄÖÜäöüß]",value):continue
        if value in ("Toolya","Amazon"):continue
        # Mixed markup requires a separate renderer; flag rather than destructively flatten.
        markup=bool(node.find(True))
        result.append({"id":digest(value),"tag":node.name,"source":value,"mixed_markup":markup})
    return result
def inventory():
    reg=json.loads(REGISTRY.read_text(encoding="utf-8"))
    pages=[];unique={}
    for entry in reg["marketingPages"]:
        key=entry["key"];relative=entry["de"]
        if key not in ELIGIBLE:
            pages.append({"key":key,"status":"excluded","reason":"health, estate, legal or privacy; specialist review required"});continue
        # Fixed registry plus explicit key/path constraints: no filesystem glob or private routes.
        if not re.fullmatch(r"(?:[a-z0-9-]+/)?index\.html",relative):raise ValueError("Unexpected source path")
        p=(ROOT/relative).resolve()
        if not p.is_relative_to(ROOT) or not p.is_file():raise ValueError("Missing or unsafe source")
        raw=p.read_text(encoding="utf-8");rows=extract(raw)
        if not rows or len(rows)>500:raise ValueError("Unexpected candidate count for "+key)
        for row in rows:
            unique.setdefault(row["id"],row["source"])
        pages.append({"key":key,"path":relative,"status":"candidate-only","source_sha256":digest(raw),"segments":len(rows),"plain_segments":sum(not r["mixed_markup"] for r in rows),"mixed_markup_segments":sum(r["mixed_markup"] for r in rows),"rows":rows})
    report={"schema":1,"scope":"static public candidate inventory, no release approval","pages":pages,"candidate_occurrences":sum(p.get("segments",0) for p in pages),"unique_segments":len(unique),"unique_characters":sum(map(len,unique.values()))}
    OUT.mkdir(parents=True,exist_ok=True)
    (OUT/"inventory.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps({**report,"pages":[{k:v for k,v in p.items() if k!="rows"} for p in pages]},ensure_ascii=False,indent=2))
def self_test():
    sample='<main><h1>Öffentlicher Titel</h1><p>Hallo <strong>Toolya</strong></p><p data-private>SECRET</p><div translate="no"><p>SECRET</p></div><p><input value="SECRET"></p><form><p>SECRET</p></form><p hidden>SECRET</p><p contenteditable>SECRET</p><p role="status">SECRET</p><p aria-live="polite">SECRET</p><p class="hidden">SECRET</p><p>Öffentlicher Titel</p></main><p>SECRET</p>'
    rows=extract(sample)
    assert [r["source"] for r in rows]==["Öffentlicher Titel","Hallo Toolya","Öffentlicher Titel"]
    assert rows[0]["id"]==rows[2]["id"] and rows[1]["mixed_markup"] and not rows[0]["mixed_markup"]
    assert "SECRET" not in json.dumps(rows)
    print("PASS read-only scope, stable keys, mixed-markup flag and private exclusion")
if __name__=="__main__":
    parser=argparse.ArgumentParser();parser.add_argument("--self-test",action="store_true");args=parser.parse_args()
    self_test() if args.self_test else inventory()
