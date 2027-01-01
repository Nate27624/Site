"""Private monitor-only proof on exact combined product and corrected G6 options; no product edits."""
import sys,pathlib,subprocess,hashlib,json
root=pathlib.Path(__file__).resolve().parents[1];out=pathlib.Path(sys.argv[1]).resolve()
def git(*a):return subprocess.check_output(["git",*a],cwd=root,text=True).strip()
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
COMBINED="4912ce6da2e8f4c931facf7c3e6b469d33fa7a5e";NORMAL="d29cb2bd1bccc08e48d3c46f6fbc9430a9327e0b"
assert git("rev-parse","HEAD^^")==NORMAL and git("rev-parse","HEAD^")=="1fb0075b4152a83b432b11806cef9fea7c1d70af"
assert set(git("diff","--name-only",NORMAL,"HEAD").splitlines())=={"tools/stage_native_monitor_crop_actual.py","tools/world_native_monitor_crop_actual.py",".github/workflows/native-monitor-crop-actual.yml","tests/native-monitor-crop-atomic-source.mjs","labs/world/native-persistent-screen-batch.js","labs/world/gpu-packed-backend.js","labs/world/native-provisional-combined-actual-entry.js"}
entry="labs/world/native-packed-sky-regression-normal-entry.js"
assert git("rev-parse","HEAD:"+entry)=="4304b8898a55f3245829e241a75b715146f3564b"
e=(root/entry).read_text();assert all(k in e for k in ["includeMonitorRaster:true","includePersistentScreens:true","includeTypedWii:true","includeLabPuppy:true","continuousCustomPointer:true","includePlayerExhaust:true","privatePortalOpening:true"])
subprocess.run([sys.executable,str(root/"tools/stage_native_provisional_combined.py"),str(out)],check=True)
m=json.loads((out/"combined-inventory.json").read_bytes())
graph=m["graphs"]["native-provisional-combined-actual"];assert all(git("rev-parse","HEAD:"+p)==git("rev-parse",NORMAL+":"+p) for p in graph if p not in {"labs/world/native-persistent-screen-batch.js","labs/world/gpu-packed-backend.js","labs/world/native-provisional-combined-actual-entry.js"})
different=[p for p in graph if git("rev-parse",NORMAL+":"+p)!=git("rev-parse",COMBINED+":"+p)]
assert set(different)<={"labs/world/native-entry-profile.js","labs/world/native-world-runtime.js"},different
assert git("rev-parse","HEAD:labs/world/native-world-runtime.js")=="8143a2babdc84179f0bb2ab66a0458015573cafe"
entry2=root/"labs/world/native-provisional-combined-actual-entry.js";s=entry2.read_text()
assert all(k in s for k in ["includeMonitorRaster:true","includePersistentScreens:true","includeTypedWii:true","includeLabPuppy:dog","continuousCustomPointer:true","includePlayerExhaust:true","privatePortalOpening:true"])
original=root/"src/rooms/study/monitor-motion.js";raw=original.read_bytes();assert blob(raw)=="39a1aa9b2c40e44dcaa0187b123b1f95fc322209"
s=raw.decode();body="function chart(t,response){"+s.split("function chart(t,response){",1)[1].split("function paintSurface(target,box,draws,pose)",1)[0]
assert "function terminal(t,response)" in body and "function mascot(t)" in body and "ctx.drawImage(im,562,64,121,113" in body
(out/"test/monitor-literal.json").write_text(json.dumps({"source":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","blob":blob(raw),"bodySHA256":sha(body.encode()),"body":body}))
print(json.dumps({"combined":COMBINED,"normal":NORMAL,"combinedGraphFiles":len(graph),"originalMonitorBlob":blob(raw),"literalSHA256":sha(body.encode()),"physicalDeviceVerified":False}))
