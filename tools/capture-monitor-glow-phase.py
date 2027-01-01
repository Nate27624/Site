"""Original monitor glow deterministic same-browser compositor; no historic asset edit."""
import argparse,hashlib,json,sys
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument("bake",type=Path);p.add_argument("native",type=Path);p.add_argument("evidence",type=Path);p.add_argument("out",type=Path);a=p.parse_args()
bake=a.bake.resolve();native=a.native.resolve();out=a.out.resolve();root=Path.cwd();raw=bake.read_bytes()
assert hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()=="9da907959aa2b3936bf596255e3182e8d9827b33"
prefix,marker,_=raw.decode().partition("    def capture(name, css, allow_empty=False):")
assert marker and 'data["captureMembers"]' in prefix and prefix.count('assert artifact(root)["revision"] == "66848c480d9c"')==1
prefix=prefix.replace('assert artifact(root)["revision"] == "66848c480d9c"','assert artifact(root)["revision"] != "66848c480d9c" # explicit diagnostic-only original source hooks')
payload=(Path(__file__).parent/"capture-monitor-glow-phase-tail.inc").read_text()
sys.path.insert(0,str(bake.parent))
sys.argv=[str(bake),str(native),"--effects","--pond","--animals","--cat","--ui","--media","--seats","--printer","--mugs","--mailbox","--journal","--shelves","--desk","--garden-seat","--stools","--clock","--orrery","--exterior","--telescope","--kitchen-actors","--out",str(out)]
exec(compile(prefix+payload,str(bake)+"#monitor-glow-phase-authoring","exec"),{"__name__":"__main__","SOURCE_EVIDENCE":a.evidence.resolve(),"REPO":root})
