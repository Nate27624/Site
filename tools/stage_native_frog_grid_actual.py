"""Private actual frog-grid candidate staging from exact frozen art, no public output."""
import sys, subprocess, pathlib, shutil, hashlib, json, re
from packed_yuv_sky_probe import decode_planes,pack_planes,rowdelta_sidecar,SIDECAR_SHA,PACK_SHA
repo=pathlib.Path(__file__).resolve().parents[1]
out=pathlib.Path(sys.argv[1]).resolve()
def sha(x):return hashlib.sha256(x).hexdigest()
assert not out.exists()
subprocess.run([sys.executable,str(repo/"tools/world/materialize-frozen-art.py"),str(repo),str(out)],check=True)
manifest=repo/"labs/world/art/frozen-c75/full-world-manifest.json"
shutil.copyfile(manifest,out/"frozen-art-manifest.json")
assert sha(manifest.read_bytes())=="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
planes=decode_planes((out/"assets/layered/sky.webp").read_bytes(),manifest.read_bytes())
payload=rowdelta_sidecar(planes)
assert sha(pack_planes(planes))==PACK_SHA and sha(payload)==SIDECAR_SHA
side=out/"test/private/packed-yuv-sky-rowdelta.zlib";side.parent.mkdir(exist_ok=True);side.write_bytes(payload)
glyph=repo/"labs/world/art/native-mailbox-glyphs";shutil.copytree(glyph,out/"test/mail-glyphs")
# Exact local source graph, no dependency download or user entry.
entry=repo/"labs/world/native-packed-frog-grid-actual-entry.js"
queue=[entry];seen=set()
while queue:
 src=queue.pop().resolve()
 rel=src.relative_to(repo)
 if rel in seen:continue
 assert src.is_file() and not src.is_symlink(), rel
 seen.add(rel);dst=out/rel;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(src,dst)
 for m in re.findall(r'(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)["\'](\.[^"\']+\.js)["\']',src.read_text()):queue.append(src.parent/m)
html=(repo/"labs/world/native-packed-frog-grid-actual.html").read_text().replace('src="./native-packed-frog-grid-actual-entry.js"','src="../labs/world/native-packed-frog-grid-actual-entry.js"')
(out/"test/native-packed-frog-grid-actual.html").write_text(html)
print(json.dumps({"modules":len(seen),"privateOnly":True,"frozenArt":True,"sidecar":sha(payload),"entry":sha(entry.read_bytes())}))
