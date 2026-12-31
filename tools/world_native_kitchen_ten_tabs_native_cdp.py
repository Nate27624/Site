"""Hosted headed-Chrome native kitchen ten-tab lifecycle correctness diagnostic.

Never a physical FPS/performance, compositor, pixel-parity, or release gate.
The artifact is pinned, unpacked to temporary loopback-only storage, and (only
when the unchanged nonfixture raw hardware gate HOLDs) one exact entry anchor
is patched to permit *explicit software diagnostics*. Never publish this copy.
"""
import argparse
import base64
import os
import sys
import queue
import subprocess
import hashlib
import http.server
import json
import re
import stat
import tempfile
import threading
import time
import traceback
import zipfile
from pathlib import Path, PurePosixPath
from urllib.parse import urlencode, urlsplit

HEX64 = re.compile(r"^[a-f0-9]{64}$")
COMMIT = re.compile(r"^[a-f0-9]{40}$")
HOLD_RE = re.compile(r"HOLD: (?:no live WebGL2 context|GPU identity unavailable|software or virtual renderer:|unrecognized GPU:)")
GATE_RE = re.compile(rb'^([$A-Za-z_][$A-Za-z_0-9]*)=([$A-Za-z_][$A-Za-z_0-9]*)&&([$A-Za-z_][$A-Za-z_0-9]*)\.get\("correctnessOnly"\)==="1"$')
ZERO_BOOT = (
    "vendorImports", "fetches", "bodyReads", "digests", "decodeStarts",
    "rawPreflights", "rendererBuilds", "contextLosses", "contextRestores",
    "recoveryBuilds", "renderSubmissions", "fixtureSimulationSteps",
)
UNCHANGED_BUILD = (
    "vendorImports", "fetches", "bodyReads", "digests", "decodeStarts",
    "rawPreflights", "rendererBuilds", "contextLosses", "contextRestores",
    "recoveryBuilds", "fixtureSimulationSteps",
)
SCHED_IDLE = (
    "requested", "callbacks", "simulated", "submitted",
    "maxStepsPerCallback", "rejectedCallbacks", "hiddenCallbacks",
)
RAW_RESIDENT = ("uploads", "uploadedPixels", "allocatedPixels", "pages")
RAW_BACKING = ("backingWidth","backingHeight","drawingBufferWidth","drawingBufferHeight","backingResizes")
MAX_BACKING=(573,614)
MAX_NOMINAL_FRAMEBUFFER=MAX_BACKING[0]*MAX_BACKING[1]*4
RAW_IDLE = RAW_RESIDENT + RAW_BACKING + ("frames", "calls", "geometryBytes")
PROJECTION = (1.206186104263341, 1.2053364269141533, 198.94293793503476-455, 63.8828306264501-246)
POINTS = ((300,230),(340,270),(355,290),(360,320),(365,335),(360,340),(350,350),(355,335),(320,250),(300,230))
READY_SEAL = {"source":"c75cf3221d10c9365889d8c5d1638bd71c513ec4","stage":"bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c"}
STAGE_METADATA = {"stage.sha256", "provenance.json"}
# Exact canonical checkout-only stable density stage 18304697758.
PINS = {
    "zip_sha":"a6ec7de229f4dcb7c7dadb0222ff16703ebb0d557ade233c45ed0da37b0d219f",
    "manifest_sha":"40e3e6d50122e115960a6eb6fd75003aa514288f871c3c3a35b62f3bc1489c68",
    "provenance_sha":"f776ebc1a49fa702594e09de094446c6fc89fac927733054e6212a17963a6a96",
    "source_commit":"660fa9df5f9caf9aaa4b75aa182f1e359dff9fcb",
    "entry_path":"stage/test/pixi-native-entry-density.js",
    "entry_sha":"4a540fcee112aaf191e897f485324433bbef258833dc65420aeb91f929fc79d7",
    "html_path":"stage/test/pixi-native-density-stable.html",
    "html_sha":"ee8d83435b09c6790014a3b0e474093b9027dfd41335e33504ea0f6f1286e0a5",
    "gate_old":'lt=D&&ee.get("correctnessOnly")==="1"',
    "patched_entry_sha":"93b6ce946297ddd4a9e26a2e2d87a0e31a1979bd0ec8abbf89e50220a5ecdecb",
    "paths":24,
}

def require(ok, message):
    if not ok:
        raise AssertionError(message)

def sha(data):
    return hashlib.sha256(data).hexdigest()

def require_hash(value, label):
    require(isinstance(value, str) and HEX64.fullmatch(value), f"Missing/invalid exact {label} SHA256")
    return value

def safe_path(name):
    require(isinstance(name,str) and name and not name.startswith("/") and not any(c in name for c in ("\\", ":", "\x00")), f"Unsafe ZIP path {name!r}")
    require(not any(p in ("",".","..") for p in name.split("/")),f"Unsafe ZIP path {name!r}")
    require(PurePosixPath(name).as_posix()==name,f"Noncanonical ZIP path {name!r}")
    return name

def parse_manifest(data):
    records={}
    folded=set()
    for line in data.decode("utf-8").splitlines():
        h,n=line.split("  ",1)
        require_hash(h,n);safe_path(n)
        require(n.startswith("stage/") and n.casefold() not in folded,f"Duplicate/nonstage manifest name {n}")
        records[n]=h;folded.add(n.casefold())
    require(records,"Empty stage manifest")
    return records

def verify_zip(archive, root, args):
    require_hash(args.zip_sha,"ZIP")
    require_hash(args.manifest_sha,"stage manifest")
    require_hash(args.provenance_sha,"provenance")
    require_hash(args.entry_sha,"entry")
    require_hash(args.html_sha,"HTML")
    require(COMMIT.fullmatch(args.source_commit), "Exact source commit required")
    raw=archive.read_bytes()
    require(sha(raw)==args.zip_sha,"Frozen ZIP SHA mismatch")
    with zipfile.ZipFile(archive) as z:
        names=set()
        folded=set()
        for f in z.infolist():
            n=safe_path(f.filename)
            require(not f.is_dir() and (f.external_attr>>16 & 0o170000) in (0,stat.S_IFREG),f"Nonregular member {n}")
            require(n not in names and n.casefold() not in folded,f"Duplicate/case collision {n}")
            require(f.file_size<=64*1024*1024,f"Unexpected huge member {n}")
            names.add(n);folded.add(n.casefold())
        require(sum(f.file_size for f in z.infolist())<=512*1024*1024,"Unexpected huge staged archive")
        manifest=z.read("stage.sha256");provenance_bytes=z.read("provenance.json")
        require(sha(manifest)==args.manifest_sha,"Stage manifest SHA mismatch")
        require(sha(provenance_bytes)==args.provenance_sha,"Provenance SHA mismatch")
        provenance=json.loads(provenance_bytes)
        require(provenance.get("source")==args.source_commit,"Provenance source commit mismatch")
        require(provenance.get("manifest")==args.manifest_sha,"Provenance manifest mismatch")
        require(provenance.get("artifactInputs") is False and provenance.get("variant")=="stable" and provenance.get("expectedSubsetByteEqual") is True and provenance.get("stagePaths")==args.paths,"Canonical checkout-only stable stage provenance mismatch")
        require(provenance.get("referenceSubsetByteEqual") is False and provenance.get("modifiedReferencePath")=="stage/test/pixi-native-entry-density.js" and provenance.get("resizeBaseSource")=="d16867b2707beab913d83bbf9ff24cbac778bcfc" and provenance.get("resizeSourceBlobs")=={"labs/world/native-preview-layout.js":"21de74c383d859413cbeb054be1f095c84a0cbf9","labs/world/pixi-native-entry-density.js":"52a2b91c3b08e49c88dae5ca86302fd10f71647b"},"Exact responsive source provenance mismatch")
        require(provenance.get("bodyWidthBaseSource")=="151d0777af48900fdbd9da5598416b661f45cd40" and provenance.get("bodyWidthSourceBlob")=="228e05ae583a2e62eccde7a8e293840665b23fd7" and provenance.get("referenceArtifactForComparisonOnly")==18304591455 and provenance.get("referenceManifestForComparisonOnly")=="c617e214fa5ac79cc95b0540843b167153288aa547ed5e9553ef95f3d561a785","Exact body-content source provenance mismatch")
        if "releaseGatePass" in provenance:
            require(provenance["releaseGatePass"] is False,"Unexpected release claim in prototype provenance")
        records=parse_manifest(manifest)
        require(len(records)==args.paths,"Stage path count mismatch")
        extras=names-set(records)
        require(names==set(records)|extras and set(records)<=names and extras==STAGE_METADATA,"Unexpected ZIP content")
        for required in (args.entry_path,args.html_path):
            safe_path(required)
            require(required.startswith("stage/test/") and required in records,f"Missing exact staged route {required}")
        require(records[args.entry_path]==args.entry_sha and records[args.html_path]==args.html_sha,"Exact entry/HTML hash mismatch")
        for n,h in records.items():
            data=z.read(n)
            require(sha(data)==h,f"Staged file SHA mismatch {n}")
            p=root/n.removeprefix("stage/")
            p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
    return records, {"zipSHA":args.zip_sha,"manifestSHA":args.manifest_sha,"provenanceSHA":args.provenance_sha,
                     "sourceCommit":args.source_commit,"pathCount":len(records),"entrySHA":args.entry_sha,"htmlSHA":args.html_sha,
                     "metadata":sorted(extras),"provenance":provenance}

def patch_gate(original, old_text, expected_original, expected_patched):
    """Construct exact single-expression patch. Preserve fixture behavior and
    require literal HTTP 127.0.0.1, explicit diag and correctness flags for live.
    No hostname aliases, HTTPS, fixture substitution, or broad software enable.
    """
    old=old_text.encode("ascii")
    require(sha(original)==require_hash(expected_original,"unmodified entry"),"Entry changed")
    require(sha(original)!=require_hash(expected_patched,"patched diagnostic entry"),"Identical patch hash")
    m=GATE_RE.fullmatch(old)
    require(m and original.count(old)==1,"Exact unique correctness gate anchor missing")
    out,fixture,query=(x.decode("ascii") for x in m.groups())
    new=(f'{out}={query}.get("correctnessOnly")==="1"&&({fixture}||(!{fixture}&&location.protocol==="http:"&&'
         f'location.hostname==="127.0.0.1"&&{query}.get("diagnosticInteraction")==="1"))').encode("ascii")
    patched=original.replace(old,new)
    require(sha(patched)==expected_patched,"Patched entry SHA mismatch")
    return patched,new.decode("ascii")

def verify_tree(root, records, entry_path=None, patched_sha=None):
    actual={("stage/"+p.relative_to(root).as_posix()):sha(p.read_bytes()) for p in root.rglob("*") if p.is_file()}
    expected={**records}
    if entry_path is not None:expected[entry_path]=patched_sha
    require(actual==expected,"Temporary staged tree differs from sealed paths")

class LoopbackHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".mjs":"text/javascript",".wasm":"application/wasm"}
    def __init__(self,*a,root,**k):
        super().__init__(*a,directory=str(root),**k)
    def log_message(self,fmt,*args):pass
    def end_headers(self):
        self.send_header("Cache-Control","no-store")
        super().end_headers()

def serve(root):
    def handler(*a,**k):return LoopbackHandler(*a,root=root,**k)
    class Server(http.server.ThreadingHTTPServer):
        request_queue_size=128
        daemon_threads=True
    server=Server(("127.0.0.1",0),handler)
    thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    return server,thread

def url_for(origin,path,n,diag=False):
    p=urlsplit(origin)
    require(p.scheme=="http" and p.hostname=="127.0.0.1" and p.port and not p.path and not p.query and not p.fragment,"Only literal loopback origin")
    require(path.startswith("stage/test/"),"Expected staged HTML")
    query={"backend":"raw","profile":"1","witness":"1","tenTab":str(n)}
    if diag:query.update({"diagnosticInteraction":"1","correctnessOnly":"1"})
    return origin+"/Site/gpu/"+path.removeprefix("stage/")+"?"+urlencode(query)

POINTER_WITNESS_JS = "// Passive actual browser event witness; never changes input, visibility or focus.\n(()=>{\n const cap=256,rows=[];let total=0;\n function observe(e){\n  const c=document.querySelector(\"#stage\"),b=c?.getBoundingClientRect();\n  rows.push({ordinal:++total,type:e.type,trusted:e.isTrusted,\n   hidden:document.hidden,focused:document.hasFocus(),targetIsStage:e.target===c,\n   targetId:e.target?.id??null,clientX:Number.isFinite(e.clientX)?e.clientX:null,\n   clientY:Number.isFinite(e.clientY)?e.clientY:null,\n   screenX:Number.isFinite(e.screenX)?e.screenX:null,screenY:Number.isFinite(e.screenY)?e.screenY:null,\n   movementX:Number.isFinite(e.movementX)?e.movementX:null,movementY:Number.isFinite(e.movementY)?e.movementY:null,\n   buttons:Number.isFinite(e.buttons)?e.buttons:null,pointerType:e.pointerType??null,\n   rect:b?{left:b.left,top:b.top,width:b.width,height:b.height}:null});\n  if(rows.length>cap)rows.shift();\n }\n for(const name of [\"pointermove\",\"pointerenter\",\"pointerleave\",\"pointerdown\",\"pointerup\",\"mousemove\",\"mouseenter\",\"mouseleave\",\"visibilitychange\"])document.addEventListener(name,observe,{capture:true,passive:true});\n for(const name of [\"focus\",\"blur\"])window.addEventListener(name,observe,{capture:true,passive:true});\n Object.defineProperty(window,\"__tenTabPointerWitness\",{value:()=>({total,rows:rows.slice()}),writable:false,configurable:false});\n})()\n"

READ_JS = """()=>{const p=window.__kitchenProfile?.()??null;const c=document.querySelector("#stage"),b=c?.getBoundingClientRect();return ({
  actualStage:c?{width:c.width,height:c.height,cssWidth:b.width,cssHeight:b.height,
    viewportWidth:Math.min(window.innerWidth,document.documentElement?.clientWidth||window.innerWidth),
    viewportHeight:Math.min(window.innerHeight,document.documentElement?.clientHeight||window.innerHeight),dpr:window.devicePixelRatio||1}:null,
  hidden:document.hidden, visibility:document.visibilityState,
  lifecycle:window.__kitchenLifecycle?.()??null,
  raw:window.__kitchenRawCounters?.()??null,
  live:window.__kitchenLiveSnapshot?.()??null,
  ready:window.__kitchenReady??null, error:window.__kitchenError??null,
  fixture:!!window.__kitchenFixture,
  status:document.querySelector('#status')?.textContent??null,
  caption:document.querySelector('#caption')?.textContent??null,
  nextDisabled:document.querySelector('#next')?.disabled??null,
  profile:p?{
    scope:p.profiling.scope, returnsSeen:p.profiling.returnsSeen,
    pendingReturn:p.profiling.pendingReturn,
    hasGapDistribution:!!p.profiling.callbackGapMs,
    hasReturnDistribution:!!p.profiling.returnToFirstSubmissionMs,
    memoryEstimate:p.memoryEstimate
  }:null,
  resources:performance.getEntriesByType('resource').map(x=>x.name),
  pointerWitness:window.__tenTabPointerWitness?.()??null,
})}"""

def read(page):return page.evaluate(READ_JS)

def until(page,predicate,label,timeout_ms=30000):
    """Poll from the host, not hidden RAF, and never bring page to front here."""
    end=time.monotonic()+timeout_ms/1000
    recent=None
    while time.monotonic()<end:
        try:
            recent=read(page)
            if predicate(recent):return recent
        except Exception as exc:
            recent={"readError":str(exc)}
        page.wait_for_timeout(75)
    raise RuntimeError(f"{label} not observed; last={json.dumps(recent,default=str)[:1800]}")

def backing_check(s):
    """Nominal canvas allocation and exact responsive crop correctness, not VRAM."""
    import math
    w=s["ready"]["witness"]; raw=s["raw"]; dom=s["actualStage"]
    preview=s["lifecycle"]["preview"]
    require(w.get("fullCrop")==[255,273] and w.get("maxLogicalBackingScale")==2.25,"Logical crop or density cap differs")
    require(dom and preview and preview.get("committed"),"Missing actual canvas or preview density witness")
    require(all(isinstance(raw.get(k),int) and not isinstance(raw[k],bool) for k in RAW_BACKING),"Invalid density counters")
    require(raw["backingResizes"]>=0,"Negative resize count")
    scale=min(1.7,max(1,dom["viewportWidth"]-24)/255,max(1,dom["viewportHeight"]-160)/273)
    cw=max(1,math.floor(255*scale));ch=max(1,math.floor(273*scale))
    density=min(2.25,scale*max(1,dom["dpr"]))
    bw=min(MAX_BACKING[0],max(cw,math.floor(255*density+0.5)))
    bh=min(MAX_BACKING[1],max(ch,math.floor(273*density+0.5)))
    require(preview["committed"]=={"cssWidth":cw,"cssHeight":ch,"backingWidth":bw,"backingHeight":bh},"Committed density differs from actual viewport/DPR formula")
    require(preview["pending"] is None and not preview["timerPending"],"Stable viewport has a pending backing resize")
    require(abs(dom["cssWidth"]-cw)<1 and abs(dom["cssHeight"]-ch)<1,"Actual CSS size disagrees with density policy")
    require([raw["backingWidth"],raw["backingHeight"]]==[bw,bh]==[dom["width"],dom["height"]]==[raw["drawingBufferWidth"],raw["drawingBufferHeight"]],"Actual canvas, raw, committed and GL drawing-buffer sizes differ")
    nominal=bw*bh*4
    require(0<nominal<=MAX_NOMINAL_FRAMEBUFFER and s["profile"]["memoryEstimate"]["nominalRgbaDrawingBufferBytes"]==nominal,"Nominal RGBA framebuffer allocation incorrect/over budget")
    return nominal

def ready_raw(s,mode):
    require(s["ready"] and not s["error"] and not s["fixture"],"Not a ready real native page")
    require(s["lifecycle"] is not None and s["raw"] is not None and s["live"] is not None,"Missing running witnesses")
    require(s["ready"]["seal"]==READY_SEAL,"Source/art seal differs from matched kitchen")
    w=s["ready"]["witness"]
    require(w["backend"]=="raw-native" and w.get("version")=="scene-v2-mixed","Wrong backend/version")
    require(w.get("performanceMeasured") is False,"Unexpected performance claim")
    if mode=="software-diagnostic":
        require(w.get("physicalCandidate") is False and w.get("correctnessOnly") is True and HOLD_RE.search(w.get("reason","")),"Missing explicit software witness")
        require(s["status"].startswith("Diagnostic renderer only"),"Diagnostic banner missing")
    else:
        require(w.get("physicalCandidate") is True,"Strict hardware candidate witness absent")
    require(s["profile"] and s["profile"]["hasGapDistribution"] and s["profile"]["hasReturnDistribution"],"Missing opt-in native profiler")
    require("no physical" in s["profile"]["scope"].lower(),"Profiler scope disclaimer missing")
    require(s["lifecycle"]["boot"]["renderSubmissions"]>0 and s["raw"]["frames"]>0,"Readiness reported before real submission")
    backing_check(s)
    return w

def zero_background(s,origin,entry):
    l=s["lifecycle"]
    require(s["hidden"] and s["visibility"]=="hidden" and l and l["hidden"],"Background tab not actually hidden")
    require(l["boot"]["initiallyHidden"] is True,"New tab was initialized in foreground")
    require(all(l["boot"][k]==0 for k in ZERO_BOOT),"Background boot counters already incremented")
    require(l["scheduler"] is None and l["visibility"]["waiting"]>0,"Hidden boot not parked at gate")
    require(s["ready"] is None and s["raw"] is None and s["live"] is None and s["error"] is None,"Background renderer built/errored")
    # Only the bundled entry itself may load as a script. No vendor, art, map,
    # or backend module resource load may be recorded before foreground.
    allowed={origin+"/Site/gpu/"+entry.removeprefix("stage/")}
    resources=[r for r in s["resources"] if r.startswith("http")]
    require(all(r.split("?",1)[0] in allowed or r.split("?",1)[0].endswith("/favicon.ico") for r in resources),"A renderer/art resource loaded on initially hidden tab")

def same_fields(a,b,fields,label):
    changes={k:[a.get(k),b.get(k)] for k in fields if a.get(k)!=b.get(k)}
    require(not changes,f"{label} changed: {changes}")

def parked(s):
    l=s["lifecycle"]
    return bool(s["hidden"] and s["visibility"]=="hidden" and l and l["hidden"] and l["scheduler"] and not l["scheduler"]["pending"])

def active_user_state(s):
    a=s["live"]
    require(a is not None,"Missing native state witness")
    state=a["state"]
    return {"idx":a["idx"],"free":a["free"],"player":state["player"],"events":state["events"],"kitchenSerial":state["kitchen"]["serial"]}

def ordinary_state_diff(before,after):
    a,b=active_user_state(before),active_user_state(after)
    changed={k:[a[k],b[k]] for k in a if a[k]!=b[k]}
    p,q=before.get("pointerWitness"),after.get("pointerWitness")
    events=[];matches=[];overflow=None
    if p and q:
        floor=p["total"];events=[e for e in q["rows"] if e["ordinal"]>floor]
        overflow=q["total"]-floor!=len(events)
        for e in events:
            r=e.get("rect")
            if (e["type"]!="pointermove" or not e["trusted"] or e["hidden"] or not e["targetIsStage"]
                or not r or not r["width"] or not r["height"] or e["clientX"] is None or e["clientY"] is None):continue
            sx,sy,ox,oy=PROJECTION
            wp=[((e["clientX"]-r["left"])*255/r["width"]-ox)/sx,((e["clientY"]-r["top"])*273/r["height"]-oy)/sy]
            target=b["player"]
            if target is not None and max(abs(wp[i]-target[i]) for i in range(2))<1e-6:
                matches.append({"ordinal":e["ordinal"],"worldPoint":wp,"event":e})
    return {"changed":changed,"pointerWitnessPresent":bool(p and q),"pointerWitnessOverflow":overflow,
            "actualEventsSinceParkedSnapshot":events,"actualTrustedStagePointerMoveMatchesFinalPlayer":matches,
            "note":"Evidence only. A matching native event does not waive ordinary state equality."}

def active_deltas(a,b,ordinary=True):
    la,lb=a["lifecycle"],b["lifecycle"];sa,sb=la["scheduler"],lb["scheduler"]
    if ordinary:
        same_fields(la["boot"],lb["boot"],UNCHANGED_BUILD,"Ordinary activation build")
        same_fields(a["raw"],b["raw"],RAW_RESIDENT+RAW_BACKING,"Ordinary activation texture residency / same-viewport backing")
        require(a["actualStage"]==b["actualStage"],"Ordinary return viewport or CSS layout changed")
        require(backing_check(a)==backing_check(b),"Ordinary same-viewport framebuffer changed")
        require(active_user_state(a)==active_user_state(b),"Ordinary activation changed user state: "+json.dumps(ordinary_state_diff(a,b),sort_keys=True))
    delta=lambda d,e,k:e[k]-d[k]
    draws=delta(la["boot"],lb["boot"],"renderSubmissions")
    callbacks=delta(sa,sb,"callbacks")
    submits=delta(sa,sb,"submitted")
    sims=delta(sa,sb,"simulated")
    require(draws>0 and callbacks>=draws and draws==submits,"Draw/submission/RAF counters inconsistent")
    require(sims>=0,"Simulation counter moved backward")
    if ordinary:
        require(delta(a["raw"],b["raw"],"frames")==draws,"Actual raw draw counter disagrees with scheduler submissions")
        require(b["live"]["frame"]-a["live"]["frame"]==sims,"State frame advanced without corresponding simulation work")
    return {"draws":draws,"callbacks":callbacks,"simulationSteps":sims,"submits":submits}

def unchanged_parked(a,b):
    require(parked(a) and parked(b),"Expected real parked states at both observations")
    same_fields(a["lifecycle"]["boot"],b["lifecycle"]["boot"],ZERO_BOOT,"Parked boot/submissions")
    same_fields(a["lifecycle"]["scheduler"],b["lifecycle"]["scheduler"],SCHED_IDLE,"Parked scheduler")
    same_fields(a["raw"],b["raw"],RAW_IDLE,"Parked raw backend")
    require(a["live"]==b["live"],"Parked native state/commands changed")
    require(a["ready"]==b["ready"] and b["error"] is None,"Parked readiness changed")

OBSERVE_JS = """async()=>await new Promise((resolve,reject)=>{
 const rows=[]; let n=0;
 const callback=ts=>{
   try{
    if(document.hidden)throw Error('Unexpected hidden active observer');
    const l=window.__kitchenLifecycle(),r=window.__kitchenRawCounters();
    rows.push({ts, callbacks:l.scheduler.callbacks,simulated:l.scheduler.simulated,
      submitted:l.scheduler.submitted,draws:l.boot.renderSubmissions,rawFrames:r.frames,
      maxSteps:l.scheduler.maxStepsPerCallback});
    n++;
    // Deliberate bounded main-thread delay to exercise actual RAF catch-up.
    // This is a correctness stimulus, NEVER a target-FPS measurement.
    if(n===3){const stop=performance.now()+65;while(performance.now()<stop){}}
    if(n>=12){resolve(rows);return;}
    requestAnimationFrame(callback);
   }catch(e){reject(e);}
 };
 requestAnimationFrame(callback);
})"""

def validate_observer(rows):
    require(len(rows)==12 and all(b["ts"]>a["ts"] for a,b in zip(rows,rows[1:])),"Missing independent actual animation callback sequence")
    catchup=[]
    for i,(a,b) in enumerate(zip(rows,rows[1:]),1):
        d={k:b[k]-a[k] for k in ("callbacks","simulated","submitted","draws","rawFrames")}
        require(d["callbacks"] in (0,1) and 0<=d["draws"]<=d["callbacks"] and d["draws"]==d["submitted"]==d["rawFrames"] and d["simulated"]>=0,
                f"Multiple/inconsistent submissions between independent RAF observations {i}: {d}")
        if d["simulated"]>=2:
            require(d["callbacks"]==1 and d["draws"]==1,"Catch-up simulation did not coalesce into one real draw")
            catchup.append(i)
    require(catchup,"Actual catch-up (multiple simulation steps in one callback) not observed")
    # Intentionally omit timestamps and gaps from report. No software rate.
    return {"independentActualRAFCallbacks":len(rows),"catchUpIntervals":catchup,"maxSimulationStepsPerCallback":max(x["maxSteps"] for x in rows),
            "deliberateStallForCorrectnessOnly":True,"allDrawCountersAgreed":True}

def diagnostics(page,tag,out,errors):
    try:
        s=read(page)
        (out/f"{tag}.json").write_text(json.dumps(s,indent=2,default=str)+"\n",encoding="utf-8")
        # Hidden page screenshots can trigger activation in some browsers.
        # Preserve full read-only diagnostics but only capture known foreground.
        if not s["hidden"]:page.screenshot(path=str(out/f"{tag}.png"))
    except Exception as exc:errors.append(f"{tag}: {type(exc).__name__}: {exc}")

# Direct native Chrome/CDP adapter. The embedded Node bridge uses the same
# minimal launch arguments and native Target.activateTarget/Page.navigate
# mechanism as actual prior world_cost3m_ten_tabs.mjs. No Playwright launch
# or connect wrapper (which can add focus emulation), no external dependencies.
NODE_BRIDGE_SHA = "e1fcd9caf2700ac68de2c074ffca3e7bc6c6a329e8537fe7bd700fb41851ffe9"
NODE_BRIDGE_PATH = Path(__file__).with_name("world_native_kitchen_cdp_bridge.mjs")

class NativeChrome:
    def __init__(self,tmp,origin,report):
        self.tmp=Path(tmp);self.origin=origin;self.report=report
        self.proc=None;self.context=None
    def __enter__(self):
        p=self.tmp/"native-ten-tab-cdp-bridge.mjs"
        bridge=NODE_BRIDGE_PATH.read_bytes()
        require(sha(bridge)==NODE_BRIDGE_SHA,"Exact native CDP bridge source hash mismatch")
        p.write_bytes(bridge)
        self.proc=subprocess.Popen(["node",str(p),self.origin],stdin=subprocess.PIPE,stdout=subprocess.PIPE,
            text=True,encoding="utf-8",bufsize=1)
        self.responses=queue.Queue()
        def listen():
            try:
                for line in self.proc.stdout:self.responses.put(json.loads(line))
            except Exception as exc:self.responses.put({"ok":False,"error":f"CDP bridge output: {exc}"})
            finally:self.responses.put({"ok":False,"error":"CDP bridge exited"})
        threading.Thread(target=listen,daemon=True).start()
        try:
            boot=self.responses.get(timeout=45)
            require(boot.get("boot") is True,f"Native Chrome launch failed: {boot}")
            self.report["nativeLaunchArgs"]=boot["args"]
            self.context=NativeContext(self)
            return self
        except Exception:
            self.close();raise
    def _events(self,events):
        for e in events:
            kind=e.get("kind")
            if kind=="pageError":self.report["pageErrors"].append({"url":e.get("url",""),"error":e.get("error","")})
            elif kind=="foreign":self.report["foreignRequests"].append(e["url"])
            elif kind in ("response","failed"):self.report["network"].append({k:v for k,v in e.items() if k!="kind"})
            elif kind=="bridgeError":self.report["errors"].append(e["error"])
    def send(self,method,params=None,session_id=None):
        require(self.proc and self.proc.poll() is None,"Native CDP bridge is not running")
        req={"method":method,"params":params or {}}
        if session_id:req["sessionId"]=session_id
        self.proc.stdin.write(json.dumps(req)+"\n");self.proc.stdin.flush()
        try:r=self.responses.get(timeout=45)
        except queue.Empty:raise RuntimeError(f"Native CDP bridge timeout {method}")
        self._events(r.get("events",[]))
        require(r.get("ok") is True,f"Native CDP {method}: {r.get('error',r)}")
        return r.get("result")
    def new_browser_cdp_session(self):return self
    def close(self):
        if self.proc is None:return
        if self.proc.poll() is None:
            try:self.send("bridge.shutdown")
            except Exception:pass
            try:self.proc.wait(timeout=8)
            except subprocess.TimeoutExpired:self.proc.kill();self.proc.wait(timeout=8)
        self.proc=None
    def __exit__(self,*exc):self.close()

class NativeContext:
    def __init__(self,browser):self.browser=browser;self.pages=[]
    def new_page(self):
        if not self.pages:
            # Reuse the real single about:blank initial Chrome document so
            # this test creates exactly ten native page targets, not eleven.
            targets=self.browser.send("Target.getTargets")["targetInfos"]
            blank=[t for t in targets if t.get("type")=="page" and t.get("url")=="about:blank"]
            require(len(blank)==1,f"Expected one native initial about:blank target, got {blank}")
            target=blank[0]["targetId"]
        else:
            target=self.browser.send("Target.createTarget",{"url":"about:blank","background":True,"newWindow":False})["targetId"]
        sid=self.browser.send("bridge.attach",{"targetId":target})["sessionId"]
        page=NativePage(self.browser,target,sid)
        # Read-only event capture registered before any application navigation.
        # Does not dispatch/stop/prevent events or alter visibility/focus.
        page.send("Page.addScriptToEvaluateOnNewDocument",{"source":POINTER_WITNESS_JS})
        self.pages.append(page);return page
    def actual_page_ids(self):
        return {t["targetId"] for t in self.browser.send("Target.getTargets")["targetInfos"] if t.get("type")=="page"}
    def close(self):pass # Native browser shutdown owns tab lifetime.

class NativePage:
    def __init__(self,browser,target,sid):self.browser=browser;self.target_id=target;self.sid=sid;self.mouse=self
    def send(self,method,params=None):return self.browser.send(method,params,self.sid)
    def evaluate(self,expression):
        expression=expression.strip()
        if expression.startswith(("()=>","async()=>")):expression=f"({expression})()"
        r=self.send("Runtime.evaluate",{"expression":expression,"returnByValue":True,"awaitPromise":True})
        require(not r.get("exceptionDetails"),f"Native Runtime.evaluate: {r.get('exceptionDetails')}")
        return r["result"].get("value")
    @property
    def url(self):return self.evaluate("location.href")
    def bring_to_front(self):self.browser.send("Target.activateTarget",{"targetId":self.target_id})
    def wait_for_timeout(self,ms):time.sleep(ms/1000)
    def goto(self,url,wait_until="domcontentloaded"):
        r=self.send("Page.navigate",{"url":url});require(not r.get("errorText"),f"Native navigation: {r}")
        end=time.monotonic()+30
        while time.monotonic()<end:
            try:
                ready=self.evaluate("(()=>({url:location.href,ready:document.readyState}))()")
                if ready and ready["url"]==url and ready["ready"] in ("interactive","complete"):return
            except Exception:pass
            time.sleep(.075)
        raise RuntimeError("Actual native Page.navigate did not reach DOMContentLoaded")
    def move(self,x,y):self.send("Input.dispatchMouseEvent",{"type":"mouseMoved","x":x,"y":y})
    def locator(self,selector):return NativeLocator(self,selector)
    def screenshot(self,path):
        require(self.evaluate("!document.hidden"),"Do not capture parked screenshots")
        b=self.send("Page.captureScreenshot",{"format":"png","fromSurface":True})["data"]
        Path(path).write_bytes(base64.b64decode(b,validate=True))

class NativeLocator:
    def __init__(self,page,selector):self.page=page;self.selector=selector
    def bounding_box(self):
        return self.page.evaluate(f"""(()=>{{const e=document.querySelector({json.dumps(self.selector)});
          if(!e)return null;const b=e.getBoundingClientRect();
          return {{x:b.x,y:b.y,width:b.width,height:b.height,disabled:!!e.disabled}};}})()""")
    def click(self,timeout=8000):
        end=time.monotonic()+timeout/1000
        while time.monotonic()<end:
            b=self.bounding_box()
            if b and b["width"]>0 and b["height"]>0 and not b["disabled"]:
                x=b["x"]+b["width"]/2;y=b["y"]+b["height"]/2
                require(self.page.evaluate("!document.hidden"),"Refusing real input to hidden tab")
                self.page.move(x,y)
                for typ in ("mousePressed","mouseReleased"):
                    self.page.send("Input.dispatchMouseEvent",{"type":typ,"x":x,"y":y,"button":"left","clickCount":1})
                return
            time.sleep(.075)
        raise RuntimeError(f"Actual native click target not enabled: {self.selector}")

def setup_context(browser,origin,error_events,foreign,network):
    return browser.context

def target_info(context,page):
    return context.browser.send("Target.getTargetInfo",{"targetId":page.target_id})["targetInfo"]

def window_for_target(browser_cdp,target_id):
    info=browser_cdp.send("Browser.getWindowForTarget",{"targetId":target_id})
    require(isinstance(info.get("windowId"),int),"Chrome window identity unavailable")
    return info["windowId"]

def open_background(context,browser_cdp,context_id,window_id,first,url,pages,record,save):
    # Hosted Playwright launch did not observe native hidden tabs. This
    # native direct CDP path opens ONLY blank, keeps the app unrequested
    # until the existing tab is foreground and the blank document is genuinely
    # hidden. This does not override/synthesize the Page Visibility API.
    page=context.new_page()
    pages.append(page)  # Retain failed blank/navigation page in diagnostics.
    record["blankURL"]=page.url
    record["createdBlank"]=read(page)
    save()
    require(page.url=="about:blank","Expected a genuinely blank new tab, not an already-starting app")
    require(record["createdBlank"]["lifecycle"] is None and record["createdBlank"]["ready"] is None,"App started before blank visibility check")
    info=target_info(context,page)
    record["targetId"]=info["targetId"]
    record["browserContextId"]=info.get("browserContextId") or "default-native-profile"
    record["windowId"]=window_for_target(browser_cdp,info["targetId"])
    save()
    require(record["browserContextId"]==context_id and record["windowId"]==window_id,"Blank page is not a tab in the same real browser window/context")
    first.bring_to_front()
    record["foregroundBeforeNavigation"]=until(first,lambda x:not x["hidden"] and x["visibility"]=="visible","Existing tab foreground before blank navigation")
    record["blankBeforeNavigation"]=until(page,lambda x:x["hidden"] and x["visibility"]=="hidden","New blank genuinely hidden before any app navigation")
    save()
    require(page.url=="about:blank" and record["blankBeforeNavigation"]["lifecycle"] is None and record["blankBeforeNavigation"]["ready"] is None,"Blank changed before hidden navigation")
    page.goto(url,wait_until="domcontentloaded")
    record["afterNavigation"]=read(page)
    record["existingTabStillVisible"]=not read(first)["hidden"]
    save()
    require(record["afterNavigation"]["hidden"] and record["afterNavigation"]["visibility"]=="hidden" and record["existingTabStillVisible"],"Hidden navigation stole foreground or did not remain hidden")
    return page,info["targetId"]

def activate(page,pages):
    page.bring_to_front()
    s=until(page,lambda x:not x["hidden"] and x["visibility"]=="visible","Real foreground")
    # Only one actual visible document. Poll all others' true visibility.
    for other in pages:
        if other is page:continue
        until(other,lambda x:x["hidden"] and x["visibility"]=="hidden","Other actual hidden tab")
    return s

def load_free(page,mode,point):
    s=until(page,lambda x:bool(x["ready"] and x["live"] and x["raw"] and x["profile"]) or bool(x["error"]),"Native ready")
    ready_raw(s,mode)
    if not s["live"]["free"]:
        page.locator("#free").click(timeout=8000) # Actual trusted click
        s=until(page,lambda x:bool(x["live"] and x["live"]["free"]),"Real free-pointer mode")
    # The logical projection remains exactly the original crop. Bounding rect
    # comes from actual layout so backing density/CSS scale do not alter points.
    b=page.locator("#stage").bounding_box()
    require(b and b["width"]>0 and b["height"]>0,"Missing real stage")
    sx,sy,ox,oy=PROJECTION
    x=b["x"]+(point[0]*sx+ox)*b["width"]/255
    y=b["y"]+(point[1]*sy+oy)*b["height"]/273
    page.mouse.move(x,y)
    def at_point(q):
        p=(q.get("live") or {}).get("state",{}).get("player")
        return bool(p is not None and (p[0]-point[0])**2+(p[1]-point[1])**2 < 2.25 and q["caption"]=="Native kitchen pointer — supported region")
    s=until(page,at_point,"Actual supported free-pointer pose")
    # Keep pointer outside the world before switching so Chrome's real focus
    # changes cannot spuriously move the character on the next page.
    page.mouse.move(1,1)
    s=until(page,lambda q:at_point(q) and q["lifecycle"]["scheduler"]["submitted"]>=2,"Free pointer state before parking")
    require(s["live"]["free"],"Free pointer was lost")
    return s

def context_recovery(page,others,mode,out,report):
    """Extension-driven *actual* WebGL loss and restored event, optional
    only if the extension is not supported. No synthetic event dispatch.
    Preserve user state and avoid rebuild while parked/non-visible.
    """
    r={"status":"HOLD","reason":None};report["contextRecovery"]=r
    before=read(page);ready_raw(before,mode)
    # Set a guided barrier with a genuine input event, then exercise a pan.
    # A barrier has no foreground simulation advancement, so recovery can
    # prove the entire command/state snapshot byte-for-byte, not just player position.
    if before["live"]["free"]:
        page.locator("#free").click(timeout=8000)
    until(page,lambda x:bool(x["live"] and not x["live"]["free"] and
          not x["lifecycle"]["scheduler"]["pending"] and x["nextDisabled"] is False),"Exact guided barrier before context test")
    page.locator("#next").click(timeout=8000)
    before=until(page,lambda x:bool(x["live"] and x["live"]["idx"]==1 and
          not x["lifecycle"]["scheduler"]["pending"]),"Guided pan barrier before context loss")
    ready_raw(before,mode)
    ext=page.evaluate("""()=>{const gl=document.querySelector('#stage').getContext('webgl2');
      const ext=gl?.getExtension('WEBGL_lose_context'); if(!ext)return false;
      window.__lifecycleDiagnosticLoseExtension=ext;return true;}""")
    if not ext:
        r["reason"]="WEBGL_lose_context unavailable; recovery not exercised";return
    try:
        page.evaluate("window.__lifecycleDiagnosticLoseExtension.loseContext()")
        lost=until(page,lambda s:s["lifecycle"]["boot"]["contextLosses"]==before["lifecycle"]["boot"]["contextLosses"]+1 and s["lifecycle"]["contextBlocked"] and not s["ready"],"Actual contextlost event",15000)
        require(lost["lifecycle"]["scheduler"]["blocked"] and not lost["lifecycle"]["scheduler"]["pending"],"Lost context still scheduled")
        require(before["live"]==lost["live"],"Context loss changed exact guided state")
        active=next(p for p in others if p is not page)
        activate(active,others)
        parked_lost=until(page,parked,"Lost context parked")
        page.evaluate("window.__lifecycleDiagnosticLoseExtension.restoreContext()")
        # A real browser may postpone the restored event while hidden. Poll
        # briefly, keep explicit evidence rather than forcing hidden visibility.
        restored_hidden=None
        try:
            restored_hidden=until(page,lambda s:s["lifecycle"]["boot"]["contextRestores"]==before["lifecycle"]["boot"]["contextRestores"]+1,"Actual hidden contextrestored event",5000)
        except RuntimeError:
            restored_hidden=read(page)
        require(parked(restored_hidden),"Restore unexpectedly brought tab visible")
        same_fields(parked_lost["lifecycle"]["boot"],restored_hidden["lifecycle"]["boot"],
                    ("rendererBuilds","recoveryBuilds","renderSubmissions","fetches","decodeStarts"),"Restoration while hidden")
        require(restored_hidden["live"]==parked_lost["live"],"Hidden restore changed native state")
        if restored_hidden["lifecycle"]["boot"]["contextRestores"]==before["lifecycle"]["boot"]["contextRestores"]+1:
            r["restoreEventWhileHidden"]=True
        else:r["restoreEventWhileHidden"]=False
        activate(page,others)
        after=until(page,lambda s:bool(s["ready"]) and not s["lifecycle"]["contextBlocked"] and s["lifecycle"]["boot"]["recoveryBuilds"]==before["lifecycle"]["boot"]["recoveryBuilds"]+1,"Recovered visible native submission",30000)
        ready_raw(after,mode)
        b=before["lifecycle"]["boot"];a=after["lifecycle"]["boot"]
        require(a["contextLosses"]==b["contextLosses"]+1 and a["contextRestores"]==b["contextRestores"]+1 and a["rendererBuilds"]==b["rendererBuilds"]+1 and a["recoveryBuilds"]==b["recoveryBuilds"]+1,"Recovery did not rebuild exactly once on real context events")
        same_fields(b,a,("vendorImports","fetches","bodyReads","digests","decodeStarts"),"Recovery re-fetched/redecoded artwork")
        require(before["live"]==after["live"],"Recovered exact guided state/commands differ")
        same_fields(before["raw"],after["raw"],RAW_RESIDENT,"Recovery nominal texture allocation")
        require(after["raw"]["frames"]>=1,"Recovered backend did not draw")
        r.update({"status":"PASS","reason":None,"before":before,"lost":lost,"parkedLost":parked_lost,"restoredHidden":restored_hidden,"after":after,"exactOneRecoveryBuild":True})
        page.screenshot(path=str(out/"context-recovered.png"))
    except Exception as exc:
        r.update({"status":"FAIL","reason":f"{type(exc).__name__}: {exc}","traceback":traceback.format_exc()})

def actual_host_cursor(report,label,browser,window_id,title=None,park_now=False):
    """Only explicitly requested ephemeral GitHub-hosted Windows CI.
    CDP target mouse events need not move the real desktop cursor. Choose
    and verify a native cursor position outside the actual Chrome window
    bounds; fail closed if no such physical desktop position is available.
    """
    require(sys.platform=="win32" and os.environ.get("GITHUB_ACTIONS")=="true" and os.environ.get("RUNNER_OS")=="Windows",
            "Physical cursor parking restricted to explicitly authorized hosted Windows CI diagnostic")
    import ctypes
    from ctypes import wintypes
    user32=ctypes.WinDLL("user32",use_last_error=True)
    user32.GetCursorPos.argtypes=[ctypes.POINTER(wintypes.POINT)]
    user32.GetCursorPos.restype=wintypes.BOOL
    user32.SetCursorPos.argtypes=[ctypes.c_int,ctypes.c_int]
    user32.SetCursorPos.restype=wintypes.BOOL
    user32.GetForegroundWindow.restype=wintypes.HWND
    user32.GetWindowRect.argtypes=[wintypes.HWND,ctypes.POINTER(wintypes.RECT)]
    user32.GetWindowRect.restype=wintypes.BOOL
    user32.GetClassNameW.argtypes=[wintypes.HWND,wintypes.LPWSTR,ctypes.c_int]
    user32.GetWindowTextW.argtypes=[wintypes.HWND,wintypes.LPWSTR,ctypes.c_int]
    def pos():
        p=wintypes.POINT()
        require(bool(user32.GetCursorPos(ctypes.byref(p))),f"Actual hosted GetCursorPos failed {ctypes.get_last_error()}")
        return [p.x,p.y]
    b=browser.send("Browser.getWindowBounds",{"windowId":window_id})["bounds"]
    require(all(k in b for k in ("left","top","width","height")) and b["width"]>0 and b["height"]>0,"Actual Chrome CDP window bounds unavailable")
    bounds=[[b["left"],b["top"],b["left"]+b["width"],b["top"]+b["height"]]]
    # If foreground native HWND is verifiably the exact diagnostic Chrome
    # title/class, use native screen bounds too (DPI-aware CDP/native may differ).
    visible_native=None
    hwnd=user32.GetForegroundWindow();name=ctypes.create_unicode_buffer(256);caption=ctypes.create_unicode_buffer(512)
    if hwnd and title and user32.GetClassNameW(hwnd,name,len(name)) and user32.GetWindowTextW(hwnd,caption,len(caption)):
        if name.value.startswith("Chrome_WidgetWin") and title in caption.value:
            r=wintypes.RECT()
            if user32.GetWindowRect(hwnd,ctypes.byref(r)):
                visible_native=[r.left,r.top,r.right,r.bottom];bounds.append(visible_native)
    # Actual virtual desktop bounds in OS cursor coordinate units.
    vx,vy,vw,vh=[int(user32.GetSystemMetrics(k)) for k in (76,77,78,79)]
    require(vw>0 and vh>0,"Native virtual screen unavailable")
    def outside(point):
        x,y=point
        return vx<=x<vx+vw and vy<=y<vy+vh and all(x<l-8 or x>=r+8 or y<t-8 or y>=d+8 for l,t,r,d in bounds)
    before=pos()
    if park_now:
        corners=[[vx+2,vy+2],[vx+vw-3,vy+2],[vx+2,vy+vh-3],[vx+vw-3,vy+vh-3]]
        points=[q for q in corners if outside(q)]
        require(points,f"HOLD: no verified physical cursor park outside actual Chrome bounds, desktop={[vx,vy,vw,vh]}, bounds={bounds}")
        # Pick nearest valid actual desktop corner. No movement to a scene.
        target=min(points,key=lambda q:sum((q[i]-before[i])**2 for i in range(2)))
        require(bool(user32.SetCursorPos(*target)),f"HOLD: actual hosted SetCursorPos failed {ctypes.get_last_error()}")
        report["hostCursorPark"]={"target":target,"windowId":window_id,"title":title}
    else:
        target=report["hostCursorPark"]["target"]
        require(window_id==report["hostCursorPark"]["windowId"],"Chrome window changed during physical cursor park")
    after=pos()
    report.setdefault("hostCursorEvidence",[]).append({"label":label,"requestedParkNow":park_now,"before":before,"after":after,"target":target,
            "windowBoundsCDP":b,"verifiedForegroundNativeWindowRect":visible_native,"virtualDesktop":[vx,vy,vw,vh],"outsideActualChromeBounds":outside(after)})
    require(after==target and outside(after),f"HOLD: actual desktop cursor is not verified outside current Chrome bounds: {after}, target {target}")

def actual_pointer_after_return(page,mode,out,report):
    """Separate real trusted native input after all exact ordinary returns.
    Prove avatar maps to the actual event's measured stage rectangle,
    without triggering actions/serial changes.
    """
    prior=read(page);ready_raw(prior,mode)
    point=POINTS[1] # distinct from tab 9's initial [300,230]
    require(active_user_state(prior)["player"] is not None and sum((active_user_state(prior)["player"][i]-point[i])**2 for i in range(2))>4,"Expected distinct test destination")
    b=page.locator("#stage").bounding_box()
    sx,sy,ox,oy=PROJECTION
    x=b["x"]+(point[0]*sx+ox)*b["width"]/255
    y=b["y"]+(point[1]*sy+oy)*b["height"]/273
    page.mouse.move(x,y) # real CDP Input.dispatchMouseEvent, browser-trusted
    def at_point(q):
        p=(q.get("live") or {}).get("state",{}).get("player")
        return bool(p is not None and (p[0]-point[0])**2+(p[1]-point[1])**2 < 2.25 and q["caption"]=="Native kitchen pointer — supported region")
    after=until(page,at_point,"Actual native free-pointer post-return motion")
    diff=ordinary_state_diff(prior,after)
    report["postReturnPointer"]={"before":prior,"after":after,"stateDiff":diff,"pass":False}
    require(set(diff["changed"])=={"player"},"Separate pointer motion unexpectedly changed action/state fields")
    matches=diff["actualTrustedStagePointerMoveMatchesFinalPlayer"]
    all_moves=[e for e in diff["actualEventsSinceParkedSnapshot"] if e["type"]=="pointermove" and e["trusted"] and not e["hidden"] and e["targetIsStage"]]
    require(not diff["pointerWitnessOverflow"] and matches and all_moves and matches[-1]["ordinal"]==all_moves[-1]["ordinal"],
            "Final player does not exactly match last actual trusted in-stage pointer event mapped from actual rectangle")
    require(after["live"]["frame"]>prior["live"]["frame"],"Motion was not actually rendered")
    same_fields(prior["lifecycle"]["boot"],after["lifecycle"]["boot"],UNCHANGED_BUILD,"Post-return pointer build")
    same_fields(prior["raw"],after["raw"],RAW_RESIDENT+RAW_BACKING,"Post-return pointer texture residency / backing")
    require(backing_check(prior)==backing_check(after),"Pointer motion changed nominal framebuffer")
    report["postReturnPointer"]["pass"]=True
    page.screenshot(path=str(out/"post-return-pointer.png"))

def run(args):
    out=args.out.resolve();out.mkdir(parents=True,exist_ok=True)
    report={"scope":"Real native-CDP headed Chrome raw kitchen ten-tab lifecycle correctness only; no timing/performance inference",
            "blankNavigation":[],"tenTabLifecycleCorrectnessPass":False,"physicalPerformanceVerified":False,
            "performanceMeasured":False,"strictPixelGatePass":False,"releaseGatePass":False,
            "errors":[],"pageErrors":[],"foreignRequests":[],"network":[],"initialHidden":[],"loaded":[],"parkedDwell":[],"normalReturns":[]}
    def save():(out/"summary.json").write_text(json.dumps(report,indent=2,default=str)+"\n",encoding="utf-8")
    context=browser=server=thread=None;pages=[]
    try:
        with tempfile.TemporaryDirectory(prefix="native-lifecycle-loopback-") as tmp:
            root=Path(tmp)/"Site/gpu";root.mkdir(parents=True)
            records,prov=verify_zip(args.archive,root,args);report["provenance"]=prov
            verify_tree(root,records)
            original=(root/args.entry_path.removeprefix("stage/")).read_bytes()
            # Verify exact patch up front without writing it. Physical host
            # branch never writes any test-only source at all.
            patched,new_gate=patch_gate(original,args.gate_old,args.entry_sha,args.patched_entry_sha)
            report["diagnosticEntry"]={"patchedSHA":args.patched_entry_sha,"old":args.gate_old,"new":new_gate,"applied":False}
            server,thread=serve(Path(tmp));origin=f"http://127.0.0.1:{server.server_port}"
            with NativeChrome(tmp,origin,report) as browser:
                try:
                    context=setup_context(browser,origin,report["pageErrors"],report["foreignRequests"],report["network"])
                    first=context.new_page();pages=[first]
                    strict_url=url_for(origin,args.html_path,"strict")
                    # Explicitly include correctnessOnly without diagnostic flag:
                    # unmodified production-like nonfixture gate must stay strict.
                    first.goto(strict_url+"&correctnessOnly=1",wait_until="domcontentloaded")
                    first.bring_to_front()
                    strict=until(first,lambda x:bool(x["ready"] or x["error"]),"Unmodified strict nonfixture hardware gate",30000)
                    report["normalGate"]=strict
                    if strict["ready"]:
                        mode="strict-hardware-correctness-only"
                        ready_raw(strict,mode)
                    else:
                        require(strict["error"] and HOLD_RE.search(strict["error"]),"Unexpected strict gate failure, not a hardware HOLD")
                        require(strict["ready"] is None and strict["lifecycle"]["boot"]["renderSubmissions"]==0,"Hardware HOLD reported ready or submitted a draw")
                        mode="software-diagnostic"
                        # Must actually exercise explicit diagnostic route in
                        # copied loopback-only source. Never publish it.
                        (root/args.entry_path.removeprefix("stage/")).write_bytes(patched)
                        report["diagnosticEntry"]["applied"]=True
                        verify_tree(root,records,args.entry_path,args.patched_entry_sha)
                    report["mode"]=mode
                    save()
                    diagnostic=(mode=="software-diagnostic")
                    native_title=first.evaluate("document.title")
                    native_window=window_for_target(browser,first.target_id)
                    if args.hosted_native_cursor_park:
                        actual_host_cursor(report,"before actual app navigation",browser,native_window,native_title,park_now=True);save()
                    first.goto(url_for(origin,args.html_path,0,diagnostic),wait_until="domcontentloaded")
                    activate(first,pages)
                    report["loaded"].append({"tab":0,"snapshot":load_free(first,mode,POINTS[0])})
                    if args.hosted_native_cursor_park:actual_host_cursor(report,"after free pointer tab 0",browser,native_window,native_title)
                    info=target_info(context,first);context_id=info.get("browserContextId") or "default-native-profile"
                    require(not browser.send("Target.getBrowserContexts")["browserContextIds"],"Expected one default temporary Chrome profile, not incognito contexts")
                    report["browserContextId"]=context_id
                    report["targetIds"]=[info["targetId"]]
                    cdp=browser.new_browser_cdp_session()
                    window_id=window_for_target(cdp,info["targetId"])
                    report["browserWindowId"]=window_id
                    save()
                    for i in range(1,10):
                        record={"tab":i}
                        report["blankNavigation"].append(record)
                        page,tid=open_background(context,cdp,context_id,window_id,first,url_for(origin,args.html_path,i,diagnostic),pages,record,save)
                        report["targetIds"].append(tid)
                        s=until(page,lambda x:bool(x["lifecycle"] and x["lifecycle"]["visibility"]["waiting"]) or bool(x["error"]),"Initially hidden native gate",15000)
                        zero_background(s,origin,args.entry_path)
                        require(not read(first)["hidden"],"Background creation stole real foreground")
                        report["initialHidden"].append({"tab":i,"snapshot":s})
                        save()
                    require(len(context.pages)==10 and context.actual_page_ids()==set(report["targetIds"]) and len(set(report["targetIds"]))==10 and len(report["blankNavigation"])==9 and all(r["windowId"]==window_id for r in report["blankNavigation"]),"Not one real browser window/context of ten unique tabs")
                    # Keep nine initially-hidden tabs unopened through an actual
                    # dwell. They may load the entry but no renderer assets/work.
                    first.wait_for_timeout(args.dwell_ms)
                    for i,page in enumerate(pages[1:],1):
                        s=read(page);zero_background(s,origin,args.entry_path)
                        require(s["lifecycle"]["boot"]==report["initialHidden"][i-1]["snapshot"]["lifecycle"]["boot"],"Initially hidden boot changed")
                    # Visit every tab and load actual raw renderer; all ten
                    # free-running, not nine empty/idle guided placeholders.
                    for i,page in enumerate(pages[1:],1):
                        activate(page,pages)
                        s=load_free(page,mode,POINTS[i])
                        report["loaded"].append({"tab":i,"snapshot":s})
                        if args.hosted_native_cursor_park:actual_host_cursor(report,f"after free pointer tab {i}",browser,native_window,native_title)
                        save()
                    # Nine loaded parked tabs plus one running front tab.
                    active=pages[-1]
                    parked_before={}
                    for i,page in enumerate(pages[:-1]):
                        s=until(page,parked,"Nine loaded hidden and parked")
                        ready_raw(s,mode);parked_before[i]=s
                    visible_before=read(active);ready_raw(visible_before,mode)
                    active.wait_for_timeout(args.dwell_ms)
                    visible_after=read(active)
                    report["activeDwellDeltas"]=active_deltas(visible_before,visible_after)
                    for i,page in enumerate(pages[:-1]):
                        after=read(page);unchanged_parked(parked_before[i],after)
                        report["parkedDwell"].append({"tab":i,"before":parked_before[i],"after":after})
                    report["nineParkedUnchanged"]=len(report["parkedDwell"])==9
                    per_tab_nominal=[backing_check(parked_before[i]) for i in range(9)]+[backing_check(visible_after)]
                    report["nominalFramebuffers"]={"perTabRgbaBytes":per_tab_nominal,"tenTabRgbaBytes":sum(per_tab_nominal),"maximumPerTabRgbaBytes":MAX_NOMINAL_FRAMEBUFFER,"maximumTenTabRgbaBytes":10*MAX_NOMINAL_FRAMEBUFFER,"actualResidencyMeasured":False}
                    require(sum(per_tab_nominal)<=10*MAX_NOMINAL_FRAMEBUFFER,"Ten-tab nominal framebuffer budget exceeded")
                    # Return to each loaded tab (including previously active
                    # tab 9 at the end). No new GPU texture upload/build on
                    # ordinary activation, native state retained.
                    for i,page in enumerate(pages):
                        prior=until(page,parked,"Real parked tab before return")
                        old_return_count=prior["profile"]["returnsSeen"]
                        if args.hosted_native_cursor_park:actual_host_cursor(report,f"before ordinary return {i}",browser,native_window,native_title)
                        activate(page,pages)
                        after=until(page,lambda x:bool(x["ready"] and x["lifecycle"]["boot"]["renderSubmissions"]>prior["lifecycle"]["boot"]["renderSubmissions"] and
                            x["profile"] and x["profile"]["returnsSeen"]>old_return_count and not x["profile"]["pendingReturn"]),"Actual visible redraw and profiler return")
                        # Record exact return pair/event evidence BEFORE evaluating
                        # hard state equality, so even the first failure is retained.
                        ret={"tab":i,"prior":prior,"after":after,"stateDiff":ordinary_state_diff(prior,after),"status":"PENDING","deltas":None}
                        report["normalReturns"].append(ret);save()
                        try:
                            if args.hosted_native_cursor_park:actual_host_cursor(report,f"after ordinary return {i}",browser,native_window,native_title)
                            ready_raw(after,mode)
                            ret["deltas"]=active_deltas(prior,after)
                            ret["status"]="PASS"
                        except Exception as exc:
                            ret["status"]="FAIL";ret["error"]=f"{type(exc).__name__}: {exc}"
                            save();raise
                        save()
                    require(len(report["normalReturns"])==10 and all(r["status"]=="PASS" for r in report["normalReturns"]),"Missing successful ordinary activation")
                    actual_pointer_after_return(pages[-1],mode,out,report);save()
                    if args.hosted_native_cursor_park:actual_host_cursor(report,"after separate actual pointer motion",browser,native_window,native_title)
                    # Real independent RAF observer with deliberate event-loop
                    # delay. One actual draw per RAF even during fixed-step catch-up.
                    active=pages[-1]
                    rows=active.evaluate(OBSERVE_JS)
                    report["actualRAFCatchUp"]=validate_observer(rows)
                    report["tenTabLifecycleCorrectnessPass"]=True
                    report["allLoadedSingleBrowserContext"]=len(context.pages)==10 and context.actual_page_ids()==set(report["targetIds"]) and len({window_for_target(cdp,target_info(context,p)["targetId"]) for p in pages})==1
                    report["foregroundState"]=read(active)
                    save()
                    active.screenshot(path=str(out/"foreground-ten-tabs.png"))
                    context_recovery(active,pages,mode,out,report)
                    if not report["allLoadedSingleBrowserContext"]:
                        report["errors"].append("Final tab/context count changed")
                    # Strict-gate software exception was expected only on the
                    # unmodified startup route. Reject all other unexpected errors.
                    browser.send("bridge.drain")
                    expected_page_errors=report["pageErrors"][:]
                    actual_unexpected=[]
                    strict_error_count=0
                    for e in expected_page_errors:
                        if mode=="software-diagnostic" and "tenTab=strict" in e["url"] and HOLD_RE.search(e["error"]):
                            strict_error_count+=1;continue
                        actual_unexpected.append(e)
                    report["strictGateExpectedPageErrors"]=strict_error_count
                    report["unexpectedPageErrors"]=actual_unexpected
                    if actual_unexpected or report["foreignRequests"]:
                        report["errors"].append("Unexpected page error or foreign request")
                    if report["contextRecovery"]["status"]=="FAIL":
                        report["errors"].append("Actual context restoration failed")
                    # Reverify every staged byte prior to teardown.
                    if diagnostic:verify_tree(root,records,args.entry_path,args.patched_entry_sha)
                    else:verify_tree(root,records)
                    save()
                except Exception as exc:
                    report["errors"].append(f"{type(exc).__name__}: {exc}")
                    report["traceback"]=traceback.format_exc()
                    for i,p in enumerate(pages):diagnostics(p,f"failed-tab-{i:02}",out,report["errors"])
                    save()
                finally:
                    if context:context.close()
                    if browser:browser.close()
            server.shutdown();server.server_close();thread.join(timeout=4)
            server=thread=None
    except Exception as exc:
        report["errors"].append(f"{type(exc).__name__}: {exc}")
        report["traceback"]=traceback.format_exc()
    finally:
        if server:server.shutdown();server.server_close()
        if thread:thread.join(timeout=4)
        if report["errors"]:report["tenTabLifecycleCorrectnessPass"]=False
        save()
    return 0 if report["tenTabLifecycleCorrectnessPass"] else 1

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("archive",type=Path);p.add_argument("out",type=Path)
    p.add_argument("--dwell-ms",type=int,default=2500)
    p.add_argument("--hosted-native-cursor-park",action="store_true",help="Actual desktop cursor park, only authorized ephemeral GitHub-hosted Windows CI, never local/user machine")
    args=p.parse_args()
    for k,v in PINS.items():setattr(args,k,v)
    require(1500<=args.dwell_ms<=15000,"Only a short, explicit correctness dwell")
    raise SystemExit(run(args))

if __name__=="__main__":main()
