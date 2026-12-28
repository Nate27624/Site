"""Native dome alpha-footprint experiment, matched in one live page.

The fixed dome is 1344x756 but non-zero alpha covers only 13.2% of its
bounding rectangle. Keep original order, geometry and dynamics. Compare
a browser scissor against a real transparent-padded cropped image.
Diagnostic only: no deployed/runtime changes and no device emulation.
"""
import argparse,json,platform,gzip
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for,mark,trace_end
from trace_scene import trace_summary
from renderer_acceptance_metrics import parse_trace
from check_native_bistro_fidelity import GATE, capture,diff
from benchmark_scene import INIT,WINDOW,park_pointer,trusted_window,stats

p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=True)
S=server_for(a.root.resolve())
R={'artifact':artifact(a.root),'host':platform.platform(),'physicalDeviceVerified':False,'samples':[]}
QUERY='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&batch=scene-v2-static-native'
PROBE="""async()=>{
 const stage=document.querySelector('#layered-stage'),e=document.getElementById('layered-dome');
 const box=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height]};
 const style=e=>getComputedStyle(e);
 const original=style(e),source=e.currentSrc,expected=[518,0,991,288];
 if(e.hidden||!e.complete||e.naturalWidth!==1344||e.naturalHeight!==756||original.opacity!=='1'||original.mixBlendMode!=='normal'||original.filter!=='none'||original.maskImage!=='none'||original.clipPath!=='none'||original.objectFit!=='contain'||original.objectPosition!=='50% 50%')throw Error('Unexpected dome source');
 const [x0,y0,x1,y1]=expected,W=e.naturalWidth,H=e.naturalHeight;
 // Prove the entire omitted area is fully transparent, using an isolated
 // canvas. This diagnostic readback never touches a live render surface.
 const src=document.createElement('canvas');src.width=W;src.height=H;const ctx=src.getContext('2d');ctx.drawImage(e,0,0);
 const pixels=ctx.getImageData(0,0,W,H).data;
 let nonzero=0,omitted=0,minX=W,minY=H,maxX=0,maxY=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(pixels[(y*W+x)*4+3]){nonzero++;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x+1);maxY=Math.max(maxY,y+1);if(x<x0||x>=x1||y<y0||y>=y1)omitted++;}
 if(omitted||!nonzero)throw Error('Alpha proof failed '+omitted);
 const crop=document.createElement('canvas');crop.width=x1-x0;crop.height=y1-y0;crop.getContext('2d').drawImage(src,x0,y0,crop.width,crop.height,0,0,crop.width,crop.height);
 const blob=await new Promise((ok,no)=>crop.toBlob(b=>b?ok(b):no(Error('PNG encode failed')),'image/png'));
 const url=URL.createObjectURL(blob);const im=new Image();im.src=url;await im.decode();im.setAttribute('aria-hidden','true');im.alt='';im.dataset.domeCropProbe='1';
 const key=()=>{const c=style(e);return JSON.stringify([e.currentSrc,e.hidden,box(e),c.opacity,c.filter,c.maskImage,c.mixBlendMode,c.transform,c.objectFit,c.objectPosition,c.zIndex]);};
 const coverage={source:[W,H],alphaBounds:[minX,minY,maxX,maxY],crop:expected,nonzero,omitted,sourceArea:W*H,cropArea:crop.width*crop.height,areaRemoved:1-crop.width*crop.height/(W*H),encodedBytes:blob.size};
 const saved={visibility:e.style.visibility,clip:e.style.clipPath};
 let current=null,fail=null;
 function restore(){if(!current)return;current=null;im.remove();if(saved.visibility)e.style.visibility=saved.visibility;else e.style.removeProperty('visibility');if(saved.clip)e.style.clipPath=saved.clip;else e.style.removeProperty('clip-path');}
 function install(mode){
  if(current||!['clip','crop'].includes(mode))throw Error('Unexpected mode');
  const c=style(e),[l,t,w,h]=box(e),[sl,st]=box(stage),cssW=parseFloat(c.width),cssH=parseFloat(c.height),d=devicePixelRatio;
  if(!(cssW>0&&cssH>0&&w>0&&h>0)||e.currentSrc!==source)throw Error('Invalid dome placement');
  // Match CSS contain before the registered horizontal transform; do not
  // round away the original subpixel placement of the art.
  const f=Math.min(cssW/W,cssH/H),dw=W*f*w/cssW,dh=H*f*h/cssH;
  const left=l+(w-dw)/2,top=t+(h-dh)/2;
  const cb=[left+x0*dw/W,top+y0*dh/H,(x1-x0)*dw/W,(y1-y0)*dh/H];
  current={mode,d,key:key(),stageBox:box(stage),cropBox:cb,sourceBox:[l,t,w,h]};
  if(mode==='clip'){
    const inset=[(cb[1]-t)/h,(l+w-cb[0]-cb[2])/w,(t+h-cb[1]-cb[3])/h,(cb[0]-l)/w].map(v=>Math.max(0,v)*100+'%');
    e.style.clipPath='inset('+inset.join(' ')+')';
  }else{
    Object.assign(im.style,{position:'absolute',inset:'auto',left:(cb[0]-sl)+'px',top:(cb[1]-st)+'px',width:cb[2]+'px',height:cb[3]+'px',objectFit:'fill',pointerEvents:'none',zIndex:c.zIndex});
    e.before(im);e.style.visibility='hidden';
  }
  return stats();
 }
 function stats(){
  if(!current)return {active:false,fail};
  const p=current;if(p.d!==devicePixelRatio||box(stage).some((v,i)=>Math.abs(v-p.stageBox[i])>.01)||p.key!==key()||(p.mode==='crop'&&(e.style.visibility!=='hidden'||!im.isConnected))||(p.mode==='clip'&&!e.style.clipPath.startsWith('inset('))){fail='source or geometry changed';restore();return {active:false,fail};}
  return {active:true,mode:p.mode,coverage,sourceBox:p.sourceBox,cropBox:p.cropBox,sourcePhysicalPixels:Math.round(p.sourceBox[2]*p.sourceBox[3]*p.d*p.d),cropPhysicalPixels:Math.round(p.cropBox[2]*p.cropBox[3]*p.d*p.d),clip:e.style.clipPath};
 }
 return {coverage,install,restore,stats};
}"""

def success(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),p=s.sceneV2Stats();return p.nativeSelected&&p.backend==='native'&&!p.failure&&p.graphPrepares===0&&s.staticEffectCoordinatorStats().sourceOwners===52&&s.staticEffectCoordinatorStats().regions.every(r=>r.members)&&s.kitchenPresentationProgress.earlyDirect===35}""")
def run(browser,shape,w,h,dpr):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.add_init_script(GATE);page.add_init_script('('+INIT+')()')
 row={'shape':shape,'viewport':[w,h,dpr],'valid':False,'errors':errors,'windows':[]}
 try:
  page.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY}',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function("""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&s.staticEffectCoordinatorStats?.()?.regions.every(r=>r.members>0)&&s.kitchenPresentationProgress?.earlyDirect===35}""",timeout=90000)
  assert R['artifact']['revision'] in page.locator('script[type=module]').last.get_attribute('src') and success(page)
  park_pointer(page);page.wait_for_timeout(800)
  page.evaluate('async()=>{window.foundationProbe=await ('+PROBE+')()}')
  row['coverage']=page.evaluate('foundationProbe.coverage')
  page.evaluate("document.getAnimations().forEach(a=>a.pause())")
  page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
  x=capture(page,a.out,shape+'-original');row['samePose']={};row['restoration']={};row['variants']={}
  for mode in ('clip','crop'):
   row['variants'][mode]=page.evaluate('(mode)=>foundationProbe.install(mode)',mode)
   assert row['variants'][mode]['active']
   page.wait_for_timeout(200);y=capture(page,a.out,shape+'-'+mode);row['samePose'][mode]=diff(x,y)
   page.evaluate('foundationProbe.restore()');page.wait_for_timeout(100);z=capture(page,a.out,shape+'-restored-'+mode);row['restoration'][mode]=diff(x,z)
   assert row['samePose'][mode]['mean']<.25 and row['samePose'][mode]['fractionAbove10']<.005 and row['restoration'][mode]['mean']<.05,row['samePose']
  page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
  modes=['original','clip','crop','crop','clip','original'] if shape=='high' else ['crop','clip','original','original','clip','crop']
  for mode in modes:
   page.evaluate('foundationProbe.restore()')
   if mode!='original':assert page.evaluate('(mode)=>foundationProbe.install(mode)',mode)['active']
   park_pointer(page);page.wait_for_timeout(500)
   idle=page.evaluate(WINDOW,{'duration':4000,'move':False})
   move=trusted_window(page,5000)
   q={'mode':mode,'idle':stats(idle['gaps'],idle['elapsed']),'moving':stats(move['gaps'],move['elapsed']),'input':move.get('delivered',0),'untrusted':move.get('untrusted',0),'plate':page.evaluate('foundationProbe.stats()')}
   row['windows'].append(q);print(shape,q,flush=True)
   assert q['idle']['sample_ok'] and q['moving']['sample_ok'] and q['input']>0 and q['untrusted']==0 and success(page) and (mode=='original' or q['plate']['active']),q
  page.evaluate('foundationProbe.restore()');assert success(page) and not errors
  if shape=='high':
   row['traces']={}
   for mode in ('original','clip','crop'):
    page.evaluate('foundationProbe.restore()')
    if mode!='original':assert page.evaluate('(mode)=>foundationProbe.install(mode)',mode)['active']
    park_pointer(page);page.wait_for_timeout(500)
    cdp=page.context.new_cdp_session(page);done=[];cdp.on('Tracing.tracingComplete',lambda ev:done.append(ev['stream']))
    cdp.send('Tracing.start',{'categories':'devtools.timeline,blink.user_timing,cc,gpu,viz,disabled-by-default-devtools.timeline.frame','transferMode':'ReturnAsStream'})
    mark(page,'move-start');m=trusted_window(page,5000);mark(page,'move-stop')
    raw=trace_end(cdp,done,page);cdp.detach()
    (a.out/(shape+'-'+mode+'.trace.json.gz')).write_bytes(gzip.compress(raw.encode(),mtime=0))
    tr=json.loads(raw);row['traces'][mode]={'inclusive':trace_summary(tr),'input':m['delivered'],'frames':stats(m['gaps'],m['elapsed'])}
    try:row['traces'][mode]['presented']=parse_trace(tr['traceEvents'],phases=('move',),primary_phase='move')
    except ValueError as ex:row['traces'][mode]['presentationUnavailable']=str(ex)
    assert m['delivered']>0 and m['untrusted']==0 and success(page) and (mode=='original' or page.evaluate('foundationProbe.stats()')['active'])
   page.evaluate('foundationProbe.restore()')
  row['valid']=True
 except Exception as e:row['error']=str(e)
 finally:
  R['samples'].append(row);(a.out/'results.json').write_text(json.dumps(R,indent=2)+'\n');print(shape,'same pose',row.get('samePose'),'valid',row['valid'],'error',str(row.get('error',''))[:2000],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');R['chrome']=b.version;R['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']
  for shape,w,h,dpr in [('high',1536,791,2.5),('compact',1280,720,2)]:run(b,shape,w,h,dpr)
  b.close()
finally:S.shutdown();S.server_close()
assert len(R['samples'])==2 and all(r['valid'] for r in R['samples'])
