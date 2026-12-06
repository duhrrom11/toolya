"""Candidate comparison and incremental public-copy translation memory.
Round-trip similarity is an advisory signal, not semantic approval.
No user data, network inference, or production writes.
"""
import hashlib, json, re
from pathlib import Path

VERSION = "m2m100-quality-v1"
# Clarify German UI idioms before inference. No target-language translations.
# Only exact, repository-owned source phrases; the original page stays unchanged.
CLARIFY = {
    "Pflanzenpflege-App mit Gießplan für Zimmerpflanzen": "App zur Pflege von Zimmerpflanzen mit einem Zeitplan für das Bewässern der Pflanzen.",
    "Verliehene Gegenstände verwalten und Rückgaben verfolgen": "Verwalte Gegenstände, die du anderen Personen vorübergehend geliehen hast, und verfolge ihre Rückgabe.",
    "Umzugskisten organisieren und beschriften": "Organisiere und beschrifte Kartons für den Wohnungsumzug.",
    "Parkplatz speichern und dein Auto wiederfinden": "Speichere den Standort deines geparkten Autos und finde es wieder.",
    "Parkplatz eintragen": "Erfasse den Standort deines geparkten Autos.",
    "Parkzeit im Blick behalten": "Überwache die verbleibende Parkzeit.",
    "Gespeicherten Parkplatz aufrufen": "Öffne den gespeicherten Eintrag für den Standort deines Autos.",
}
def key(revision, source, lang, method):
    return hashlib.sha256(json.dumps([VERSION,revision,source,lang,method],ensure_ascii=False).encode()).hexdigest()

class Memory:
    def __init__(self,path):
        self.path=Path(path);self.data={};self.hits=0;self.misses=0
        if self.path.is_file():
            if self.path.stat().st_size>4_000_000: raise ValueError("Cache exceeds pilot bound")
            raw=json.loads(self.path.read_text(encoding="utf-8"))
            if not isinstance(raw,dict): raise ValueError("Invalid cache")
            self.data=raw
    def resolve(self,revision,source,lang,method,generate,validate):
        k=key(revision,source,lang,method)
        if k in self.data:
            value=validate(source,self.data[k]);self.hits+=1;return value
        value=validate(source,generate());self.data[k]=value;self.misses+=1;return value
    def save(self):
        self.path.parent.mkdir(parents=True,exist_ok=True)
        tmp=self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.data,ensure_ascii=False,sort_keys=True),encoding="utf-8")
        tmp.replace(self.path)

def script_ok(lang,text):
    if lang=="ar": return bool(re.search(r"[\u0600-\u06ff]",text))
    if lang=="ja": return bool(re.search(r"[\u3040-\u30ff\u3400-\u9fff]",text))
    return True

def choose(source,lang,direct,clarified,back_direct,back_clarified,score):
    """Compare candidates; low similarity flags review. Never grants release."""
    candidates=[]
    for method,output,back in (("direct",direct,back_direct),("clarified",clarified,back_clarified)):
        if output is not None and script_ok(lang,output):
            candidates.append({"method":method,"output":output,"back_translation":back,"roundtrip_chrf":round(score(back,source),2)})
    if not candidates: raise ValueError("No valid candidate")
    selected=max(candidates,key=lambda x:x["roundtrip_chrf"])
    return {"selected":selected,"candidates":candidates,"needs_review":True,"low_similarity":selected["roundtrip_chrf"]<45}
def self_test():
    from tempfile import TemporaryDirectory
    with TemporaryDirectory() as d:
        path=Path(d)/"cache.json";m=Memory(path)
        v=lambda s,t:t if isinstance(t,str) and t else (_ for _ in ()).throw(ValueError())
        assert m.resolve("rev","A","fr","direct",lambda:"B",v)=="B"
        m.save();m=Memory(path)
        assert m.resolve("rev","A","fr","direct",lambda: (_ for _ in ()).throw(AssertionError()),v)=="B"
        assert m.hits==1 and m.misses==0
        assert m.resolve("rev","Changed","fr","direct",lambda:"C",v)=="C"
        assert m.resolve("newrev","A","fr","direct",lambda:"D",v)=="D"
        assert m.misses==2
        assert key("rev","A","fr","direct")!=key("rev","A","fr","clarified")
    q=choose("A","fr","B","C","bad","A",lambda a,b:100 if a==b else 0)
    assert q["selected"]["method"]=="clarified" and q["needs_review"] and not q["low_similarity"]
    assert not script_ok("ar","English") and script_ok("ar","مرحبا")
    print("PASS translation memory, invalidation, candidate scoring and review gate")
if __name__=="__main__": self_test()
