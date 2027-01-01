"""Stage exact provisional combined source. Only loopback diagnostics get software admission."""
import sys,pathlib,subprocess,hashlib,json,re,runpy,shutil
repo=pathlib.Path(__file__).resolve().parents[1];out=pathlib.Path(sys.argv[1]).resolve()
def sha(x):return hashlib.sha256(x).hexdigest()
def git(*a):return subprocess.check_output(["git",*a],cwd=repo,text=True).strip()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
BASE="150b7f1cb3d68cb29a4930c6e39d352bfb4b5d34"
NORMAL="labs/world/native-packed-sky-normal-entry.js"
assert git("rev-parse",BASE+":"+NORMAL)==git("rev-parse","HEAD:"+NORMAL)
assert git("rev-parse",BASE+":labs/world/native-packed-sky-normal.html")==git("rev-parse","HEAD:labs/world/native-packed-sky-normal.html")
assert not out.exists()
# Reuse exact original-art staging and dog pixel fixture.
subprocess.run([sys.executable,str(repo/"tools/stage_native_puppy_actual.py"),str(out)],check=True)
entries=["native-packed-sky-normal","native-provisional-combined-actual"]
graphs={}
for stem in entries:
 entry=repo/f"labs/world/{stem}-entry.js";queue=[entry];seen=set()
 while queue:
  src=queue.pop().resolve();rel=src.relative_to(repo).as_posix()
  if rel in seen:continue
  assert src.is_file() and not src.is_symlink(),rel
  seen.add(rel);b=src.read_bytes();assert git("rev-parse","HEAD:"+rel)==blob(b)
  dst=out/rel;dst.parent.mkdir(parents=True,exist_ok=True)
  if rel=="labs/world/native-provisional-combined-actual-entry.js":
   assert b.count(b"__ACTUAL_COMBINED_COMMIT__")==1
   b=b.replace(b"__ACTUAL_COMBINED_COMMIT__",git("rev-parse","HEAD").encode())
  if dst.exists():assert dst.read_bytes()==b,rel
  else:dst.write_bytes(b)
  for m in re.findall(r'(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)["\'](\.[^"\']+\.js)["\']',src.read_text()):queue.append(src.parent/m)
 html=(repo/f"labs/world/{stem}.html").read_text().replace('src="./'+stem+'-entry.js"','src="../labs/world/'+stem+'-entry.js"')
 (out/f"test/{stem}.html").write_text(html)
 graphs[stem]=sorted(seen)
rows={p.relative_to(out).as_posix():sha(p.read_bytes()) for p in sorted(out.rglob("*")) if p.is_file()}
manifest={"source":git("rev-parse","HEAD"),"tree":git("rev-parse","HEAD^{tree}"),"base":BASE,"normalHardwareEntryUnchanged":True,"privateOnly":True,"catStatus":"independent actual normal and throttled pass; combined recovery under test","dogStatus":"independent actual qualified; combined test required","cursorStatus":"independent named couch and Daily lifecycle qualified; combined verification required","portalStatus":"independent actual prefix ordered/activation/reduced pass; combined opening only","exhaustStatus":"independent strict fractional shader and desktop trusted speed pass; combined verification required","excludedPending":["portal-full-passage-threshold-flight","codex-tab-return","daily-opening-latency","compact-trusted-fast","real-hidden-lifecycle"],"graphs":graphs,"rows":rows,"physicalDeviceVerified":False,"releaseQualified":False}
(out/"combined-inventory.json").write_text(json.dumps(manifest,indent=2,sort_keys=True))
print(json.dumps({k:v for k,v in manifest.items() if k not in ("rows","graphs")}))
