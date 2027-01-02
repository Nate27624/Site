"""Compose original stew clean crop over already chosen original Sakura plate.
Exact decoded support and source identity; no runtime or production changes."""
import hashlib,json,pathlib,sys
from PIL import Image,ImageChops,ImageDraw
P=pathlib.Path;sha=lambda b:hashlib.sha256(b).hexdigest()
repo,stage,out=map(P,sys.argv[1:4]);out.mkdir(parents=True,exist_ok=False)
orig=repo/"labs/world/art/frozen-c75/base-consolidated-0.webp";src=repo/"labs/world/art/optional-kitchen-stew"
sakura=stage/"patch/test/sakura-variant/base-consolidated-0.webp"
assert sha(orig.read_bytes())=="9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3"
assert sha(sakura.read_bytes())=="aef1f7d3c17f9ee72d7b25748dde2f808e661f6b25db85d38a9d4c7109dcef05"
asset=src/"clean.png";assert sha(asset.read_bytes())=="cd84e0438dbcceef4a86b896a1417b38fc4627e6e6a9c42e9c851fc9a9a6698b"
A=Image.open(orig).convert("RGBA");B=Image.open(sakura).convert("RGBA");patch=Image.open(asset).convert("RGBA")
stewROI=(397,348,492,463);sakuraROI=(1821,919,1982,1141)
assert A.size==B.size==(1997,1240) and patch.size==(95,115)
S=A.copy();S.paste(patch,stewROI[:2]);C=B.copy();C.paste(patch,stewROI[:2])
def maskDiff(a,b):
 d=ImageChops.difference(a,b)
 return ImageChops.lighter(ImageChops.lighter(d.getchannel("R"),d.getchannel("G")),ImageChops.lighter(d.getchannel("B"),d.getchannel("A"))).point(lambda x:255 if x else 0)
ma=maskDiff(A,S);mb=maskDiff(A,B);union=ImageChops.lighter(ma,mb);ov=ImageChops.multiply(ma,mb)
assert ma.getbbox() and mb.getbbox() and not ov.getbbox()
assert A.crop(stewROI).tobytes()==B.crop(stewROI).tobytes()
assert B.crop(sakuraROI).tobytes()==C.crop(sakuraROI).tobytes()
assert ImageChops.multiply(maskDiff(A,C),ImageChops.invert(union)).getbbox() is None
assert maskDiff(B,C).tobytes()==ma.tobytes()
const=out/"canonical-stew.webp";S.save(const,format="WEBP",lossless=True,exact=True,method=2)
assert sha(const.read_bytes())=="68b5a68f25fcab9cf63af94dd5ccf3d00ed502152c0d65bd0f31d384967a80eb"
dest=out/"base-consolidated-0.webp";C.save(dest,format="WEBP",lossless=True,exact=True,method=2)
assert Image.open(dest).convert("RGBA").tobytes()==C.tobytes()
report={"pass":True,"sourceCapture":53265916760,"sourceArtifact":18452931441,"stewSupportPixels":ma.histogram()[255],"sakuraSupportPixels":mb.histogram()[255],"overlap":0,"outsideUnionPeak":0,"stewROI":stewROI,"sakuraROI":sakuraROI,"composed":{"sha256":sha(dest.read_bytes()),"bytes":dest.stat().st_size,"dimensions":[1997,1240]}}
(out/"compose-receipt.json").write_text(json.dumps(report,indent=2));print("COMPOSE_STEW",json.dumps(report),flush=True)
