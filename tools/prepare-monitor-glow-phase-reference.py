"""Isolated reference build hooks; original source first sealed. Not runtime."""
from pathlib import Path
import sys, hashlib, shutil, json
root=Path(sys.argv[1]);untouched=Path(sys.argv[2]);out=Path(sys.argv[3])
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def sha(b):return hashlib.sha256(b).hexdigest()
sys.path.insert(0,"tools")
from renderer_acceptance import artifact
origin=artifact(untouched)
assert origin["revision"]=="66848c480d9c" and origin["main_sha256"]=="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d",origin
pins={"src/rooms/study/study.js":"2f82fb214667bb6eb937f044d72bdf237f47d1c2","src/engine/render/radial-light.js":"208198b090880126eabc3a7875cc0265cf3a9c33","src/engine/render/paint-room-visual.js":"4d9ac44540e3cc322e86f9d9115c568c5062f71b","src/rooms/study/monitor-motion.js":"39a1aa9b2c40e44dcaa0187b123b1f95fc322209"}
for p,h in pins.items():assert blob((root/p).read_bytes())==h,p
changes={}
p=root/"src/engine/render/paint-room-visual.js";s=p.read_text();anchor="  const {id,c,w}=o;"
assert s.count(anchor)==1
s=s.replace(anchor,anchor+"""
  // Isolated authoring capture: same registered native painter/context, no RAF.
  if(['monitor-glow','hanging-pot','desk-keyboard-left'].includes(id)&&!c.captureExactRoomPhase)Object.defineProperty(c,'captureExactRoomPhase',{value:(t,a)=>{
   if(!Number.isFinite(t)||t<0||!Number.isFinite(a)||a<0)throw Error('Invalid explicit native phase');
   paint(o,t,a,true);
   return {id,t,age:a,width:c.width,height:c.height,density:o.density};
  }});
""")
p.write_text(s);changes[str(p.relative_to(root))]=blob(p.read_bytes())
p=root/"src/rooms/study/monitor-motion.js";s=p.read_text();anchor=" function sync(){\n  const active=toggle.checked"
assert s.count(anchor)==1
s=s.replace(anchor,""" // Isolated diagnostic hook on actual original mounted monitor source.
 let frozenCapture=false;
 overlay.captureNativeMonitorPhase=({t,activationAt=-10,enabled=true})=>{
  if(!Number.isFinite(t)||t<0||!Number.isFinite(activationAt)||activationAt>t||typeof enabled!=='boolean'||direct||priming||!im.complete||im.naturalWidth!==771)throw Error('Invalid exact monitor capture');
  if(!overlay.style.width||getComputedStyle(im).zIndex!==overlay.style.zIndex)throw Error('Original monitor geometry not registered');
  frozenCapture=true;
  if(timer!==null){cancelSceneFrame(timer);timer=null;}
  sessionTime=t;activation=activationAt;overlay.hidden=!enabled;
  if(enabled)paint();
  return {time:sessionTime,activation,enabled,width:overlay.width,height:overlay.height};
 };
 function sync(){
  if(frozenCapture)return;
  const active=toggle.checked""")
p.write_text(s);changes[str(p.relative_to(root))]=blob(p.read_bytes())
out.write_text(json.dumps({"original":origin,"sourcePins":pins,"diagnosticChanges":changes},indent=2))
