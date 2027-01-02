"""Exact pinned original gear capture. Separate G8 branch, no publication."""
import argparse,hashlib,sys
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("bake",type=Path);p.add_argument("native",type=Path);p.add_argument("frozen",type=Path);p.add_argument("reference",type=Path);p.add_argument("out",type=Path);p.add_argument("probe",type=Path);p.add_argument("composed",type=Path)
a=p.parse_args();bake=a.bake.resolve();native=a.native.resolve();out=a.out.resolve();raw=bake.read_bytes()
assert hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()=="9da907959aa2b3936bf596255e3182e8d9827b33"
prefix,marker,_=raw.decode().partition("    def capture(name, css, allow_empty=False):")
assert marker and 'data["captureMembers"]' in prefix
launch='b = pw.chromium.launch(channel="chrome")';assert prefix.count(launch)==1
prefix=prefix.replace(launch,'b = pw.chromium.launch(channel="chrome",headless=False)')
payload=(Path(__file__).parent/"capture-lab-gear-tail.inc").read_text()
sys.path.insert(0,str(bake.parent))
sys.argv=[str(bake),str(native),"--effects","--pond","--animals","--cat","--ui","--media","--seats","--printer","--mugs","--mailbox","--journal","--shelves","--desk","--garden-seat","--stools","--clock","--orrery","--exterior","--telescope","--kitchen-actors","--out",str(out)]
exec(compile(prefix+payload,str(bake)+"#lab-gear","exec"),{"__name__":"__main__","G8_ART":a.frozen.resolve(),"NATIVE_SOURCE":a.reference.resolve(),"PROBE":a.probe.resolve(),"COMPOSED":a.composed.resolve()})
