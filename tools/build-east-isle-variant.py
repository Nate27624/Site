"""Compose the exact authored east clean support into already-selected west base.
Only final plate is exposed to runtime; original RAW sky and other sources untouched."""
import pathlib,hashlib,json,shutil,sys,zipfile,io
from PIL import Image
P=pathlib.Path;sha=lambda b:hashlib.sha256(b).hexdigest()
def main(stage,capture,atlasZip):
 stage,capture,atlasZip=map(P,(stage,capture,atlasZip));parent=stage/"test/west-isle-variant/base-0.webp";raw=parent.read_bytes()
 assert sha(raw)=="4a9e24d7e288032d15fedd862ce4dba73942bb1423e04a39fbedb8748f824129" and len(raw)==12450
 base=Image.open(io.BytesIO(raw)).convert("RGBA");assert base.size==(1990,276)
 cap=capture/"labs/world/art/optional-outer-isles";r=(1879,108,1990,276);clear=(cap/"east-isle-clean.png").read_bytes();under=(cap/"east-isle-under.png").read_bytes();old=(cap/"east-isle-parent.png").read_bytes()
 assert sha(clear)==sha(under)=="bab7d23a5e4898a09a81d9eef66f94bab5f7feb5c3429360bf5cbfba2cb6cdf1" and sha(old)=="ef1c5e8b879c6a75197c99c88147872262347b217e53fd8112516246342b097e"
 clearImg=Image.open(io.BytesIO(clear)).convert("RGBA");assert clearImg.getchannel("A").getbbox() is None and base.crop(r).tobytes()==Image.open(io.BytesIO(old)).convert("RGBA").tobytes()
 result=base.copy();result.paste(clearImg,r[:2]);assert sha(result.tobytes())=="51f5d224eafab93d477a5143f9f9a0c8f6426032902f7abc9d3a661f9f3d3bf0"
 dest=stage/"test/east-isle-variant";dest.mkdir(parents=True,exist_ok=False);plate=dest/"base-0.webp";result.save(plate,lossless=True,method=2,exact=True)
 assert sha(plate.read_bytes())=="2a05a2a72aa77d6b481cc0a960e60dc524382334a359cc473cd5a6d4b4e305f5" and plate.stat().st_size==848 and Image.open(plate).convert("RGBA").tobytes()==result.tobytes()
 raw=atlasZip.read_bytes();assert sha(raw)=="484ba4a3be0808d408e692a4ccb508cfadb3fa18dd372c0117a9eeeff16e5030"
 with zipfile.ZipFile(io.BytesIO(raw)) as z:
  name="east-isle-authored-body-atlas.png";asset=z.read(name);assert sha(asset)=="f87df0eb753e7fc3486bf99842d889973f92d1e94af3e904d6f0f1b79bc073a5" and len(asset)==41839;body=Image.open(io.BytesIO(asset)).convert("RGBA");assert body.size==(79,544) and sha(body.tobytes())=="a1ac8734aa81c8e1a597d9f400f2f58aa1cbad50125447e1381ad01f36cc7864";(dest/name).write_bytes(asset)
 water=cap/"east-isle-water-source.png";assert sha(water.read_bytes())=="4f3cf08076578803013541f3f37c6c5f595ebc521f53924e381ad84f3fbc4b36" and water.stat().st_size==8271;shutil.copy2(water,dest/water.name)
 # Predecessors remain files for independently immutable source checking only.
 # Candidate never requests them: remove obsolete selected base from candidate stage.
 parent.unlink()
 print("SEALED_EAST_VARIANT",json.dumps({"plateSHA256":sha(plate.read_bytes()),"bodySHA256":sha(asset),"waterSHA256":sha(water.read_bytes()),"outsideSupport":0,"underOccupied":0,"decodedAlphaBBox":result.getchannel("A").getbbox(),"totalBytes":sum(p.stat().st_size for p in dest.iterdir())}))
if __name__=="__main__":main(*sys.argv[1:])
