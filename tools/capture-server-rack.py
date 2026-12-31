"""Capture-only exact native server-rack LED backing (one headed Windows browser).
Pinned 465a3e native source and c75 staged artifact; no runtime/public changes.
"""
import argparse,hashlib,sys
from pathlib import Path

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("bake",type=Path);p.add_argument("native",type=Path);p.add_argument("frozen",type=Path);p.add_argument("out",type=Path)
a=p.parse_args()
bake=a.bake.resolve();native=a.native.resolve();frozen=a.frozen.resolve();out=a.out.resolve()
raw=bake.read_bytes()
assert hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()=="9da907959aa2b3936bf596255e3182e8d9827b33","Unknown world bake source"
prefix,marker,_=raw.decode().partition("    def capture(name, css, allow_empty=False):")
assert marker and 'data["captureMembers"]' in prefix
# Preserve every bake input and the existing source ordering/clock/viewport.
# Explicitly change only launch headlessness so this is a headed Windows capture.
launch='b = pw.chromium.launch(channel="chrome")'
assert prefix.count(launch)==1
prefix=prefix.replace(launch,'b = pw.chromium.launch(channel="chrome",headless=False)')
payload=(Path(__file__).parent/"capture-server-rack-tail.inc").read_text()
sys.path.insert(0,str(bake.parent))
sys.argv=[str(bake),str(native),"--effects","--pond","--animals","--cat","--ui","--media","--seats","--printer","--mugs","--mailbox","--journal","--shelves","--desk","--garden-seat","--stools","--clock","--orrery","--exterior","--telescope","--kitchen-actors","--out",str(out)]
exec(compile(prefix+payload,str(bake)+"#server-rack-authoring","exec"),{"__name__":"__main__","FROZEN_ARTIFACT":frozen})
