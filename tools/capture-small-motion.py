"""Exact native small-motion backing capture wrapper (authoring only).
Run from e236 checkout with original tools/world_bake.py (hash guarded), a
built exact 465a3e04 reference site, and immutable e236 stage18269481375.
Does not publish, modify checkout, or regenerate unrelated stage artwork.
"""
import argparse,hashlib,json,sys
from pathlib import Path

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("bake",type=Path);p.add_argument("native",type=Path);p.add_argument("frozen",type=Path);p.add_argument("out",type=Path)
p.add_argument("--targets",choices=["rocket","puppy","both"],default="both")
a=p.parse_args()
bake=a.bake.resolve();native=a.native.resolve();frozen=a.frozen.resolve();out=a.out.resolve()
raw=bake.read_bytes()
assert hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()=="9da907959aa2b3936bf596255e3182e8d9827b33","Unknown world bake source"
prefix,marker,_=raw.decode().partition("    def capture(name, css, allow_empty=False):")
assert marker and "data[\"captureMembers\"]" in prefix
# Reuse original exact source registration and native READY, QUERY, viewport,
# density, freeze, placeholders, tags, and effect exclusions. Only replace
# screenshot/export portion. This is not a second in-game renderer.
payload=(Path(__file__).parent/"capture-small-motion-tail.inc").read_text()
sys.path.insert(0,str(bake.parent))
sys.argv=[str(bake),str(native),"--effects","--pond","--animals","--cat","--ui","--media","--seats","--printer","--mugs","--mailbox","--journal","--shelves","--desk","--garden-seat","--stools","--clock","--orrery","--exterior","--telescope","--kitchen-actors","--out",str(out)]
exec(compile(prefix+payload,str(bake)+"#small-motion-authoring","exec"),{"__name__":"__main__","FROZEN_ARTIFACT":frozen,"TARGETS":("rocket","puppy") if a.targets=="both" else (a.targets,)})
