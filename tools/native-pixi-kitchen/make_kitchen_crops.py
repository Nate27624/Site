#!/usr/bin/env python3
"""Offline immutable kitchen static crop. Inputs are original staged files, not network."""
import argparse, hashlib, json
from pathlib import Path
from PIL import Image, __version__ as pillow_version
DATA = json.loads(r'''{"sky":{"originalSize":[1344,756],"rect":[300,193,175,187],"sourcePath":"assets/layered/sky.webp","originalSha":"89d1d7d6e8ba25e8a73052bad11d002be57f082e218da30ea29bf5a7821e2458","asset":["sky-kitchen-crop.png",175,187,"a4e00cd69a1e9cb37a4f4b3623731fbb878c17f8a9fd450f5165efb9df59d882"],"encoded":49341,"originalEncoded":161628,"pixelsSha":"3b3808f1d0915d1a6a351dd87e2c2a8d91f1606a621d01ff809e39d6076a4c38"},"base-consolidated-0":{"originalSize":[1997,1240],"rect":[297,282,322,344],"sourcePath":"test/base-consolidated-0.webp","originalSha":"9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3","asset":["base-consolidated-0-kitchen-crop.png",322,344,"cc2f40680110309d7ac83d5a14bb3a80b0fc9cac52c3a3d3cf95ebfc1cc0bf22"],"encoded":197042,"originalEncoded":2190550,"pixelsSha":"ed86c9135bb21fcdcb3156278ac06e6155c10ed2f769eee4ac64876bb00ee57a"},"house-3":{"originalSize":[956,650],"rect":[100,99,322,344],"sourcePath":"test/house-3.webp","originalSha":"86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7","asset":["house-3-kitchen-crop.png",322,344,"0578656a4f02584e8de7d4d4f84b160198413fd7f600c16f856a8991580f1a8d"],"encoded":11556,"originalEncoded":176978,"pixelsSha":"d914e8e18a268751dde7f949624e971a7720c1026ea2f02df21cf98f10afe71c"},"sofa-0":{"originalSize":[534,200],"rect":[0,0,161,75],"sourcePath":"test/sofa-0.webp","originalSha":"b66004a172ef105c6df14874469a8a8e9a4404a628acdc73ff83fdb6cc7cba6a","asset":["sofa-0-kitchen-crop.png",161,75,"ac82c875ab0a2921f2709474405668f7ae5552417000e0f5df19ac1317faf5b7"],"encoded":12726,"originalEncoded":81652,"pixelsSha":"48d16874c1bccef7796d3fa7b5f6e84f6e5b88e5216dd4e32d010e33a43f1e67"},"table-consolidated-2":{"originalSize":[1793,957],"rect":[199,85,322,344],"sourcePath":"test/table-consolidated-2.webp","originalSha":"7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425","asset":["table-consolidated-2-kitchen-crop.png",322,344,"b0cddf600536b651e0818236b89de6e3f9eb81191f6e7cfc6c5f6e21cc59a72b"],"encoded":684,"originalEncoded":594216,"pixelsSha":"d9b157a3fe19da97a3bf6dea764d6b5dd429272c02bd18825b22b53e44806104"}}''')
def sha(b): return hashlib.sha256(b).hexdigest()
def main():
 parser=argparse.ArgumentParser();parser.add_argument("stage",type=Path);parser.add_argument("output",type=Path);parser.add_argument("--verify-existing",action="store_true",help="Verify immutable pinned PNGs without re-encoding");args=parser.parse_args()
 if not args.verify_existing:args.output.mkdir(parents=True,exist_ok=True)
 for key,d in DATA.items():
  source=args.stage/d["sourcePath"]
  if sha(source.read_bytes())!=d["originalSha"]: raise ValueError("Original asset SHA mismatch: "+str(source))
  with Image.open(source) as im:
   if list(im.size)!=d["originalSize"] or getattr(im,"n_frames",1)!=1 or im.info.get("icc_profile"): raise ValueError("Source dimensions/frame/profile mismatch: "+key)
   x,y,w,h=d["rect"]
   rgba=im.convert("RGBA").crop((x,y,x+w,y+h))
  if sha(rgba.tobytes())!=d["pixelsSha"]: raise ValueError("Decoded source crop differs; check Pillow/libwebp decoder version: "+key)
  path=args.output/d["asset"][0]
  if not args.verify_existing:rgba.save(path,format="PNG",compress_level=9)
  elif not path.is_file() or path.is_symlink():raise ValueError("Missing immutable crop: "+key)
  with Image.open(path) as repro:
   if repro.convert("RGBA").tobytes()!=rgba.tobytes():raise ValueError("Crop decoded RGBA differs: "+key)
  if sha(path.read_bytes())!=d["asset"][3]: raise ValueError(("Immutable crop SHA changed: " if args.verify_existing else "PNG encoder changed; use exact pinned output or re-pin only after source-pixel equality: ")+key)
  print(key,path.stat().st_size,sha(path.read_bytes()))
 print("Pillow",pillow_version)
if __name__=="__main__":main()
