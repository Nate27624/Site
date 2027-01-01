"""Compact-only screenshot setup correction, explicit actual device-scale capture. Prior desktop evidence and full REDs preserved.
Observe actual original room draw time and pet SVG callbacks. Freeze only after
trusted input and the actual chosen frame, then measure the real compositor's
dream-visible/off/restored contribution. Other source/DOM order stays intact.
"""
import argparse,base64,functools,hashlib,http.server,io,json,pathlib,threading,traceback,math
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright

def need(v,m):
    if not v: raise AssertionError(m)
def sha(b): return hashlib.sha256(b).hexdigest()
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

INIT=r"""
(()=>{
 const native=window.requestAnimationFrame.bind(window), cancel=window.cancelAnimationFrame.bind(window);
 window.__catRef={freeze:false,paints:{},pet:null,edges:[],sits:[],clicks:[],next:0};
 window.requestAnimationFrame=fn=>native(t=>{if(!window.__catRef.freeze)fn(t);});
 window.cancelAnimationFrame=id=>cancel(id);
})();
"""
OBSERVE=r"""
()=>{
 const stage=document.getElementById('layered-stage'),cat=document.getElementById('layered-napping-cat'),dream=document.getElementById('layered-cat-dreams'),table=document.getElementById('layered-coffee-table'),player=document.getElementById('layered-player'),probe=window.__catRef;
 const z=e=>Number(getComputedStyle(e).zIndex),rect=e=>{let q=e.getBoundingClientRect();return [q.x,q.y,q.width,q.height]};
 function witness(){const arm=document.querySelector('.pet-arm'),glove=document.querySelector('.pet-glove'),svg=glove?.closest('svg'),shoulder=arm?.closest('svg');
  return {at:performance.now(),pet:stage.dataset.loungePet??null,catZ:z(cat),dreamZ:z(dream),tableZ:z(table),playerZ:z(player),handZ:svg?z(svg):null,handParent:svg?.parentElement?.id??null,armParent:shoulder?.parentElement?.id??null,handAfterCat:cat.nextElementSibling===svg,handRect:svg?rect(svg):null,handDisplay:svg?getComputedStyle(svg).display:null,armD:arm?.getAttribute('d'),glove:glove?.getAttribute('transform'),landTime:player.style.getPropertyValue('--sit-time'),catRect:rect(cat),dreamRect:rect(dream),tableRect:rect(table),playerRect:rect(player),stageRect:rect(stage),density:[dream.width,dream.height],playerHeading:player.dataset.heading,sceneRender:document.documentElement.dataset.sceneRender,presentation:stage.dataset.surfacePresentation,imageRendering:getComputedStyle(dream).imageRendering,dpr:devicePixelRatio,visualViewport:[visualViewport.width,visualViewport.height,visualViewport.scale,visualViewport.offsetLeft,visualViewport.offsetTop],playerHidden:player.hidden,catHidden:cat.hidden,dreamHidden:dream.hidden};
 }
 probe.witness=witness;
 let prev=null;
 const observer=new MutationObserver(()=>{if(probe.freeze)return;const q=witness(),key=[q.pet,q.catZ,q.handParent,q.armParent,q.handDisplay,q.landTime].join('|');if(key!==prev){prev=key;probe.edges.push(q);if(probe.edges.length>120)probe.edges.shift();}});
 for(const e of [stage,cat,player])observer.observe(e,{attributes:true,childList:true,subtree:false});
 stage.addEventListener('click',e=>{probe.clicks.push({trusted:e.isTrusted,x:e.clientX,y:e.clientY,at:performance.now(),target:e.target.id});},true);
 stage.addEventListener('sit',e=>{probe.sits.push({at:performance.now(),place:e.detail?{x:e.detail.x,y:e.detail.y,dir:e.detail.dir,catPet:e.detail.catPet}:null});},true);
 // onArt uses alpha >70. Center candidates well inside actual source alpha,
 // select a separate point on each half. Never synthesize sit or click.
 const data=cat.getContext('2d').getImageData(0,0,cat.width,cat.height).data,r=cat.getBoundingClientRect();
 const hit=side=>{let best=null,score=Infinity;
  for(let y=2;y<cat.height-2;y++)for(let x=2;x<cat.width-2;x++){
   const u=(x+.5)/cat.width,v=(y+.5)/cat.height;if(side==='left'&&!(u>.12&&u<.42)||side==='right'&&!(u>.58&&u<.88))continue;
   if([[-1,-1],[-1,1],[1,-1],[1,1],[0,0]].some(([dx,dy])=>data[((y+dy)*cat.width+x+dx)*4+3]<180))continue;
   const q=(u-(side==='left'?.31:.69))**2+(v-.55)**2;
   if(q<score){score=q;best=[r.x+u*r.width,r.y+v*r.height];}
  }
  if(!best)throw Error('No opaque actual cat hit '+side);return best;
 };
 return {before:witness(),left:hit('left'),right:hit('right')};
}
"""
SNAP=r"""
async ()=>{
 const p=window.__catRef,stage=document.getElementById('layered-stage'),dream=document.getElementById('layered-cat-dreams'),cat=document.getElementById('layered-napping-cat');
 // No original room tick after this exact observation. Pausing compositor
 // animations retains currentTime, not fast-forwarding/cancelling them.
 p.freeze=true;for(const a of document.getAnimations()){const t=a.currentTime;a.pause();a.currentTime=t;}
 const q=p.witness(),paint=p.paints['cat-dreams'];
 if(!paint)throw Error('No completed original dream draw');
 const original=dream.getContext('2d').getImageData(0,0,dream.width,dream.height).data;
 const {drawCatSleepMarks}=await import('/src/rooms/lounge/cat-sleep.js');
 const {canvas2D}=await import('/src/engine/render/canvas-context.js');
 const direct=document.createElement('canvas');direct.width=dream.width;direct.height=dream.height;
 const g=canvas2D(direct),d=direct.width/48;
 g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,48,55);
 g.save();g.lineJoin='round';g.lineCap='round';drawCatSleepMarks(g,paint.time,{still:paint.still,petting:paint.petting});g.restore();
 const replay=g.getImageData(0,0,direct.width,direct.height).data;let premulMax=0,alphaMax=0,changed=0,alphaPixels=0;
 for(let i=0;i<original.length;i+=4){const a=original[i+3],b=replay[i+3];alphaMax=Math.max(alphaMax,Math.abs(a-b));if(a)alphaPixels++;
  let diff=Math.abs(a-b);for(let c=0;c<3;c++){const v=Math.abs(Math.round(original[i+c]*a/255)-Math.round(replay[i+c]*b/255));premulMax=Math.max(premulMax,v);diff=Math.max(diff,v);}if(diff)changed++;
 }
 return {witness:q,actualPaint:paint,actualCatPaint:p.paints['napping-cat'],actualPetCallback:p.pet,edges:p.edges,clicks:p.clicks,sits:p.sits,originalDream:dream.toDataURL(),literalDream:direct.toDataURL(),catSource:cat.toDataURL(),literal:{premulMax,alphaMax,changed,alphaPixels},animations:document.getAnimations().length};
}
"""

def payload(path,old,new):
    raw=path.read_bytes();src=raw.decode()
    need(src.count(old)==1,"Exact original instrumentation anchor mismatch "+str(path))
    result=src.replace(old,new)
    return raw,result.encode()

def region_stats(a,b,rect,pad=2,limit=None):
    need(a.size==b.size,"Composited viewport dimensions changed")
    d=ImageChops.difference(a.convert("RGB"),b.convert("RGB"));w,h=a.size
    l,t,r,bt=rect;l=max(0,l-pad);t=max(0,t-pad);r=min(w,r+pad);bt=min(h,bt+pad)
    peaks=[0,0,0];outside=0;inside=0;max_all=0
    ll,lt,lr,lb=(0,0,w,h) if limit is None else (max(0,limit[0]),max(0,limit[1]),min(w,limit[2]),min(h,limit[3]))
    for y in range(lt,lb):
        for x in range(ll,lr):
            px=d.getpixel((x,y));v=max(px);max_all=max(v,max_all)
            if not v:continue
            if l<=x<r and t<=y<bt:inside+=1;peaks=[max(v,peaks[0]),peaks[1]+(v>1),peaks[2]+(v>5)]
            else:outside+=1
    return {"inside":inside,"outside":outside,"max":max_all,"insideMax":peaks[0],"insideGt1":peaks[1],"insideGt5":peaks[2],"support":[l,t,r,bt]}

def run(root,out):
    out.mkdir()
    p="src/engine/render/paint-room-visual.js";c="src/player/interactions/cat.js"
    pa,pb=payload(root/p,"o.draw(time,age);g.restore();motion?.markNative();revealVisual(o);",
      """o.draw(time,age);g.restore();motion?.markNative();revealVisual(o);
  if(id==='cat-dreams'||id==='napping-cat'){
   const p=globalThis.__catRef,s=document.getElementById('layered-stage');if(p)p.paints[id]={seq:++p.next,time,age,at:performance.now(),petting:!!s.dataset.loungePet,still:matchMedia('(prefers-reduced-motion: reduce)').matches||!document.getElementById('layered-motion-toggle').checked,density:o.density};
  }""")
    ca,cb=payload(root/c,"const heart=(elapsed%3240-1350)/810;",
      """const heart=(elapsed%3240-1350)/810;
  if(globalThis.__catRef)globalThis.__catRef.pet={now,start,delay,elapsed,reach,left,ax,ay,x,y,targetX,targetY,release,phase,side,place:{x:place.x,y:place.y,dir:place.dir},cursor:{left:b.left,top:b.top,width:b.width,height:b.height},cat:{left:k.left,top:k.top,width:k.width,height:k.height}};""")
    report={"passed":False,"originalCommit":"c75cf3221d10c9365889d8c5d1638bd71c513ec4","candidateOrderCommit":"22510e03172e247211d615095ccb688fb05494b0","originalNativeDomOnly":True,"localOriginalContextOnly":True,"priorWholeViewportRedPreserved":True,"priorLeftRun":53148528188,"priorRightRun":53149299735,"compactScreenshotSetupChange":"Playwright explicit device scale; preserve CDP dimension-mismatch fixture","rendererQualified":False,"physicalVerified":False,"instrumentation":[{"path":p,"original":sha(pa),"observed":sha(pb)},{"path":c,"original":sha(ca),"observed":sha(cb)}],"cases":[]}
    def save():(out/"report.json").write_text(json.dumps(report,indent=2))
    save()
    srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
    threading.Thread(target=srv.serve_forever,daemon=True).start();origin="http://127.0.0.1:"+str(srv.server_port)
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        for label,vp,dpr,render,reduced,side in [
              ("compact-left",{"width":390,"height":844},2,"light",False,"left"),
              ("compact-right",{"width":390,"height":844},2,"light",False,"right"),
              ("compact-reduced-right",{"width":390,"height":844},2,"light",True,"right")]:
          path=out/label;path.mkdir()
          context=browser.new_context(viewport=vp,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference")
          context.add_init_script(INIT);page=context.new_page();errors=[];foreign=[]
          page.on("pageerror",lambda e:errors.append(str(e)))
          page.on("request",lambda r:foreign.append(r.url) if not r.url.startswith(origin) and not r.url.startswith("data:") and not r.url.startswith("blob:") else None)
          page.route("**/"+p+"*",lambda route:route.fulfill(status=200,content_type="text/javascript",body=pb))
          page.route("**/"+c+"*",lambda route:route.fulfill(status=200,content_type="text/javascript",body=cb))
          page.goto(origin+"/?view=full&input=frame&kitchenMasonry=baked&render="+render,wait_until="domcontentloaded")
          page.wait_for_function("""()=>{const s=document.getElementById('layered-stage'),p=window.__catRef,c=document.getElementById('layered-napping-cat'),d=document.getElementById('layered-cat-dreams');return s?.dataset.scenePainted==='true'&&s.dataset.surfacePresentation==='native'&&c&&!c.hidden&&d&&!d.hidden&&p.paints['cat-dreams']&&p.paints['napping-cat'];}""",timeout=90000)
          pre=page.evaluate(OBSERVE);need(pre["before"]["density"]==([48,55] if render=="light" else [96,110]),"Original CSS source density mismatch "+label)
          x,y=pre[side];need(0<=x<vp["width"] and 0<=y<vp["height"],"Original cat hit outside measured viewport")
          page.mouse.move(x,y);page.mouse.down();page.mouse.up()
          page.wait_for_function("""([side,reduced])=>{const p=window.__catRef,s=document.getElementById('layered-stage'),q=p.pet,d=p.paints['cat-dreams'];return s.dataset.loungePet===side&&q&&q.left===(side==='left')&&q.reach>=.99&&d?.petting&&d.still===reduced&&(reduced||((d.time%3.6+3.6)%3.6>.32&&(d.time%3.6+3.6)%3.6<.70));}""",arg=[side,reduced],timeout=25000)
          q=page.evaluate(SNAP);w=q["witness"];paint=q["actualPaint"];pet=q["actualPetCallback"]
          case={"label":label,"viewport":vp,"dpr":dpr,"before":pre["before"],"witness":w,"actualPaint":paint,"actualCatPaint":q["actualCatPaint"],"actualPetCallback":pet,"events":q["edges"],"clicks":q["clicks"],"sits":q["sits"],"literal":q["literal"],"animations":q["animations"],"passed":False}
          report["cases"].append(case);save()
          for name,key in [("dream-original","originalDream"),("dream-literal","literalDream"),("cat-original","catSource")]:
            (path/(name+".png")).write_bytes(base64.b64decode(q[key].split(",",1)[1]))
          need(q["clicks"] and q["clicks"][-1]["trusted"] and q["sits"][-1]["place"]["catPet"]==side,"No trusted original cat side seat")
          need(w["pet"]==side and not w["playerHidden"] and not w["catHidden"] and not w["dreamHidden"] and w["presentation"]=="native","Unexpected original visible seat")
          need(w["dreamZ"]<w["tableZ"]<w["playerZ"] and w["playerZ"]==2147483646,"Original ordinary dream/table/player depth")
          if side=="right":
            need(w["catZ"]==w["handZ"]==2147483647 and w["handParent"]=="layered-stage" and w["armParent"]=="layered-player" and w["handAfterCat"],"Original right detached hand/cat depth")
          else:
            need(w["catZ"]<w["dreamZ"] and w["handParent"]==w["armParent"]=="layered-player","Original left cat/dream/player order")
          need(w["landTime"]==str(pet["delay"])+"ms","Original rounded landing duration")
          need(pet["delay"]==0 if reduced else 640<=pet["delay"]<=860,"Original measured landing duration")
          need(pet["reach"]>=.99 and q["literal"]["alphaPixels"]>0,"No original active source/resting marks")
          # Verify genuine responsive SVG command endpoints from observed original
          # CSS geometry; no inference from native world center.
          need(abs(pet["targetX"]-(pet["cat"]["left"]+pet["cat"]["width"]*(.47 if side=="left" else .68)-pet["cursor"]["left"]))<1e-7,"Legacy measured target X")
          need(abs(pet["targetY"]-(pet["cat"]["top"]+pet["cat"]["height"]*(.4 if side=="left" else .33)-pet["cursor"]["top"]-1.2))<1e-7,"Legacy measured target Y")
          def shot(name):
            b=page.screenshot(type="png",scale="device",animations="allow",timeout=10000)
            (path/(name+".png")).write_bytes(b);im=Image.open(io.BytesIO(b)).convert("RGB")
            case.setdefault("deviceScreenshotDimensions",{})[name]=list(im.size);save()
            return im
          on=shot("visible")
          page.evaluate("document.getElementById('layered-cat-dreams').style.setProperty('visibility','hidden','important')")
          off=shot("dream-hidden")
          page.evaluate("document.getElementById('layered-cat-dreams').style.removeProperty('visibility')")
          restored=shot("restored")
          need(on.size==(vp["width"]*dpr,vp["height"]*dpr),"Actual device compositor dimensions")
          dx,dy,dw,dh=w["dreamRect"];support=(math.floor(dx*dpr),math.floor(dy*dpr),math.ceil((dx+dw)*dpr),math.ceil((dy+dh)*dpr))
          contribution=region_stats(on,off,support);repeat=region_stats(on,restored,support)
          # New scope: exact cat/dream/visible player/hand local context; preserve
          # full-viewport metrics and earlier full RED separately. 20 CSS px
          # covers the SVG overflow, shadow and current hand/arm source bounds.
          css=[w["catRect"],w["dreamRect"],w["playerRect"],w["handRect"]]
          hx=pet["cursor"]["left"]+pet["x"];hy=pet["cursor"]["top"]+pet["y"]
          css.append([hx-12,hy-12,24,24])
          local=(math.floor((min(r[0] for r in css)-20)*dpr),math.floor((min(r[1] for r in css)-20)*dpr),math.ceil((max(r[0]+r[2] for r in css)+20)*dpr),math.ceil((max(r[1]+r[3] for r in css)+20)*dpr))
          local_delta=region_stats(on,off,support,limit=local);local_repeat=region_stats(on,restored,support,limit=local)
          case.update({"contribution":contribution,"restored":repeat,"localRect":local,"localContribution":local_delta,"localRestored":local_repeat,"wholeViewportQualified":repeat["max"]==0 and contribution["outside"]==0,"errors":errors,"foreign":foreign});save()
          need(not errors and not foreign,"Original runtime/page errors or external request")
          case["passed"]=local_repeat["max"]==0 and local_delta["outside"]==0 and local_delta["inside"]>0 and q["literal"]["premulMax"]==0 and q["literal"]["alphaMax"]==0
          save();print(json.dumps({"label":label,"case":case["passed"],"density":w["density"],"petDelay":pet["delay"],"contribution":contribution,"restored":repeat,"localContribution":local_delta,"localRestored":local_repeat,"literal":q["literal"]}),flush=True)
          context.close()
        browser.close();report["passed"]=len(report["cases"])==3 and all(c["passed"] for c in report["cases"]);save();need(report["passed"],"Strict local original context RED; retained every remaining cohort")
    except BaseException:
      report["error"]=traceback.format_exc();save();raise
    finally:srv.shutdown()

if __name__=="__main__":
    ap=argparse.ArgumentParser();ap.add_argument("--original",type=pathlib.Path,required=True);ap.add_argument("--out",type=pathlib.Path,required=True);a=ap.parse_args();run(a.original,a.out)
