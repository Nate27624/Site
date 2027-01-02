"""Original exact c75 dome active support and compositing decomposition (proof only)."""
import base64,hashlib,io,json,pathlib,sys,shutil,subprocess,math
from PIL import Image,ImageChops,ImageFilter
from playwright.sync_api import sync_playwright
P=pathlib.Path;sha=lambda b:hashlib.sha256(b).hexdigest()
sys.path.insert(0,str(P("native/tools").resolve()))
from renderer_acceptance import server_for
from native_device_gate import QUERY,READY
src=P("native/candidate-site").resolve();dst=P("native/dome-rib-composite-site").resolve();info=json.loads((src/"build-info.json").read_text())
assert sha((src/info["main"]).read_bytes())=="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d";shutil.copytree(src,dst)
p=dst/"src/engine/render/layered-editor.js";s=p.read_text();assert p.read_bytes()==(P("native")/"src/engine/render/layered-editor.js").read_bytes();mark="stage.addEventListener('click',e=>{";assert s.count(mark)==1
s=s.replace(mark,'''globalThis.__domeSourceAt=(t,a,mask=false)=>{window.__domeProofMask=mask;try{const o=visuals.get("dome-lights");paint(o,t,a,true);return {png:o.c.toDataURL("image/png").split(",")[1],density:o.density};}finally{window.__domeProofMask=false;}};
'''+mark);p.write_text(s)
p=dst/"src/rooms/observatory/observatory-roof.js";s=p.read_text();assert p.read_bytes()==(P("native")/"src/rooms/observatory/observatory-roof.js").read_bytes()
changes=[("g.fillRect(515,0,473,280);","if(!globalThis.__domeProofMask)g.fillRect(515,0,473,280);"),("g.globalAlpha=.55+.21*sin(t*.81+i);","g.globalAlpha=globalThis.__domeProofMask?1:.55+.21*sin(t*.81+i);"),("g.strokeStyle='#ff7b2845';g.lineWidth=3.4;g.stroke(rib);","if(!globalThis.__domeProofMask){g.strokeStyle='#ff7b2845';g.lineWidth=3.4;g.stroke(rib);"),("g.lineWidth=i<2?1.7:1;g.stroke(rib);","g.lineWidth=i<2?1.7:1;g.stroke(rib);}"),("g.setLineDash([3,22]);","g.setLineDash(globalThis.__domeProofMask?[]:[3,22]);")]
# First fillRect is background; retain destination-in fade unchanged.
for a,b in changes:
 assert s.count(a)>=1,a
 s=s.replace(a,b,1)
p.write_text(s)
p=dst/"src/rooms/observatory/observatory-instruments.js";s=p.read_text();assert p.read_bytes()==(P("native")/"src/rooms/observatory/observatory-instruments.js").read_bytes();mark="sprite('observatory-rail','Observatory • curved balustrade'";assert s.count(mark)==1
p.write_text(s.replace(mark,P("harness/tools/g8-observatory-rail-probe.js").read_text()+"\n"+mark))
subprocess.run([str(P("native/node_modules/.bin/esbuild").resolve()),"src/app/main.js","--bundle","--format=esm","--target=es2022","--platform=browser","--minify","--legal-comments=eof","--outfile="+info["main"]],cwd=dst,check=True)
server=server_for(dst);out=P("_decomp");out.mkdir();report={"source":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","samples":[]}
frozen=P("harness/labs/world/art/frozen-c75");world=json.loads((frozen/"world.json").read_text());rows=[r for r in world["captureMembers"] if r["capture"] in ("base-1","base-2","base-3")]
rect=(811,76,1527,503)
def png(p):return Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA").crop(rect)
def img(q):return Image.open(io.BytesIO(base64.b64decode(q))).convert("RGBA")
def pm(q):return tuple(round(q[i]*q[3]/255) for i in range(3))+(q[3],)
def cmp(a,b,mask=None):
 diffs=[];outside=0
 for i,(x,y) in enumerate(zip(a.getdata(),b.getdata())):
  if mask is not None and not mask[i]:
   if x!=y:outside+=1
   continue
  diffs.extend(abs(v-w) for v,w in zip(pm(x),pm(y)))
 diffs.sort();return {"mean":sum(diffs)/len(diffs),"p95":diffs[int(.95*len(diffs))],"peak":max(diffs),"outside":outside}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel="chrome");p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
  p.add_init_script("const raf=requestAnimationFrame;window.requestAnimationFrame=f=>raf(t=>{if(!window.stopFrames)f(t)});")
  p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function(READY,timeout=120000);p.wait_for_function("document.querySelector('#layered-blossom-tree').dataset.swayReady==='true'");p.wait_for_timeout(1500)
  p.evaluate("""window.stopFrames=true;document.getAnimations().forEach(a=>{a.pause();if(a.animationName==='realm-water-fall')a.currentTime=0});document.querySelector('#kitchen-sprites canvas[data-motion=clock-face]').style.opacity='0';document.querySelectorAll('[data-kitchen-part^=cherry-stool-],[data-kitchen-part^=hanging-pan-],[data-kitchen-part=refrigerator-door]').forEach(c=>c.style.opacity='0')""")
  p.evaluate("""rows=>{const s=document.querySelector('#layered-stage'),groups=new Map(rows.map(x=>[x.id,x]));for(const e of document.querySelectorAll('body *'))if(!e.contains(s)&&!s.contains(e))e.style.setProperty('display','none','important');document.querySelector('#daily-deep-dive')?.remove();for(const e of s.children){const r=groups.get(e.id);e.dataset.band=r?.capture??'none';e.dataset.roofOrder=r?.capture==="base-1"?(r.id==="layered-dome-lights"?"dome":r.z<80||r.z===80&&r.order<76?"lower":"upper"):"none";}}""",rows)
  p.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
  def capture(selector):
   rule=p.add_style_tag(content=f'#layered-stage > :not({selector}){{opacity:0!important}}');p.wait_for_timeout(80);v=png(p);rule.evaluate("e=>e.remove()");return v
  def source(t,a,mask=False):return img(p.evaluate("q=>__domeSourceAt(...q)",[t,a,mask])["png"])
  def phase(ms,t,alpha=None):
   return p.evaluate("""a=>{const e=document.querySelector('#layered-dome-lights'),q=e.getAnimations().find(x=>x.animationName==='realm-dome-twinkle');q.currentTime=a.ms;q.pause();if(!__nativeRailAt(a.t,a.alpha))throw Error('rail source');return +getComputedStyle(e).opacity;}""",dict(ms=ms,t=t,alpha=alpha))
  def project_at(opacity):
   return img(p.evaluate("""a=>{const e=document.querySelector('#layered-dome-lights'),r=e.getBoundingClientRect(),q=document.createElement("canvas");q.width=716;q.height=427;const g=q.getContext("2d",{alpha:true,colorSpace:"srgb",willReadFrequently:true});g.globalAlpha=a;g.drawImage(e,r.left*devicePixelRatio-811,r.top*devicePixelRatio-76,r.width*devicePixelRatio,r.height*devicePixelRatio);return q.toDataURL("image/png").split(",")[1];}""",opacity))
  idle=source(0,3);core=source(0,0,True).getchannel("A");mask=core.point(lambda a:255 if a else 0).filter(ImageFilter.MaxFilter(3));idle.save(out/"dome-idle.png");mask.save(out/"dome-dynamic-mask.png")
  projectedMask=project_at(1).getchannel("A").point(lambda q:255 if q else 0).filter(ImageFilter.MaxFilter(7));projectedMask.save(out/"projected-dynamic-mask.png");report["projectedPixels"]=sum(v>0 for v in projectedMask.getdata())

  report["maskPixels"]=sum(q>0 for q in mask.getdata());report["sourceDimensions"]=idle.size;assert idle.size==(473,280)
  lower=capture('[data-roof-order="lower"]');lower.save(out/"lower.png")
  # These exact retained upper layers are independent of the active dome source.
  upperEnds=[]
  for v in (.52,.60):
   phase(4000,0,[v,v]);upper=capture('[data-roof-order="upper"]')
   for band in ("base-2","base-3"):upper=Image.alpha_composite(upper,capture(f'[data-band="{band}"]'))
   upper.save(out/f"upper-{v}.png");upperEnds.append(upper)
  for i,(ms,t,a) in enumerate([(0,0,0),(500,.135,.135),(1040,2.63,.63),(2040,5.75,1.75),(2990,16.71,.31),(4000,23.7,1.99),(7000,77.77,.777),(8000,123.4,1.44)]):
   raw=source(t,a);raw.save(out/f"active-{i}.png");delta=ImageChops.difference(raw,idle)
   assert not any(x for d,m in zip(delta.getdata(),mask.getdata()) if not m for x in d),"Exact active source escaped geometry-only support"
   opacity=phase(ms,t)
   full=capture('[data-band="base-1"]')
   for band in ("base-2","base-3"):full=Image.alpha_composite(full,capture(f'[data-band="{band}"]'))
   dome=capture('[data-roof-order="dome"]')
   upper=capture('[data-roof-order="upper"]')
   for band in ("base-2","base-3"):upper=Image.alpha_composite(upper,capture(f'[data-band="{band}"]'))
   direct=Image.alpha_composite(Image.alpha_composite(lower,dome),upper)
   # Same actual original source canvas projected into the exact physical crop, including CSS fractional positioning and opacity.
   projected=project_at(opacity);projected.save(out/f"projected-{i}.png");project_at(1).save(out/f"projected-one-{i}.png")
   source(t,3);idleProjected=project_at(opacity);idleProjected.save(out/f"idle-projected-{i}.png")
   diff=ImageChops.difference(projected,idleProjected)
   escape=sum(any(d) for d,m in zip(diff.getdata(),projectedMask.getdata()) if not m);print("DOME_PROJECTED_SUPPORT",i,report["projectedPixels"],escape,flush=True);assert escape==0,"Projected active support escaped original solid primitive mask"
   source(t,a)
   reconstructed=Image.alpha_composite(Image.alpha_composite(lower,projected),upper)
   row={"ms":ms,"t":t,"age":a,"opacity":opacity,"actualOrderedDecomposition":cmp(direct,full),"canvasProjection":cmp(reconstructed,full),"projectedDome":cmp(projected,dome)};report["samples"].append(row);print("DOME_DECOMP",json.dumps(row),flush=True)
   full.save(out/f"full-{i}.png")
   (out/"report.json").write_text(json.dumps(report,indent=2))
  b.close()
finally:server.shutdown();server.server_close()
print("DOME_DECOMP_FINAL",json.dumps(report),flush=True)
