"""Compare direct foreground occluder versus same-pose original mask.
Hosted results only: no forced delay, no whole-world rendering changes.
"""
import argparse,json,math
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for,travel
from renderer_acceptance_metrics import percentile
from native_device_gate import QUERY,READY
from check_native_bistro_fidelity import GATE,diff
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=True);server=server_for(a.root.resolve());art=artifact(a.root);rows=[];stills=[]
INIT="""(()=>{window.dp={gaps:[],reads:0,readMs:0,max:0,tasks:0};let last=performance.now();function frame(t){dp.gaps.push(t-last);last=t;requestAnimationFrame(frame)}requestAnimationFrame(frame);
 const get=CanvasRenderingContext2D.prototype.getImageData;CanvasRenderingContext2D.prototype.getImageData=function(...args){
 if(this.canvas.width!==96||this.canvas.height!==112||args[2]!==96||args[3]!==112)return get.apply(this,args);
 const now=performance.now();try{return get.apply(this,args)}finally{const dt=performance.now()-now;dp.reads++;dp.readMs+=dt;dp.max=Math.max(dp.max,dt)}
 };new PerformanceObserver(l=>dp.tasks+=l.getEntries().length).observe({type:'longtask',buffered:true});})()"""
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for overlay in (False,True,True,False):
   page=b.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5)
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('requestfailed',lambda r:errors.append(str(r.failure)+' '+r.url))
   page.add_init_script(INIT);page.add_init_script(GATE)
   try:
    page.goto(f'http://127.0.0.1:{server.server_port}/?'+QUERY.replace('atlas-view','depth-overlay'),wait_until='domcontentloaded')
    page.wait_for_function(READY,timeout=90000)
    page.evaluate("(enabled)=>document.querySelector('#layered-stage').playerDepthOverlayProof(enabled)",overlay)
    rect=page.locator('#layered-stage').bounding_box()
    def move(x,y):page.mouse.move(rect['x']+x*rect['width']/1344,rect['y']+y*rect['height']/756)
    move(647,447);page.wait_for_timeout(700)
    page.evaluate('dp.gaps=[];dp.reads=dp.readMs=dp.max=dp.tasks=0')
    sent=travel(page,rect,[(.09,.52),(.48,.59),(.42,.78),(.66,.52),(.82,.64),(.78,.25),(.54,.31),(.21,.51)]*2,10)
    data=page.evaluate('window.dp');stat=page.evaluate("document.querySelector('#layered-stage').playerDepthOverlayStats()")
    row={'overlay':overlay,'sent':sent,'rafFPS':1000*len(data['gaps'])/sum(data['gaps']),'p95':percentile(data['gaps'],.95),'reads':data['reads'],'readMs':data['readMs'],'maxRead':data['max'],'tasks':data['tasks'],'stats':stat,'errors':errors}
    rows.append(row);print(row,flush=True)
    assert sent>100 and not errors,row
    if overlay:assert data['reads']==0 and stat['sourceDraws']>0,row
    else:assert data['reads']>20,row
    # The first overlay run performs several frozen true pointer poses.
    if overlay and not stills:
     for i,(x,y) in enumerate([(647,447),(122,398),(560,625),(1000,432),(440,465),(1150,365),(326,299),(735,402)]):
      move(x,y-35);page.wait_for_timeout(80);move(x,y);page.wait_for_timeout(650)
      page.evaluate("document.getAnimations().forEach(a=>a.pause());window.freezeAuthoredFrame=true")
      page.evaluate("document.querySelector('#layered-stage').playerDepthOverlayProof(true)")
      pos=page.locator('#layered-player').bounding_box()
      first=a.out/f'pose-{i}-overlay.png';second=a.out/f'pose-{i}-original.png'
      page.screenshot(path=str(first),scale='device')
      page.evaluate("document.querySelector('#layered-stage').playerDepthOverlayProof(false)")
      page.wait_for_timeout(120);page.screenshot(path=str(second),scale='device')
      im=Image.open(first).convert('RGB');ref=Image.open(second).convert('RGB')
      box=(max(0,math.floor((pos['x']-15)*2.5)),max(0,math.floor((pos['y']-20)*2.5)),min(im.width,math.ceil((pos['x']+pos['width']+15)*2.5)),min(im.height,math.ceil((pos['y']+pos['height']+20)*2.5)))
      v={'pose':[x,y],'full':diff(im,ref),'close':diff(im.crop(box),ref.crop(box))}
      stills.append(v);print(v,flush=True)
      page.evaluate("document.querySelector('#layered-stage').playerDepthOverlayProof(true);window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
   finally:
    (a.out/'result.json').write_text(json.dumps({'artifact':art,'rows':rows,'stills':stills,'physicalDeviceVerified':False},indent=2));page.close()
  b.close()
finally:server.shutdown();server.server_close()
assert len(rows)==4 and len(stills)==8
# Never hide a visual failure. Whole image can conceal small but meaningful
# defects around the avatar, so the local crop is separately gated.
assert all(x['close']['mean']<3.5 and x['close']['fractionAbove10']<.15 and x['full']['mean']<.25 for x in stills),stills
