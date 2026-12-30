"""Append the exact mailbox-fixed p2 package to a verified existing Pages tree.

The old build is preserved; the archived previous publication is used only as
an immutable equality witness. No deploy or Git writes in this script.
"""
import argparse, hashlib, io, json, re, shutil, stat, tarfile, tempfile, time, zipfile
from pathlib import Path, PurePosixPath
from urllib.parse import quote
from urllib.request import Request, urlopen

SOURCE="e236d8910f7add1a567873c7519e1761fbb806e1"
ARTIFACT=18269481375
ZIP_SHA="3a9c3752af1cbe1db3d107c224380a568b7b8ef4bb4eeb446db30cf716f26775"
STAGE_SHA="1cb4314be7f091ad658960cc588767c8eee1dae012fd5746e4f351ef96a7f7f4"
BUILD="f532fd876d1d23658922a74f9abc3079cc3752970fa211b396d8e3a02f9d113c"
ASSETS="31f50df742156a5fee6abba0dd72c001b62efa1cfdda3bcc34bb59b8025453e3"
WRAPPER_SHA="3bbdd1d531a3727e0d721b92515d35988fac1524b93ffe73cb3e53866a6dda8e"
PROVENANCE_SHA="47d48c027dee23ad5fb31d0705b7ce7bc585ba8e183a124fcd581ed2f93abbfb"
TARGET="test/?measure=1"
DIAGNOSTIC="test/?retain-avatar-damage&printer-changed-damage&measure=1"
sha=lambda d:hashlib.sha256(d).hexdigest()

def stage_exact(archive, site):
    assert sha(archive.read_bytes())==ZIP_SHA
    with zipfile.ZipFile(archive) as z:
        p=json.loads(z.read("provenance.json"))
        assert p["fixedSource"]==SOURCE and p["fixedStage"]==STAGE_SHA
        assert p["fixedBuild"]==BUILD and p["assetSet"]==ASSETS
        raw=z.read("fixed/stage.sha256");assert sha(raw)==STAGE_SHA
        files={}
        for line in raw.decode().splitlines():
            h,n=line.split("  ",1);path=PurePosixPath(n)
            assert path.as_posix()==n and path.parts[0]=="stage" and len(path.parts)>1 and all(x not in ("",".","..") for x in path.parts)
            safe(n);assert n not in files and re.fullmatch("[a-f0-9]{64}",h);files[n]=h
        names=z.namelist();assert len(names)==len(set(names))
        assert len(files)==len({n.casefold() for n in files})==82 and {n for n in names if n.startswith("fixed/stage/") and not n.endswith("/")}=={"fixed/"+n for n in files}
        for n,h in files.items():
            e=z.getinfo("fixed/"+n);assert not stat.S_ISLNK(e.external_attr>>16)
            b=z.read(e);assert sha(b)==h,n
            dest=site/"p2"/Path(n).relative_to("stage");dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(b)
        q={**p,"candidateSource":SOURCE,"candidateStageSha":STAGE_SHA,"profileBuildSha256":BUILD,"profileAssetsSha256":ASSETS,
           "mailboxRaceEvidenceRun":52819644132,"mailboxRaceEvidenceArtifact":18268018912,"artifactId":ARTIFACT,"artifactZipSha256":ZIP_SHA,"candidateStageFileCount":82,
           "path":"/Site/p2/","resolvedPath":"/Site/p2/"+TARGET,"testOnly":True,"releaseGatePass":False,"strictVisualQualified":False,"physicalDeviceVerified":False,
           "existingPagesArtifactId":18256346203,"existingPagesZipSha256":"3f03dbd988cf49a4b2dbe7bbb7d561f2b218f7e71ae779a023e8c980fcb025fd",
           "existingPagesInventorySHA256":"cd791bad76bcf9c69063a107db4145c2f10de3b140d192ad0a5c3da965e15bce","existingFileCount":1932,
           "enabledByDefault":[],"defaultQuery":"measure=1","diagnosticPath":"/Site/p2/"+DIAGNOSTIC,
           "notes":["Exact hosted e236d891 test stage with native mailbox state race fix; no windmill, portal, font or unrelated patch.","Measurement only by default; damage experiments remain explicitly opt-in for a separately requested diagnostic.","Not a qualified release; strict timing/visual gates remain unresolved."]}
        target=TARGET.replace("&","&amp;")
        html='<!doctype html>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="robots" content="noindex">\n<title>Personal Realm test</title>\n<meta http-equiv="refresh" content="0;url='+target+'">\n<a href="'+target+'">Open the current performance test</a>\n'
        payload=html.encode();prov=(json.dumps(q,indent=2)+"\n").encode()
        assert sha(payload)==WRAPPER_SHA and sha(prov)==PROVENANCE_SHA
        (site/"p2/index.html").write_bytes(payload);(site/"p2/provenance.json").write_bytes(prov);(site/"p2/stage.sha256").write_bytes(raw)
        inventory={f.relative_to(site).as_posix():sha(f.read_bytes()) for f in site.rglob("*") if f.is_file()}
        assert inventory=={"p2/"+n.removeprefix("stage/"):h for n,h in files.items()}|{"p2/index.html":WRAPPER_SHA,"p2/provenance.json":PROVENANCE_SHA,"p2/stage.sha256":STAGE_SHA}
        return q,inventory

OLD_SHA="3f03dbd988cf49a4b2dbe7bbb7d561f2b218f7e71ae779a023e8c980fcb025fd"
OLD_MANIFEST_SHA="cd791bad76bcf9c69063a107db4145c2f10de3b140d192ad0a5c3da965e15bce"
OLD_MAIN="9f644424c0b9eb808108376a682eab714af4a4ff"
OLD_RUN=52785886557
OLD_ARTIFACT=18256346203
PACKAGE_SHA="40cf753cac10340c19202969ae5744453456bc5d90e53d57516d613f0937f4e3"
def safe(name):
    path=PurePosixPath(name)
    assert path.as_posix()==name and not path.is_absolute() and path.parts and all(x not in ("",".","..") for x in path.parts)
    assert not any(c in name for c in ("\\",":","\n","\r","\x00"))
    return path
def inventory(root):
    files={}
    for p in root.rglob("*"):
        assert not p.is_symlink(),p
        if p.is_file():
            name=p.relative_to(root).as_posix();safe(name);files[name]=sha(p.read_bytes())
    assert len(files)==len({n.casefold() for n in files})
    return files
def archive_inventory(old,simulate=None):
    assert sha(old.read_bytes())==OLD_SHA
    files={}
    with zipfile.ZipFile(old) as z:
        assert z.namelist()==["artifact.tar"]
        with tarfile.open(fileobj=io.BytesIO(z.read("artifact.tar")),mode="r:") as t:
            seen=set()
            for m in t:
                if m.name==".": assert m.isdir();continue
                name=m.name.removeprefix("./")
                safe(name)
                assert name not in seen,name;seen.add(name)
                if m.isdir():continue
                assert m.isfile() and not m.issym() and not m.islnk(),name
                b=t.extractfile(m).read()
                assert len(b)==m.size
                files[name]=sha(b)
                if simulate is not None:
                    f=simulate/name;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b)
    assert len(files)==1932 and len(files)==len({n.casefold() for n in files})
    old_inv={"mainHead":OLD_MAIN,"runId":OLD_RUN,"artifactId":OLD_ARTIFACT,"zipSha256":OLD_SHA,"files":dict(sorted(files.items()))}
    assert sha((json.dumps(old_inv,indent=2)+"\n").encode())==OLD_MANIFEST_SHA
    # Explicit legacy paths, retained exactly by manifest equality.
    assert {"index.html","build-info.json","test/index.html","next/index.html","preview/index.html","preview/test/world.js","static/profile/index.html"}<=files.keys()
    assert not any(x.startswith("p2/") for x in files)
    return files
def verify_package(package,expected):
    assert sha(package.read_bytes())==PACKAGE_SHA
    with zipfile.ZipFile(package) as z:
        assert len(z.namelist())==len(set(z.namelist()))==85
        actual={}
        for info in z.infolist():
            safe(info.filename)
            assert not info.is_dir() and not stat.S_ISLNK(info.external_attr>>16)
            actual[info.filename]=sha(z.read(info))
    assert actual==expected
def append(old,fixed,root,output,*,simulate=False,package=None):
    if simulate:
        assert not root.exists();root.mkdir(parents=True)
    else:assert root.is_dir()
    before=archive_inventory(old,root if simulate else None)
    assert inventory(root)==before,"Generated site differs from last exact Pages publication; STOP"
    assert not (root/"p2").exists()
    with tempfile.TemporaryDirectory() as tmp:
        stage=Path(tmp)
        p,added=stage_exact(fixed,stage)
        assert len(added)==85 and all(n.startswith("p2/") for n in added)
        if package is not None:verify_package(package,added)
        shutil.copytree(stage/"p2",root/"p2")
    after=inventory(root)
    assert len(after)==2017 and after==before|added
    assert (root/"test/index.html").read_text().find("../next/")>=0
    assert 'test/?measure=1' in (root/"preview/index.html").read_text()
    assert (root/"p2/index.html").read_text().count('test/?measure=1')==2
    assert sha((root/"p2/test/world.js").read_bytes())==BUILD
    out={"testOnly":True,"releaseGatePass":False,"physicalDeviceVerified":False,"previousArtifact":OLD_ARTIFACT,"candidateArtifact":ARTIFACT,"oldInventorySHA256":OLD_MANIFEST_SHA,"profileBuildSha256":BUILD,"profileAssetsSha256":ASSETS,"verifiedLibraryZipSHA256":PACKAGE_SHA,"libraryZipVerifiedLocally":package is not None,"oldCount":len(before),"addedCount":len(added),"totalCount":len(after),"old":dict(sorted(before.items())),"added":dict(sorted(added.items()))}
    output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(out,indent=2)+"\n")
    print("Exact prior1932 + 85 p2 paths = 2017; all old bytes unchanged, test only.")
def smoke(root):
    # Real HTTP nested subpath boot before publishing; no legacy rerender here.
    from functools import partial
    from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
    from threading import Thread
    from playwright.sync_api import sync_playwright
    from urllib.parse import urlsplit
    class Handler(SimpleHTTPRequestHandler):
        protocol_version="HTTP/1.1"
        def log_message(self,*args):pass
    class Server(ThreadingHTTPServer):
        request_queue_size=128
        daemon_threads=True
    # Serve as /Site/ exactly, leaving original inventory untouched.
    with tempfile.TemporaryDirectory() as tmp:
        base=Path(tmp)
        (base/"Site").symlink_to(root.resolve(),target_is_directory=True)
        server=Server(("127.0.0.1",0),partial(Handler,directory=base))
        Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser=pw.chromium.launch()
                page=browser.new_page(viewport={"width":1536,"height":791},device_scale_factor=2.5)
                errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
                page.on("response",lambda r:errors.append(str(r.status)+" "+r.url) if r.status>=400 and not r.url.endswith("favicon.ico") else None)
                page.goto(f"http://127.0.0.1:{server.server_port}/Site/p2/",wait_until="domcontentloaded")
                page.wait_for_url("**/Site/p2/test/?measure=1",timeout=30000)
                page.wait_for_function("document.querySelector('canvas[data-ready]')&&window.world?.frames>=2",timeout=90000)
                assert page.locator("meta[name=realm-build]").get_attribute("content")==BUILD
                assert page.locator("meta[name=realm-asset-set]").get_attribute("content")==ASSETS
                assert page.locator("canvas").count()==1 and page.locator("#realm-performance").count()==1
                before=page.evaluate("world.moves");page.mouse.move(700,400);page.wait_for_function("n=>world.moves>n",arg=before)
                assert urlsplit(page.url).query=="measure=1" and not errors,errors
                browser.close()
        finally:server.shutdown();server.server_close()
def postverify(manifest,url):
    assert url=="https://nate27624.github.io/Site/"
    p=json.loads(manifest.read_text())
    assert p["oldCount"]==1932 and p["addedCount"]==85 and p["totalCount"]==2017
    selected=["index.html","build-info.json","test/index.html","next/index.html","preview/index.html","preview/test/world.js","static/profile/index.html"]
    expected=p["added"]|{n:p["old"][n] for n in selected}
    pending=dict(expected)
    deadline=time.monotonic()+180
    while pending and time.monotonic()<deadline:
        for n,h in list(pending.items()):
            try:
                req=Request(url+quote(n,safe="/")+"?p2_verify="+BUILD[:12],headers={"Accept-Encoding":"identity","Cache-Control":"no-cache","User-Agent":"Site-p2-byte-check"})
                with urlopen(req,timeout=15) as r:actual=sha(r.read())
                if actual==h:del pending[n]
            except OSError:pass
        if pending:time.sleep(5)
    assert not pending,{"postpublishHashesMissingOrDifferent":list(pending)}
    print("Postpublish verified",len(expected),"HTTP byte hashes, not FPS or release qualification.")
if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__);sub=ap.add_subparsers(dest="mode",required=True)
    a=sub.add_parser("append");a.add_argument("old",type=Path);a.add_argument("fixed",type=Path);a.add_argument("root",type=Path);a.add_argument("output",type=Path);a.add_argument("--simulate",action="store_true");a.add_argument("--package",type=Path)
    a=sub.add_parser("smoke");a.add_argument("root",type=Path)
    a=sub.add_parser("postverify");a.add_argument("manifest",type=Path);a.add_argument("url")
    v=ap.parse_args()
    if v.mode=="append":append(v.old,v.fixed,v.root,v.output,simulate=v.simulate,package=v.package)
    elif v.mode=="smoke":smoke(v.root)
    else:postverify(v.manifest,v.url)
