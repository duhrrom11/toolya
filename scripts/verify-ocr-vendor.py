#!/usr/bin/env python3
"""Verify exact vendored OCR bytes, or retrieve only the pinned public package members.
No npm install, lifecycle scripts, tar extraction, executable dependency loading, or secrets.
"""
import argparse
import base64
import hashlib
import io
import json
import re
import subprocess
from pathlib import Path, PurePosixPath
import tarfile
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
VENDOR = ROOT / "assets/vendor/ocr-5.1.1-models-1.0.0"
MANIFEST = json.loads((VENDOR / "manifest.json").read_text(encoding="utf-8"))
MAX_PACKAGE_BYTES = 100 * 1024 * 1024

def require(condition, message):
    if not condition:
        raise RuntimeError(message)

def local_path(relative):
    p = PurePosixPath(relative)
    require(not p.is_absolute() and ".." not in p.parts, "Invalid manifest path")
    target = VENDOR.joinpath(*p.parts)
    require(target.resolve().is_relative_to(VENDOR.resolve()), "Manifest path escapes vendor directory")
    return target

def verify(data, item):
    require(len(data) == item["bytes"], f"Wrong size: {item['path']}")
    require(hashlib.sha256(data).hexdigest() == item["sha256"], f"Wrong SHA256: {item['path']}")

def get_package(package):
    url = package["url"]
    u = urllib.parse.urlsplit(url)
    require(u.scheme == "https" and u.hostname == "registry.npmjs.org" and not u.username and not u.password, "Unexpected package registry")
    request = urllib.request.Request(url, headers={"User-Agent": "Toolya-ocr-provenance/1"})
    with urllib.request.urlopen(request, timeout=60) as response:
        require(response.geturl() == url, "Unexpected registry redirect")
        data = response.read(MAX_PACKAGE_BYTES + 1)
    require(len(data) <= MAX_PACKAGE_BYTES, "Package exceeds size limit")
    integrity = "sha512-" + base64.b64encode(hashlib.sha512(data).digest()).decode("ascii")
    require(integrity == package["integrity"], f"Package integrity mismatch: {package['name']}")
    return data

def verify_all(fetch=False, materialize=False):
    require(MANIFEST["schema"] == 1, "Unsupported manifest schema")
    seen = set()
    for package in MANIFEST["packages"]:
        source = None
        if fetch:
            source = tarfile.open(fileobj=io.BytesIO(get_package(package)), mode="r:gz")
        try:
            if source:
                meta = json.load(source.extractfile("package/package.json"))
                require(meta["name"] == package["name"] and meta["version"] == package["version"], "Wrong package identity")
            for item in package["files"]:
                target = local_path(item["path"])
                require(item["path"] not in seen, "Duplicate file in manifest")
                seen.add(item["path"])
                if source:
                    member = source.getmember(item["member"])
                    require(member.isfile() and member.size == item["bytes"], "Unexpected tar member")
                    data = source.extractfile(member).read()
                    verify(data, item)
                    if materialize:
                        target.parent.mkdir(parents=True, exist_ok=True)
                        require(not target.exists(), f"Refusing to overwrite: {target}")
                        target.write_bytes(data)
                    else:
                        require(target.read_bytes() == data, f"Upstream bytes differ: {item['path']}")
                verify(target.read_bytes(), item)
                print("OCR_ASSET_VERIFIED", item["path"], item["bytes"], item["sha256"])
        finally:
            if source:
                source.close()
    expected_runtime = {"tesseract.min.js", "worker.min.js", "core/tesseract-core-lstm.wasm.js", "core/tesseract-core-simd-lstm.wasm.js", "lang/deu.traineddata.gz", "lang/eng.traineddata.gz"}
    require(expected_runtime <= seen, "Missing runtime files")
    actual_runtime = {p.relative_to(VENDOR).as_posix() for p in VENDOR.rglob("*") if p.is_file() and (p.suffix in {".js", ".wasm", ".gz"} )}
    require(actual_runtime == expected_runtime, "Unexpected executable or language data")
    if not materialize:
        for item in MANIFEST["sourceLicenses"]:
            data = local_path(item["path"]).read_bytes()
            git_blob = b"blob " + str(len(data)).encode("ascii") + b"\0" + data
            require(hashlib.sha1(git_blob).hexdigest() == item["gitBlobSha"], f"Model-source license changed: {item['path']}")
            print("OCR_LICENSE_VERIFIED", item["path"], item["gitBlobSha"])
        verify_runtime_sources()
    print("OCR_VENDOR_PASS", len(seen), "upstream" if fetch else "local")


def verify_runtime_sources():
    paths = subprocess.check_output(["git", "-C", str(ROOT), "ls-files", "-z"]).decode().split("\0")
    direct = re.compile(r'\b(?:window\.)?Tesseract\s*\.\s*(?:recognize|createWorker)\s*\(')
    external = re.compile(r'https?://[^\s"\'<>`]*(?:cdn\.jsdelivr\.net/npm/(?:tesseract\.js|@tesseract\.js-data)|unpkg\.com/(?:tesseract\.js|@tesseract\.js-data)|cdnjs\.cloudflare\.com/ajax/libs/tesseract|tessdata\.projectnaptha\.com)', re.I)
    violations = []
    for path in paths:
        if not path or path.startswith(("assets/vendor/", "assets/perf/", "tests/", "scripts/", "docs/", "supabase/", ".github/")):
            continue
        if Path(path).suffix not in {".js", ".mjs", ".cjs", ".html"}:
            continue
        content = (ROOT / path).read_text(encoding="utf-8")
        if external.search(content) or direct.search(content):
            violations.append(path)
    require(not violations, f"Uncontrolled OCR runtime references: {violations}")
    print("OCR_RUNTIME_REFERENCES_PASS")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--compare-upstream", action="store_true")
    mode.add_argument("--materialize", action="store_true")
    args = parser.parse_args()
    verify_all(fetch=args.compare_upstream or args.materialize, materialize=args.materialize)
