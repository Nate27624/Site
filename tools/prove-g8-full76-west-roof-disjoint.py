import pathlib,hashlib,json
from PIL import Image,ImageChops,ImageFilter
P=pathlib.Path
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
base=P("patch/labs/world/art/frozen-c75")
w0=Image.open(base/"base-0.webp").convert("RGBA")
w1=Image.open(P("generated-west/base-0.webp")).convert("RGBA")
s0=Image.open(base/"base-consolidated-0.webp").convert("RGBA")
s1=Image.open("_combined/test/sakura-variant/base-consolidated-0.webp").convert("RGBA")
assert sha(base/"base-0.webp")=="175653637141293cbd594b7236ef267de7fea0119053b67f222f82c6eb08aaf1"
assert sha(P("generated-west/base-0.webp"))=="4a9e24d7e288032d15fedd862ce4dba73942bb1423e04a39fbedb8748f824129"
assert sha(base/"base-consolidated-0.webp")=="9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3"
assert sha(P("_combined/test/sakura-variant/base-consolidated-0.webp"))=="aef1f7d3c17f9ee72d7b25748dde2f808e661f6b25db85d38a9d4c7109dcef05"
def mask(a,b):
 d=ImageChops.difference(a,b);channels=d.split();return ImageChops.lighter(ImageChops.lighter(channels[0],channels[1]),ImageChops.lighter(channels[2],channels[3])).point(lambda k:255 if k else 0)
w=mask(w0,w1);s=mask(s0,s1)
assert w.getbbox()[2]<=132 and w.getbbox()[3]<=239
assert w0.crop((1879,108,1990,276)).tobytes()==w1.crop((1879,108,1990,276)).tobytes()
assert w1.tobytes()==Image.open("_combined/test/west-isle-variant/base-0.webp").convert("RGBA").tobytes()
assert s.getbbox()==(1830,937,1977,1132)
assert s0.crop((748,52,1468,483)).tobytes()==s1.crop((748,52,1468,483)).tobytes()
# map source layer origin offsets from exact original frozen map.
m=json.loads((base/"world.json").read_text());layers={a[0]:a[1:] for a in m["layers"]}
assert layers["base-0"]==[55,206,2045,482] and layers["base-consolidated-0"]==[61,22,2058,1262]
canvas=(2150,1400)
def proj(mask,x,y):
 b=Image.new("L",canvas);b.paste(mask,(x,y));return b.filter(ImageFilter.MaxFilter(5))
wm=proj(w,55,206);sm=proj(s,61,22)
# Full roof guarded rectangle (stronger than exact stencil mask) in same capture coordinates.
rm=Image.new("L",canvas);rm.paste(255,(809,74,1529,505))
def overlap(a,b):return sum(k>0 for k in ImageChops.multiply(a,b).getdata())
assert overlap(wm,sm)==overlap(wm,rm)==overlap(sm,rm)==0
# authored active host is confined to west original local host, which is also disjoint.
assert 55+132+2<809 and 55+132+2<61+1830-2
print("WEST_SAKURA_ROOF_DISJOINT",json.dumps({"west":w.getbbox(),"sakura":s.getbbox(),"roofGuard":[809,74,1529,505],"eastExact":True,"overlaps":[0,0,0],"westPixels":sum(k>0 for k in w.getdata()),"sakuraPixels":sum(k>0 for k in s.getdata()),"westSHA":sha(P("generated-west/base-0.webp"))}))
