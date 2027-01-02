"""Actual trusted copy/download controls, compact schema and bounded no-leak fixture."""
import pathlib,functools,http.server,threading,json,sys
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir()
fixture=root/"compact-profile-actual.html"
fixture.write_text("""<!doctype html><html><head><title>Compact profile actual</title></head><body><script type=module>
import {mountNativeProfileExport} from './labs/world/native-entry-profile.js';
import {createNativeCompactProfile} from './labs/world/native-compact-profile.js';
const q={count:50,p50:16.9,p95:33.8,p99:67.1,worst:149.6};
const raw={schema:'realm-native-profile-v3',sourceSeal:{buildCommit:'a'.repeat(40),buildTree:'b'.repeat(40),entryRevision:'actual-test'},device:{userAgent:navigator.userAgent,devicePixelRatio:1},viewport:{backingWidth:1280,backingHeight:800,projection:[1,1,0,0]},entryBoot:{activeVisibleBootMs:500},profiler:{samples:500,callbackGapMs:q,callbackWorkMs:q,successfulSubmissionGapMs:q,simulationPhaseCpuMs:q,renderAttemptCpuMs:q,phaseCounts:{simulatedSteps:501},inputDelivery:{categories:{'native-scene':{accepted:10,deliveryMs:q}}}},ownerCpu:{ownerCount:2,phases:{advance:{one:q,two:{...q,p95:35}}}},gpuElapsed:{supported:true,wholeFrameGpuElapsedMs:q},eventProfile:{completed:64,canceled:1, samples:Array.from({length:64},(_,i)=>({kind:'dailyDive',action:i%2?'close':'open',outcome:'submitted',receiptAt:10,beginAt:15,acceptedAt:20,submitAt:48,phases:{compose:{totalMs:5},'gpu-submit':{totalMs:21}},raw:'unwanted-event-secret'}))},tabCohort:{channelAvailable:true,knownPeers:Array.from({length:9},(_,i)=>({state:{tabId:'unwanted-peer-secret-'+i}})),lastCensus:{responsiveTabs:10,observedVisibleTabs:1,observedHiddenTabs:9,observedParkedReadyZeroWorkTabs:9,observedWarmReturns:10,tenTabParkEvidence:true,unknownPeerIds:[],rows:Array.from({length:10},()=>({lastReturn:{warm:true,delayMs:123}}))}},sourceCounters:{frames:120,uploads:50,privatePortalOpening:{allocatedPixels:1000,raw:'unwanted-counter-secret'}},memoryEstimate:{rgbaAtlasBytes:50000}};
window.raw=raw;window.reads=0;window.census=0;window.errors=[];
window.dispose=mountNativeProfileExport(document,()=>{window.reads++;return raw;},{beforeRead:async()=>{window.census++;await new Promise(r=>setTimeout(r,20));},onError:e=>window.errors.push(String(e))});
window.expected=createNativeCompactProfile(raw);window.ready=true;
</script></body></html>""")
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}";report={}
def check(raw):
 assert len(raw.encode("utf-8"))<=16000 and "unwanted-" not in raw
 j=json.loads(raw);assert j["schema"]=="realm-native-profile-compact-v1"
 assert j["profiler"]["callbackGapMs"]=={"count":50,"p50":16.9,"p95":33.8,"p99":67.1,"worst":149.6}
 assert j["ownerCpu"]["topByP95"]["advance"]["two"]["p95"]==35
 assert j["gpuElapsed"]["wholeFrameGpuElapsedMs"]["p95"]==33.8
 assert j["events"]["groups"]["dailyDive/open"]["acceptedToSubmitMs"]["p50"]==28
 assert j["tabCohort"]["lastCensus"]["responsiveTabs"]==10 and j["tabCohort"]["lastCensus"]["warmReturnMs"]["p95"]==123
 assert j["viewport"]["projection"]==[1,1,0,0]
 return len(raw.encode("utf-8"))
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True)
  ctx=b.new_context(permissions=["clipboard-read","clipboard-write"],viewport={"width":1280,"height":800})
  p=ctx.new_page();p.goto(origin+"/compact-profile-actual.html");p.wait_for_function("window.ready===true")
  short=p.get_by_role("button",name="Copy compact native world performance profile JSON");full=p.get_by_role("button",name="Download native world performance profile JSON")
  p.evaluate("document.querySelector('[aria-label^=Copy]').click()");assert p.evaluate("reads===0&&census===0")
  short.click();p.wait_for_function("document.querySelector('[aria-label^=Copy]').textContent==='Copied short report'")
  copied=p.evaluate("navigator.clipboard.readText()");report["clipboardBytes"]=check(copied);assert copied==p.evaluate("expected") and p.evaluate("reads===1&&census===1")
  with p.expect_download() as d:full.click()
  downloaded=d.value;assert downloaded.suggested_filename=="realm-native-profile.json";downloaded.save_as(str(out/"full-fixture.json"))
  raw=(out/"full-fixture.json").read_text();assert "unwanted-event-secret" in raw and json.loads(raw)["schema"]=="realm-native-profile-v3";assert p.evaluate("reads===2&&census===2")
  p.evaluate("Object.defineProperty(navigator.clipboard,'writeText',{value:async()=>{throw Error('fixture clipboard denied')}})")
  short.click();p.wait_for_function("document.querySelector('#native-short-profile-text')!==null")
  box=p.locator("#native-short-profile-text");report["fallbackBytes"]=check(box.input_value());assert p.evaluate("const t=document.querySelector('#native-short-profile-text');t.selectionStart===0&&t.selectionEnd===t.value.length")
  p.get_by_role("button",name="Close",exact=True).click();assert p.locator("#native-short-profile-text").count()==0
  assert p.evaluate("reads===3&&census===3&&errors.length===0")
  p.evaluate("dispose()");assert short.count()==0 and full.count()==0
  report["fullExportPreserved"]=True;report["trustedOnly"]=True;report["fallbackSelected"]=True
  b.close()
 report["passed"]=True;(out/"result.json").write_text(json.dumps(report,indent=2));print(report)
finally:
 server.shutdown();server.server_close();fixture.unlink(missing_ok=True)
