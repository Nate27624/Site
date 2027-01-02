"""Strict source-order authoring proof for GPU-resident dome and rail endpoint interpolation."""
import base64,hashlib,io,json,pathlib,sys,shutil,subprocess,math,zipfile
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path;sha=lambda b:hashlib.sha256(b).hexdigest()
sys.path.insert(0,str(P("native/tools").resolve()))
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
src=P("native/candidate-site").resolve();dst=P("native/rail-proof-site").resolve();info=json.loads((src/"build-info.json").read_text())
assert info["revision"]=="66848c480d9c";original=sha((src/info["main"]).read_bytes());assert original=="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d"
shutil.copytree(src,dst)
path="src/rooms/observatory/observatory-instruments.js";p=dst/path;before=p.read_text();assert sha(p.read_bytes())==sha((P("native")/path).read_bytes())
needle="sprite('observatory-rail','Observatory • curved balustrade'";assert before.count(needle)==1
p.write_text(before.replace(needle,P("harness/tools/g8-observatory-rail-probe.js").read_text()+"\n"+needle))
subprocess.run([str(P("native/node_modules/.bin/esbuild").resolve()),"src/app/main.js","--bundle","--format=esm","--target=es2022","--platform=browser","--minify","--legal-comments=eof","--outfile="+info["main"]],cwd=dst,check=True)
assert sha((src/info["main"]).read_bytes())==original and sha((dst/info["main"]).read_bytes())!=original
server=server_for(dst);out=P("_endpoints");out.mkdir()
frozen=P("harness/labs/world/art/frozen-c75");plate=frozen/"base-consolidated-0.webp";assert sha(plate.read_bytes())=="9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3"
world=json.loads((frozen/"world.json").read_text())
rows=[x for x in world["captureMembers"] if x["capture"] in ("base-1","base-2","base-3")]
rect=(811,76,1527,503);local=(750,54,1466,481);W,H=716,427
canonical=Image.open(plate).convert("RGBA").crop(local);assert canonical.size==(W,H)
halos=[(205,310,269,372),(415,310,479,372)] # 3px guards around exact original 38-unit halo bounds in captured plane
assert halos[0][2]<halos[1][0]
def png(p):return Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA")
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel="chrome");p=browser.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 p.add_init_script("""const raf=requestAnimationFrame;window.requestAnimationFrame=f=>raf(t=>{if(!window.stopFrames)f(t)});""")
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function(READY,timeout=120000);p.wait_for_function("document.querySelector('#layered-blossom-tree').dataset.swayReady==='true'");p.wait_for_timeout(1500)
 p.evaluate("""window.stopFrames=true;document.getAnimations().forEach(a=>{a.pause();if(a.animationName==='realm-water-fall')a.currentTime=0});document.querySelector('#kitchen-sprites canvas[data-motion=clock-face]').style.opacity='0';document.querySelectorAll('[data-kitchen-part^=cherry-stool-],[data-kitchen-part^=hanging-pan-],[data-kitchen-part=refrigerator-door]').forEach(c=>c.style.opacity='0')""")
 p.evaluate("""rows=>{const s=document.querySelector('#layered-stage'),groups=new Map(rows.map(x=>[x.id,x]));for(const e of document.querySelectorAll('body *'))if(!e.contains(s)&&!s.contains(e))e.style.setProperty('display','none','important');document.querySelector('#daily-deep-dive')?.remove();for(const e of s.children)e.dataset.band=groups.get(e.id)?.capture??'none';}""",rows)
 p.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
 def render(ms,t,alpha=None):
  state=p.evaluate("""a=>{const e=document.querySelector('#layered-dome-lights'),q=e.getAnimations().find(x=>x.animationName==='realm-dome-twinkle');if(!q)throw Error('Expected original CSS twinkle');q.currentTime=a.ms;q.pause();if(!__nativeRailAt(a.t,a.alpha))throw Error('Rail source paint');return {opacity:+getComputedStyle(e).opacity,time:q.currentTime};}""",dict(ms=ms,t=t,alpha=alpha))
  result=Image.new("RGBA",(2100,1293))
  for n in ("base-1","base-2","base-3"):
   rule=p.add_style_tag(content=f'#layered-stage > :not([data-band="{n}"]){{opacity:0!important}}');p.wait_for_timeout(120);result=Image.alpha_composite(result,png(p));rule.evaluate("e=>e.remove()")
  return state,result.crop(rect)
 p.evaluate("""()=>{const q=document.querySelector('#layered-dome-lights').getAnimations()[0];q.currentTime=4000;q.pause()}""")
 only_rule=p.add_style_tag(content="#layered-stage > :not(#layered-dome-lights){opacity:0!important}");p.wait_for_timeout(120);mask=png(p).crop(rect).getchannel("A").point(lambda x:255 if x else 0);only_rule.evaluate("e=>e.remove()")
 for box in halos:mask.paste(255,box)
 ends={}
 for ms in (0,4000):
  for value in (.52,.60):
   state,image=render(ms,0,[value,value]);assert state["opacity"]==(.94 if ms==0 else 1)
   ends[ms,value]=image
   image.save(out/(f"source-{ms}-{value}.png"))
 # Source halo supports cannot leak outside their authored bounding crop.
 for ms in (0,4000):
  lowImage,highImage=ends[ms,.52],ends[ms,.60];d=ImageChops.difference(lowImage,highImage)
  for box in halos:d.paste((0,0,0,0),box)
  assert not any(x.getbbox() for x in d.split()),"Authored halo changes escaped crop"
 coords=[];m=mask.load()
 for y in range(H):
  for x in range(W):
   if m[x,y]:
    which=next((i for i,r in enumerate(halos) if r[0]<=x<r[2] and r[1]<=y<r[3]),-1)
    coords.append((y*W+x,which))
 def pm(q):return tuple(round(q[i]*q[3]/255) for i in range(3))+(q[3],)
 pix={k:[pm(q) for q in v.getdata()] for k,v in ends.items()}
 report={"source":original,"nativeCommit":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","rect":local,"haloRects":halos,"maskedPixels":len(coords),"samples":[],"pass":False}
 for i,(ms,t) in enumerate([(0,0),(500,.37),(1000,1.11),(2000,2.23),(3000,4.61),(4000,6.89),(5000,8.2),(6000,10.11),(7000,12.8),(8000,19.21)]):
  state,ref=render(ms,t);a=(state["opacity"]-.94)/.06;weights=[(.56+.04*math.sin(t+x)-.52)/.08 for x in (670,810)]
  actual=list(ref.getdata());errors=[]
  for j,which in coords:
   railMix=weights[which] if which>=0 else 0;v=pm(actual[j])
   for k in range(4):
    low=pix[0,.52][j][k]*(1-railMix)+pix[0,.60][j][k]*railMix;high=pix[4000,.52][j][k]*(1-railMix)+pix[4000,.60][j][k]*railMix
    errors.append(abs(v[k]-round(low*(1-a)+high*a)))
  errors.sort();r=dict(ms=ms,t=t,opacity=state["opacity"],railWeights=weights,mean=sum(errors)/len(errors),p95=errors[int(.95*len(errors))],p99=errors[int(.99*len(errors))],peak=max(errors));report["samples"].append(r);print("DOME_ENDPOINT_SAMPLE",json.dumps(r),flush=True)
 browser.close()
server.shutdown();server.server_close()
# Retain canonical exactly beyond the captured pane support and two original halo crops.
# Four endpoint textures use two full patches with only local high-halo alternates.
mask.save(out/"mask.png")
atlas=Image.new("RGBA",(1024,1024));slots=[]
for i,ms in enumerate((0,4000)):
 base=canonical.copy();base.paste(ends[ms,.52],(0,0),mask);dest=(1,1+i*(H+2));atlas.paste(base,dest);slots.append(dict(ms=ms,rail=.52,rect=[0,0,W,H],atlas=[*dest,W,H]))
 assert all(m or a==b for a,b,m in zip(canonical.getdata(),base.getdata(),mask.getdata()))
 for n,box in enumerate(halos):
  alt=ends[ms,.60].crop(box);x=721+n*66;y=1+i*64;atlas.paste(alt,(x,y));slots.append(dict(ms=ms,rail=.60,which=n,rect=list(box),atlas=[x,y,alt.width,alt.height]))
atlas=atlas.crop((0,0,853,2*H+4));atlas.save(out/"dome-rail-endpoints.webp",lossless=True,exact=True,method=2);assert Image.open(out/"dome-rail-endpoints.webp").convert("RGBA").tobytes()==atlas.tobytes()
report.update({"atlas":{"size":atlas.size,"bytes":(out/"dome-rail-endpoints.webp").stat().st_size,"sha256":sha((out/"dome-rail-endpoints.webp").read_bytes()),"slots":slots},"pass":all(q["mean"]<=.8 and q["p95"]<=3 and q["peak"]<=10 for q in report["samples"])})
(out/"report.json").write_text(json.dumps(report,indent=2));print("DOME_ENDPOINTS",json.dumps(report),flush=True)
assert report["pass"],report
