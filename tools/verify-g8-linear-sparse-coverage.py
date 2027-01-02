"""Verify exact true alpha pixels and transparent guard of every selected cropped source."""
import hashlib,json,pathlib,sys
from PIL import Image,ImageChops,ImageDraw
P=pathlib.Path;root=P(sys.argv[1]);plan=json.loads(P(sys.argv[2]).read_text());manifest=json.loads((root/"frozen-art-manifest.json").read_text());pins={row["destination"]:row["sha256"] for row in manifest["files"]}
pins["test/study-workshop-variant/table-consolidated-2.webp"]="2b8de19c588235db6b7c07c5fb0048938c26fbd21630926723efa9af71736450"
for row in plan["rows"]:
 id=row["id"];dest="test/study-workshop-variant/table-consolidated-2.webp" if id=="table-consolidated-2" else "test/"+id+".webp";f=root/dest
 assert hashlib.sha256(f.read_bytes()).hexdigest()==pins[dest],id
 im=Image.open(f).convert("RGBA");alpha=im.getchannel("A");w,h=im.size;assert [w,h]==row["sizes"]
 coverage=Image.new("L",(w,h),0);safe=Image.new("L",(w,h),0);draw=ImageDraw.Draw(coverage);guard=ImageDraw.Draw(safe)
 for crop in row["crops"]:
  x,y,cw,ch=crop["source"];assert 0<=x<x+cw<=w and 0<=y<y+ch<=h
  draw.rectangle((x,y,x+cw-1,y+ch-1),fill=255)
  x0,y0=x+(2 if x else 0),y+(2 if y else 0);x1,y1=x+cw-(2 if x+cw<w else 0)-1,y+ch-(2 if y+ch<h else 0)-1
  assert x1>=x0 and y1>=y0
  guard.rectangle((x0,y0,x1,y1),fill=255)
 assert ImageChops.multiply(alpha,ImageChops.invert(coverage)).getbbox() is None,("uncovered original alpha",id)
 assert ImageChops.multiply(alpha,ImageChops.invert(safe)).getbbox() is None,("nontransparent interpolation guard",id)
 print("SOURCE_COVERAGE",id,"exact all alpha pixels and two-texel guard")
print("SOURCE_SPARSE_STATS",json.dumps(plan["stats"]))
