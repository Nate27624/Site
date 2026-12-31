#!/usr/bin/env python3
"""Actual Chromium lower-waterfall correctness fixture. No timing and no release gate."""
import argparse, base64, hashlib, io, json, pathlib, re, threading, traceback
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from PIL import Image, ImageChops

WIDTH,HEIGHT=264,156
RGB_MAX=5 # Existing small visible pixel tolerance; never weaken after a run.
PHASES=[
 ('normal-zero',0.,False),('normal-motion',.37,False),
 ('streak-seam-before-1',1.094-1/60,False),('streak-seam-before',1.094-.001,False),
 ('streak-seam',1.094,False),('streak-seam-after',1.094+.001,False),('streak-seam-after-1',1.094+1/60,False),
 ('veil-seam-before-1',2.84-1/60,False),('veil-seam-before',2.84-.001,False),
 ('veil-seam',2.84,False),('veil-seam-after',2.84+.001,False),('veil-seam-after-1',2.84+1/60,False),
 ('streak-second-before',2.734-.001,False),('streak-second-after',2.734+.001,False),
 ('veil-second-before',5.68-.001,False),('veil-second-after',5.68+.001,False),
 ('normal-late',6.123,False),
 ('reduced-zero',0.,True),('reduced-streak-seam',1.094,True),('reduced-veil-seam',2.84,True),('reduced-late',6.123,True),
 ('normal-resume',6.123,False),
]
def sha(b):return hashlib.sha256(b).hexdigest()
def require(v,msg):
 if not v:raise RuntimeError(msg)
def verify_stage(root):
 manifest=(root/'waterfall-stage.sha256').read_bytes();prov=json.loads((root/'waterfall-provenance.json').read_text(encoding='utf8'))
 require(prov['manifest']==sha(manifest) and prov['base']=='a6a3d9dec22f540336bfc8d611841a1e43803e0d' and prov['frozenArtifact']==18302380345 and prov['frozenManifest']=='3360e3afcb72d8d681eb577db8eb725246d4dcec0fd95e110415604c99431044','Wrong fixture stage provenance')
 paths={}
 for line in manifest.decode().splitlines():
  h,n=line.split(maxsplit=1);p=pathlib.PurePosixPath(n);require(n.startswith('stage/') and '..' not in p.parts and re.fullmatch('[a-f0-9]{64}',h) and n not in paths,'Bad staged manifest entry')
  require(sha((root/n).read_bytes())==h,'Wrong staged file '+n);paths[n]=h
 require(len(paths)==93 and set(paths)=={p.relative_to(root).as_posix() for p in (root/'stage').rglob('*') if p.is_file()},'Stage inventory mismatch')
 require(prov['preservedPaths']==91 and prov['releaseGatePass'] is False and prov['physicalPerformanceVerified'] is False,'Wrong release scope')
 return prov
def load_raw(value):
 b=base64.b64decode(value,validate=True);require(len(b)==WIDTH*HEIGHT*4,'RGBA byte length')
 return Image.frombytes('RGBA',(WIDTH,HEIGHT),b)
def load_png(b):
 im=Image.open(io.BytesIO(b)).convert('RGBA')
 require(im.size==(WIDTH,HEIGHT),'Screenshot crop dimensions; no resize allowed')
 return im
def diff(a,b):
 d=ImageChops.difference(a,b);r,g,bl,al=d.split();rgb=ImageChops.lighter(ImageChops.lighter(r,g),bl)
 h=rgb.histogram();ah=al.histogram();peak=max(rgb.getextrema());alpha=max(al.getextrema());n=WIDTH*HEIGHT
 return {'rgbPeak':peak,'alphaPeak':alpha,'rgbChangedPixels':n-h[0],'rgbAboveTolerance':sum(h[RGB_MAX+1:]),
  'alphaChangedPixels':n-ah[0],'rgbBounds':rgb.getbbox(),'alphaBounds':al.getbbox(),
  'meanAbsoluteRGB':sum(sum(i*c for i,c in enumerate(x.histogram())) for x in (r,g,bl))/(n*3)}
def alpha_opaque(im):return im.getchannel('A').getextrema()==(255,255)
def visual_gate(metrics):return metrics['rgbPeak']<=RGB_MAX and metrics['alphaPeak']==0
def fixed_compositor_rects(page,apply=True):
 # Integer fixed CSS positions avoid Playwright rounding a fractional locator
 # rectangle into an extra screenshot row. The exact pixel clip is explicit.
 expected={'raw':{'x':0,'y':0,'width':WIDTH,'height':HEIGHT},
           'oracle':{'x':280,'y':0,'width':WIDTH,'height':HEIGHT}}
 actual=page.evaluate("""({expected,apply})=>{
  const result={};
  for(const [id,rect] of Object.entries(expected)){
   const e=document.getElementById(id);
   if(!e)throw Error('Missing compositor canvas '+id);
   if(apply){
    e.style.setProperty('position','fixed','important');
    e.style.setProperty('left',rect.x+'px','important');
    e.style.setProperty('top',rect.y+'px','important');
    e.style.setProperty('margin','0','important');
   }
   const r=e.getBoundingClientRect();
   result[id]={x:r.x,y:r.y,width:r.width,height:r.height};
  }
  return result;
 }""",{"expected":expected,"apply":apply})
 require(actual==expected,'Compositor geometry HOLD: expected '+repr(expected)+' got '+repr(actual))
 return expected

def capture_compositors(page,rects,out,name):
 # Explicit integral page clips at DPR1, not locator-derived outward rounding.
 # Persist both original PNGs before dimension verification; never resize.
 raw_png=page.screenshot(clip=rects['raw'],animations='allow',scale='device')
 (out/(name+'-raw-compositor.png')).write_bytes(raw_png)
 oracle_png=page.screenshot(clip=rects['oracle'],animations='allow',scale='device')
 (out/(name+'-oracle-compositor.png')).write_bytes(oracle_png)
 return {'raw-compositor':load_png(raw_png),'oracle-compositor':load_png(oracle_png)}

def run(root,out,correctness_only,headed):
 from playwright.sync_api import sync_playwright
 require(not out.exists(),'Evidence path exists; refusing overwrite');out.mkdir(parents=True)
 proof={'fixtureOnly':True,'physicalPerformanceVerified':False,'releaseGatePass':False,'correctnessOnly':correctness_only,
  'rgbTolerance':RGB_MAX,'crop':[40,650,216,754],'scale':1.5,'pixels':[WIDTH,HEIGHT],'frames':[],
  'pass':False,'completed':False,'errors':[],'console':[]}
 def save():(out/'waterfall-proof.json').write_text(json.dumps(proof,indent=2,sort_keys=True)+'\n',encoding='utf8')
 save()
 server=None;browser=None
 try:
  proof['stage']=verify_stage(root)
  server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root/'stage')))
  threading.Thread(target=server.serve_forever,daemon=True).start()
  url=f'http://127.0.0.1:{server.server_address[1]}/test/waterfall-native-fixture.html?fixture=1'+('&correctnessOnly=1' if correctness_only else '')
  with sync_playwright() as p:
   # Software flags only when explicitly requested; never silently downgrade strict physical arm.
   args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if correctness_only else []
   browser=p.chromium.launch(headless=not headed,args=args)
   page=browser.new_page(viewport={'width':900,'height':400},device_scale_factor=1,reduced_motion='no-preference')
   page.on('pageerror',lambda e:proof['errors'].append(str(e)))
   page.on('console',lambda msg:proof['console'].append({'type':msg.type,'text':msg.text}) if msg.type in ('error','warning') else None)
   page.goto(url,wait_until='load')
   page.wait_for_function("()=>window.__waterfallFixture?.ready===true||!!window.__waterfallError",timeout=45000)
   error=page.evaluate('window.__waterfallError||null')
   if error:
    proof['hardwareOrBootHold']=error;save();raise RuntimeError(error)
   info=page.evaluate("()=>{const a=window.__waterfallFixture;return {witness:a.witness,crop:a.crop,scale:a.scale,width:a.width,height:a.height,initial:a.initial,devicePixelRatio,hidden:document.hidden}}")
   proof['device']=info
   require(info['devicePixelRatio']==1 and not info['hidden'] and info['width']==WIDTH and info['height']==HEIGHT and info['crop']==proof['crop'] and info['scale']==1.5,'Wrong browser projection')
   witness=info['witness']
   require(witness['correctnessOnly']==correctness_only and witness['fixtureOnly'] is True and witness['physicalPerformanceVerified'] is False,'Wrong fixture witness')
   if not correctness_only:require(witness['physicalCandidate'] is True,'Strict physical hardware gate failed')
   init=info['initial'];require(init['uploads']==7 and init['uploadedPixels']==5618552 and init['allocatedPixels']==6673335 and init['pages']==1 and init['frames']==0 and init['calls']==0,'Wrong exact initial texture/call state')
   # Compositor geometry failure must not discard the independent raw phase series.
   try:
    compositor_rects=fixed_compositor_rects(page)
    proof['compositorGeometry']=compositor_rects
   except Exception as e:
    compositor_rects=None;proof['compositorGeometryHold']=str(e)
   save()
   all_pass=True;previous={};reduced_zero={};normal_zero={};normal_late={}
   for i,(name,t,still) in enumerate(PHASES):
    data=page.evaluate('([t,s])=>window.__waterfallFixture.draw(t,s)',[t,still])
    row={'name':name,'time':t,'reduced':still,'stats':data['stats']}
    require(data['time']==t and data['still']==still,'Wrong requested phase')
    raw_rgba=load_raw(data['raw']);oracle_rgba=load_raw(data['oracle'])
    raw_rgba.save(out/(name+'-raw-readback.png'));oracle_rgba.save(out/(name+'-oracle-readback.png'))
    images={'raw-readback':raw_rgba,'oracle-readback':oracle_rgba}
    row['comparisons']={'rawVsOracleReadback':diff(raw_rgba,oracle_rgba)}
    row['rawVisualPass']=alpha_opaque(raw_rgba) and alpha_opaque(oracle_rgba) and visual_gate(row['comparisons']['rawVsOracleReadback'])
    # Preserve actual raw witnesses immediately, even if a compositor
    # screenshot fails or the test environment loses exact CSS geometry.
    proof['frames'].append(row);save()
    if compositor_rects is None:
     row['compositorHold']=proof.get('compositorGeometryHold','Compositor geometry unavailable')
    else:
     try:
      require(fixed_compositor_rects(page,apply=False)==compositor_rects,'Compositor geometry changed')
      page.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
      images.update(capture_compositors(page,compositor_rects,out,name))
      row['comparisons'].update({
       'rawVsOracleCompositor':diff(images['raw-compositor'],images['oracle-compositor']),
       'rawReadbackVsCompositor':diff(raw_rgba,images['raw-compositor']),
       'oracleReadbackVsCompositor':diff(oracle_rgba,images['oracle-compositor']),
      })
     except Exception as e:
      row['compositorHold']=str(e)
    row['rgbaSHA256']={k:sha(v.tobytes()) for k,v in images.items()}
    row['opaqueAlpha']={k:alpha_opaque(v) for k,v in images.items()}
    row['compositorComplete']=all(k in images for k in ('raw-compositor','oracle-compositor')) and 'compositorHold' not in row
    stats=data['stats'];row['immutableUploads']=all(stats[k]==init[k] for k in ['uploads','uploadedPixels','allocatedPixels','pages'])
    row['runOrderCounter']=stats['frames']==i+1 and stats['lastRuns']==3 and stats['calls']==3*(i+1) and stats['lastStrips']==1 and stats['meshCapacity']==2048
    row['visualPass']=row['compositorComplete'] and all(row['opaqueAlpha'].values()) and all(visual_gate(m) for m in row['comparisons'].values())
    row['pass']=row['visualPass'] and row['immutableUploads'] and row['runOrderCounter']
    if previous:row['previousPhaseMotion']={k:diff(images[k],previous[k])['rgbChangedPixels'] for k in images if k in previous}
    previous=images
    if name=='normal-zero':normal_zero=images
    if name=='normal-motion':
     row['actualMotion']={k:diff(v,normal_zero[k])['rgbChangedPixels'] for k,v in images.items() if k in normal_zero}
     row['pass'] &= len(row['actualMotion'])==4 and all(v>0 for v in row['actualMotion'].values())
    if name=='normal-late':normal_late=images
    if name=='reduced-zero':reduced_zero=images
    if still:
     row['reducedStable']={k:diff(v,reduced_zero[k]) for k,v in images.items() if k in reduced_zero}
     row['reducedMatchesNormalZero']={k:diff(v,normal_zero[k]) for k,v in images.items() if k in normal_zero}
     row['pass'] &= len(row['reducedStable'])==len(row['reducedMatchesNormalZero'])==4 and all(m['rgbPeak']==m['alphaPeak']==0 for m in [*row['reducedStable'].values(),*row['reducedMatchesNormalZero'].values()])
    if name=='normal-resume':
     row['resumeMatchesNormalLate']={k:diff(v,normal_late[k]) for k,v in images.items() if k in normal_late}
     row['pass'] &= len(row['resumeMatchesNormalLate'])==4 and all(m['rgbPeak']==m['alphaPeak']==0 for m in row['resumeMatchesNormalLate'].values())
    all_pass &= row['pass'];save()
   proof['disposed']=page.evaluate('()=>window.__waterfallFixture.dispose()')
   require(proof['disposed']['closed'] and proof['disposed']['allocatedPixels']==0 and proof['disposed']['pages']==0,'GPU disposal failed')
   proof['completed']=True
   proof['rawPhasesComplete']=len(proof['frames'])==len(PHASES) and all('rawVisualPass' in r for r in proof['frames'])
   proof['rawVisualPass']=proof['rawPhasesComplete'] and all(r['rawVisualPass'] for r in proof['frames'])
   proof['compositorPhasesComplete']=proof['rawPhasesComplete'] and all(r.get('compositorComplete',False) for r in proof['frames'])
   proof['pass']=all_pass and len(proof['frames'])==len(PHASES) and not proof['errors']
   save();browser.close();browser=None
 except Exception as e:
  proof['errors'].append(str(e));proof['traceback']=traceback.format_exc();save();raise
 finally:
  if browser:
   try:browser.close()
   except Exception:pass
  if server:server.shutdown();server.server_close()
  save()
 return proof
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--root',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--correctness-only',action='store_true');p.add_argument('--headed',action='store_true');a=p.parse_args()
 result=run(a.root.resolve(),a.out.resolve(),a.correctness_only,a.headed)
 print(json.dumps({k:result[k] for k in ['pass','completed','correctnessOnly','physicalPerformanceVerified','releaseGatePass']},indent=2))
 if not result['pass']:raise SystemExit(1)
