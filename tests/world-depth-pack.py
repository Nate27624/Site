"""Pure depth-pack input/provenance validation without a browser."""
import base64,copy,io,sys
from pathlib import Path
from PIL import Image
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from world_depth_bake import pack

REQUIRED=["workstation","desk-chair","lounge-beanbag","potted-plant","media-console","reading-chair","lab-bench",
          "garden-vines","pond-balustrade","study-balustrade"]
source={"revision":"66848c480d9c","main_sha256":"a"*64}
def png(a):
    im=Image.new("RGBA",(2,2),(0,0,0,255));im.getchannel("A")
    im.putalpha(Image.frombytes("L",(2,2),bytes(a)));f=io.BytesIO();im.save(f,format="PNG");return base64.b64encode(f.getvalue()).decode()
def capture():
    groups=[]
    for id in REQUIRED:
        base=[10,10,20,20];g={"id":id,"kind":"object","base":base,"front":96,
           "planes":[{"id":id,"box":base,"size":[2,2],"natural":[2,2],"sourceType":"IMG","png":png([255,205,139,0])}]}
        if id.endswith(("vines","balustrade")):
            g["kind"]="rail";del g["front"];g.update(width=6,height=46,segments=[[[10,20],[30,20]]])
        groups.append(g)
    return {"rear":[543,193,312,90],"groups":groups,"omitted":[]}
a,b=capture(),capture();b["groups"][0]["planes"][0]["png"]=png([255,150,255,0])
m,raw=pack(a,b,source)
assert len(raw)==40 and list(raw[:4])==[255,150,139,0]
assert m["partialSources"]==[{"id":"workstation","changedPixels":2,"totalPixels":4}]
assert m["groups"][1]["planes"][0]["offset"]==4
for change in [
 lambda a,b:a["groups"].pop(),lambda a,b:b["groups"][0]["planes"][0].update(box=[11,10,20,20]),
 lambda a,b: [g["planes"][0].update(png=png([0,0,0,0])) for g in (a["groups"][0],b["groups"][0])],
]:
    a,b=capture(),capture();change(a,b)
    try:pack(a,b,source)
    except AssertionError:pass
    else:raise AssertionError("Broken capture accepted")
print("Depth authoring pack: exact source geometry, byte offsets, common alpha and missing required silhouettes fail closed PASS")
