"""Paired compositor probe: cache sky, fixed crown and dome as one native plate.

This is diagnostic injection on an exact staged build, not production code.
We prove every crossed dynamic canvas is disjoint from the fixed foreground
alpha footprint, and reject visual changes or changes to source
geometry/visibility during live input. No animation, resolution, or UI
changes are allowed in the measured candidate.
"""
import argparse,json,platform
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from check_native_bistro_fidelity import GATE, capture,diff
from benchmark_scene import INIT,WINDOW,park_pointer,trusted_window,stats

p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=True)
S=server_for(a.root.resolve())
R={'artifact':artifact(a.root),'host':platform.platform(),'physicalDeviceVerified':False,'samples':[]}
QUERY='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&batch=scene-v2-static-native'
PROBE="""()=>{
 const stage=document.querySelector('#layered-stage'),wanted=['layered-sky','layered-dome-crown','layered-dome'];
 const box=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height]};
 const style=e=>getComputedStyle(e);
 const list=()=>[...stage.children].map((e,i)=>{const c=style(e),b=box(e);return {e,i,id:e.id||e.dataset.kitchenPart||e.tagName,z:Number(c.zIndex)||0,b,visible:!e.hidden&&c.visibility==='visible'&&c.display!=='none'&&+c.opacity>0&&b[2]>0&&b[3]>0&&(e.matches('img,canvas,svg')||e.querySelector('img,canvas,svg')||c.backgroundImage!=='none')};}).sort((a,b)=>a.z-b.z||a.i-b.i);
 const inventory=()=>list().filter(x=>x.visible).map(({e,...x})=>({...x,tag:e.tagName,src:e.tagName==='IMG'?e.currentSrc:null}));
 const stable=e=>{const c=style(e);return JSON.stringify([e.currentSrc,e.width,e.height,e.hidden,box(e),c.opacity,c.filter,c.maskImage,c.clipPath,c.mixBlendMode,c.transform,c.objectFit,c.objectPosition,c.zIndex]);};
 const alphaBounds=e=>{
  const w=e.naturalWidth||e.width,h=e.naturalHeight||e.height,cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const c=cv.getContext('2d');c.drawImage(e,0,0);const data=c.getImageData(0,0,w,h).data;
  let x0=w,y0=h,x1=0,y1=0,hash=2166136261;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(data[i+3]){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x+1);y1=Math.max(y1,y+1);}for(let k=0;k<4;k++){hash=Math.imul(hash^data[i+k],16777619);}}
  if(x1<=x0||y1<=y0)throw Error('Empty foreground '+e.id);
  return {pixels:[w,h],bounds:[Math.max(0,x0-2),Math.max(0,y0-2),Math.min(w,x1+2),Math.min(h,y1+2)],hash:hash>>>0};
 };
 const foreground=wanted.slice(1).map(id=>document.getElementById(id));
 const proofs=foreground.map(alphaBounds);
 const drawnBox=({e,b:[x,y,w,h]})=>{
  const c=style(e);let dw=w,dh=h;
  if(e.tagName==='IMG'&&c.objectFit!=='fill'){
    const cw=parseFloat(c.width),ch=parseFloat(c.height),f=(c.objectFit==='cover'?Math.max:Math.min)(cw/e.naturalWidth,ch/e.naturalHeight);
    dw=e.naturalWidth*f*w/cw;dh=e.naturalHeight*f*h/ch;
  }
  return [x+(w-dw)/2,y+(h-dh)/2,dw,dh];
 };
 const support=(row,proof)=>{const [x,y,w,h]=drawnBox(row),[a,b,c,d]=proof.bounds,[iw,ih]=proof.pixels;return [x+a*w/iw,y+b*h/ih,(c-a)*w/iw,(d-b)*h/ih];};
 const intersects=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
 const verifyBarrier=(rows,fore)=>rows.every(r=>fore.every(f=>!intersects(r.b,f)));

 let current=null,fail=null;
 function restore(){if(!current)return;const p=current;current=null;p.canvas.remove();p.canvas.width=p.canvas.height=0;for(const [e,v] of p.old){if(v)e.style.visibility=v;else e.style.removeProperty('visibility');}}
 function install(){
  if(current)throw Error('already installed');
  const rows=list().filter(r=>r.visible),members=wanted.map(id=>rows.find(r=>r.id===id));
  if(members.some(r=>!r))throw Error('Missing visible foundation '+JSON.stringify(inventory()));
  const n=members.map(r=>rows.indexOf(r));
  if(n[2]!==n[1]+1)throw Error('Unexpected foreground painter order');
  const barriers=rows.slice(n[0]+1,n[1]);
  if(barriers.map(r=>r.id).join('|')!=='layered-west-isle|layered-east-isle|layered-sky-city|layered-sakura-isle')throw Error('Unexpected crossed sources '+JSON.stringify(barriers.map(r=>r.id)));
  const fore=members.slice(1).map((r,i)=>support(r,proofs[i]));
  if(!verifyBarrier(barriers,fore))throw Error('Crossing dynamic art '+JSON.stringify({barriers:barriers.map(r=>({id:r.id,b:r.b})),fore}));
  for(const {e} of members){const c=style(e);if(!e.matches('img,canvas')||(e.tagName==='IMG'&&(!e.complete||!e.naturalWidth||c.objectPosition!=='50% 50%'||!['contain','cover','fill'].includes(c.objectFit)))||c.opacity!=='1'||c.mixBlendMode!=='normal'||c.filter!=='none'||c.maskImage!=='none'||c.clipPath!=='none')throw Error('Unsupported member '+e.id);}
  const sky=members[0].b,stageBox=box(stage),d=devicePixelRatio;
  // Keep sky coverage exact (clip offscreen overdraw), independent of the
  // stage's aspect ratio. Use physical aligned canvas to avoid resampling
  // the final plate a second time.
  const l=Math.floor(Math.max(0,sky[0])*d),t=Math.floor(Math.max(0,sky[1])*d),r=Math.ceil(Math.min(innerWidth,sky[0]+sky[2])*d),b=Math.ceil(Math.min(innerHeight,sky[1]+sky[3])*d);
  const cv=document.createElement('canvas');cv.width=r-l;cv.height=b-t;
  if(cv.width*cv.height>8500000||!cv.width||!cv.height)throw Error('plate budget');
  const ctx=cv.getContext('2d');if(!ctx)throw Error('2d context');
  const before=performance.now();
  for(const row of members){
   const [x,y,w,h]=drawnBox(row);
   ctx.drawImage(row.e,x*d-l,y*d-t,w*d,h*d);
  }
  Object.assign(cv.style,{position:'absolute',left:(l/d-stageBox[0])+'px',top:(t/d-stageBox[1])+'px',width:(cv.width/d)+'px',height:(cv.height/d)+'px',pointerEvents:'none',zIndex:String(members[0].z)});
  cv.setAttribute('aria-hidden','true');cv.dataset.foundationProbe='1';
  const old=members.map(({e})=>[e,e.style.visibility]),keys=members.map(({e})=>stable(e));
  current={canvas:cv,old,keys,stageBox,d,sourceIds:wanted,paintMS:performance.now()-before,pixels:cv.width*cv.height,originalRects:members.map(({b})=>b),fore,barriers:barriers.map(({e})=>e)};
  members[0].e.before(cv);for(const [e] of old)e.style.visibility='hidden';
  return stats();
 }
 function stats(){if(!current)return {active:false,fail};const p=current;if(p.d!==devicePixelRatio||box(stage).some((v,i)=>Math.abs(v-p.stageBox[i])>.01)||p.old.some(([e],i)=>e.style.visibility!=='hidden'||stable(e)!==p.keys[i])||!verifyBarrier(p.barriers.map(e=>({b:box(e)})),p.fore)){fail='source or geometry changed';restore();return {active:false,fail};}
 return {active:true,pixels:p.pixels,paintMS:p.paintMS,sourceIds:p.sourceIds,originalRects:p.originalRects,visibleSources:list().filter(r=>r.visible).length,alphaProofs:proofs,foregroundSupport:p.fore,barriers:p.barriers.map(e=>({id:e.id,box:box(e)}))};}
 return {inventory,install,restore,stats,verifyPixels:()=>foreground.map((e,i)=>{const p=alphaBounds(e);return {...p,unchanged:p.hash===proofs[i].hash}})};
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
  park_pointer(page);page.wait_for_timeout(3000)
  page.evaluate('()=>{window.foundationProbe=('+PROBE+')()}')
  row['inventory']=page.evaluate('foundationProbe.inventory()')
  page.evaluate("document.getAnimations().forEach(a=>a.pause())")
  page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
  x=capture(page,a.out,shape+'-original');row['plate']=page.evaluate('foundationProbe.install()')
  page.wait_for_timeout(200);y=capture(page,a.out,shape+'-plate');row['samePose']=diff(x,y)
  page.evaluate('foundationProbe.restore()');page.wait_for_timeout(100);z=capture(page,a.out,shape+'-restored');row['restoration']=diff(x,z)
  assert row['samePose']['mean']<.25 and row['samePose']['fractionAbove10']<.005 and row['restoration']['mean']<.05,row['samePose']
  page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
  modes=['original','plate','plate','original'] if shape=='high' else ['plate','original','original','plate']
  for mode in modes:
   page.evaluate('foundationProbe.restore()')
   if mode=='plate':assert page.evaluate('foundationProbe.install()')['active']
   park_pointer(page);page.wait_for_timeout(500)
   idle=page.evaluate(WINDOW,{'duration':4000,'move':False})
   move=trusted_window(page,5000)
   q={'mode':mode,'idle':stats(idle['gaps'],idle['elapsed']),'moving':stats(move['gaps'],move['elapsed']),'input':move.get('delivered',0),'untrusted':move.get('untrusted',0),'plate':page.evaluate('foundationProbe.stats()')}
   row['windows'].append(q);print(shape,q,flush=True)
   assert q['idle']['sample_ok'] and q['moving']['sample_ok'] and q['input']>0 and q['untrusted']==0 and success(page) and (mode!='plate' or q['plate']['active']),q
  row['fixedRetention']=page.evaluate('foundationProbe.verifyPixels()');assert all(x['unchanged'] for x in row['fixedRetention']),row['fixedRetention']
  page.evaluate('foundationProbe.restore()');assert success(page) and not errors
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
