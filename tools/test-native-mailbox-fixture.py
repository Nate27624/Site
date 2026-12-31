#!/usr/bin/env python3
"""Actual Chromium four authored mailbox slots correctness fixture. No timing and no release gate."""
import argparse, base64, hashlib, io, json, pathlib, re, threading, traceback
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from PIL import Image, ImageChops

WIDTH,HEIGHT=171,171
RGB_MAX=5 # Existing small visible pixel tolerance; never weaken after a run.
# Exact source hinge singularity on the opening arc; preserve nearby poses too.
import math
SINGULAR=.1+.36*math.acos(1-2/1.34)/math.pi
PHASES=[
 ('rest',0.,False,[]),
 ('clicked',.1,False,['mailbox']),
 ('duplicate-blocked',.15,False,['mail-door']),
 ('letter-before',.249,False,[]),('letter-start',.25,False,[]),
 ('hinge-before',SINGULAR-.001,False,[]),('hinge-singular',SINGULAR,False,[]),('hinge-after',SINGULAR+.001,False,[]),
 ('door-open',.46,False,[]),('letter-rising',.65,False,[]),
 ('letter-high',1.05,False,[]),('flag-peak',1.2,False,[]),
 ('close-reopen',1.3,False,['close','mail-garden']),
 ('reopen-flight',1.8,False,[]),('reopen-flag',2.4,False,[]),
 ('reopen-close-start',3.0,False,[]),('reopen-letter-end',3.3,False,[]),
 ('reopen-door-settled',3.6,False,[]),('reopen-rest',3.8,False,['close']),
 ('reduced-keyboard',4.0,True,['keyboard']),('reduced-hold',4.4,True,[]),
 ('reduced-close-reopen',4.6,True,['close','mail-post']),('reduced-hold-late',5.1,True,[]),
 ('resume-keyboard',5.3,False,['close','keyboard']),('resume-opening',5.6,False,[]),
 ('resume-letter',6.3,False,[]),('resume-close',7.05,False,['close']),('resume-rest',7.8,False,[])
]
def sha(b):return hashlib.sha256(b).hexdigest()
def require(v,msg):
 if not v:raise RuntimeError(msg)
def verify_stage(root):
 manifest=(root/'mailbox-stage.sha256').read_bytes();prov=json.loads((root/'mailbox-provenance.json').read_text(encoding='utf8'))
 require(prov['manifest']==sha(manifest) and prov['base']=='5aa1e65500330e2150a36abade6bfd24605f95c7' and prov['canonicalArtManifest']=='2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630' and prov['stageArtManifestSHA256']=='cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0' and prov['assetSetSHA256']=='7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7' and prov['artifactInputs'] is False and prov['artBytes']==10575045,'Wrong fixture stage provenance')
 paths={}
 for line in manifest.decode().splitlines():
  h,n=line.split(maxsplit=1);p=pathlib.PurePosixPath(n);require(n.startswith('stage/') and '..' not in p.parts and re.fullmatch('[a-f0-9]{64}',h) and n not in paths,'Bad staged manifest entry')
  require(sha((root/n).read_bytes())==h,'Wrong staged file '+n);paths[n]=h
 require(len(paths)==98 and set(paths)=={p.relative_to(root).as_posix() for p in (root/'stage').rglob('*') if p.is_file()},'Stage inventory mismatch')
 require(prov['preservedPaths']==83 and prov['releaseGatePass'] is False and prov['physicalPerformanceVerified'] is False,'Wrong release scope')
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
 h=rgb.histogram();ah=al.histogram();peak=max(rgb.getextrema());alpha=max(al.getextrema());n=a.width*a.height
 return {'rgbPeak':peak,'alphaPeak':alpha,'rgbChangedPixels':n-h[0],'rgbAboveTolerance':sum(h[RGB_MAX+1:]),
  'alphaChangedPixels':n-ah[0],'rgbBounds':rgb.getbbox(),'alphaBounds':al.getbbox(),
  'meanAbsoluteRGB':sum(sum(i*c for i,c in enumerate(x.histogram())) for x in (r,g,bl))/(n*3)}
def alpha_opaque(im):return im.getchannel('A').getextrema()==(255,255)
def visual_gate(metrics):return metrics['rgbPeak']<=RGB_MAX and metrics['alphaPeak']==0
def fixed_compositor_rects(page,apply=True):
 # Integer fixed CSS positions avoid Playwright rounding a fractional locator
 # rectangle into an extra screenshot row. The exact pixel clip is explicit.
 expected={'raw':{'x':0,'y':0,'width':WIDTH,'height':HEIGHT},
           'oracle':{'x':187,'y':0,'width':WIDTH,'height':HEIGHT}}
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
  'rgbTolerance':RGB_MAX,'crop':[680,625,794,739],'scale':1.5,'pixels':[WIDTH,HEIGHT],'frames':[],
  'pass':False,'completed':False,'errors':[],'console':[]}
 def save():(out/'mailbox-proof.json').write_text(json.dumps(proof,indent=2,sort_keys=True)+'\n',encoding='utf8')
 save()
 server=None;browser=None
 try:
  proof['stage']=verify_stage(root)
  server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root/'stage')))
  threading.Thread(target=server.serve_forever,daemon=True).start()
  url=f'http://127.0.0.1:{server.server_address[1]}/test/mailbox-native-fixture.html?fixture=1'+('&correctnessOnly=1' if correctness_only else '')
  with sync_playwright() as p:
   # Software flags only when explicitly requested; never silently downgrade strict physical arm.
   args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if correctness_only else []
   browser=p.chromium.launch(headless=not headed,args=args)
   page=browser.new_page(viewport={'width':420,'height':220},timezone_id='UTC',device_scale_factor=1,reduced_motion='no-preference')
   page.on('pageerror',lambda e:proof['errors'].append(str(e)))
   page.on('console',lambda msg:proof['console'].append({'type':msg.type,'text':msg.text}) if msg.type in ('error','warning') else None)
   page.goto(url,wait_until='load')
   page.wait_for_function("()=>window.__mailFixture?.ready===true||!!window.__mailError",timeout=45000)
   error=page.evaluate('window.__mailError||null')
   if error:
    proof['hardwareOrBootHold']=error;save();raise RuntimeError(error)
   info=page.evaluate("()=>{const a=window.__mailFixture;return {witness:a.witness,crop:a.crop,scale:a.scale,width:a.width,height:a.height,slots:a.slots,points:a.points,hitSamples:a.hitSamples,hitPositive:a.hitPositive,initial:a.initial,devicePixelRatio,hidden:document.hidden}}")
   proof['device']=info
   require(info['devicePixelRatio']==1 and not info['hidden'] and info['width']==WIDTH and info['height']==HEIGHT and info['crop']==proof['crop'] and info['scale']==1.5,'Wrong browser projection')
   witness=info['witness']
   require(witness['correctnessOnly']==correctness_only and witness['fixtureOnly'] is True and witness['physicalPerformanceVerified'] is False,'Wrong fixture witness')
   if not correctness_only:require(witness['physicalCandidate'] is True,'Strict physical hardware gate failed')
   init=info['initial'];require(init['uploads']==14 and init['uploadedPixels']==110354 and init['pages']==1 and init['frames']==0 and init['calls']==0,'Wrong exact initial texture/call state')
   expected_ids=['mailbox','mail-door','mail-flag','mail-letter']
   require([s['id'] for s in info['slots']]==expected_ids and [s['index'] for s in info['slots']]==[39,40,41,42],'wrong source painter order')
   require(info['hitSamples']>=3400 and info['hitPositive']>0,'actual source mask probes absent')
   # Compositor geometry failure must not discard the independent raw phase series.
   try:
    compositor_rects=fixed_compositor_rects(page)
    proof['compositorGeometry']=compositor_rects
   except Exception as e:
    compositor_rects=None;proof['compositorGeometryHold']=str(e)
   save()
   all_pass=True;prior_calls=0;known={};any_clipped=False;accepted_reduced=[];accepted_normal=[]
   for i,(name,t,still,actions) in enumerate(PHASES):
    data=page.evaluate('([t,s,a])=>window.__mailFixture.draw(t,s,a)',[t,still,actions])
    row={'name':name,'time':t,'reduced':still,'stats':data['stats'],'input':data['input'],'snapshot':data['snapshot'],'originalAnimating':data['originalAnimating'],'browserTrace':data['browserTrace'],'commandSHA':data['commandSHA'],'coverage':data['coverage']}
    require(data['time']==t and data['reduced']==still,'wrong requested phase')
    require([x['id'] for x in data['coverage']]==expected_ids and [x['index'] for x in data['coverage']]==[39,40,41,42],'source actor ordering changed')
    require([x['kind'] for x in data['input']]==actions,'source input sequence changed')
    any_clipped |= any(x['outsideVertices']>0 for x in data['coverage'])
    for x in data['input']:
     if x['kind']!='close' and x['accepted']:(accepted_reduced if still else accepted_normal).append(x['kind'])
    raw_rgba=load_raw(data['raw']);oracle_rgba=load_raw(data['oracle'])
    raw_rgba.save(out/(name+'-raw-readback.png'));oracle_rgba.save(out/(name+'-oracle-readback.png'))
    images={'raw-readback':raw_rgba,'oracle-readback':oracle_rgba}
    row['comparisons']={'rawVsOracleReadback':diff(raw_rgba,oracle_rgba)}
    row['rawVisualPass']=alpha_opaque(raw_rgba) and alpha_opaque(oracle_rgba) and visual_gate(row['comparisons']['rawVsOracleReadback'])
    proof['frames'].append(row);save()
    if compositor_rects is None:row['compositorHold']=proof.get('compositorGeometryHold','Compositor geometry unavailable')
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
     except Exception as e:row['compositorHold']=str(e)
    row['rgbaSHA256']={k:sha(v.tobytes()) for k,v in images.items()}
    row['opaqueAlpha']={k:alpha_opaque(v) for k,v in images.items()}
    row['compositorComplete']=all(k in images for k in ('raw-compositor','oracle-compositor')) and 'compositorHold' not in row
    stats=data['stats'];row['immutableUploads']=all(stats[k]==init[k] for k in ['uploads','uploadedPixels','allocatedPixels','pages'])
    count=sum(len(x['keys']) for x in data['coverage'])
    row['runOrderCounter']=stats['frames']==i+1 and stats['lastCommands']==count and stats['lastRuns']==1 and stats['calls']==prior_calls+1 and stats['lastStrips']==1
    prior_calls=stats['calls']
    row['visualPass']=row['compositorComplete'] and all(row['opaqueAlpha'].values()) and all(visual_gate(m) for m in row['comparisons'].values())
    row['pass']=row['visualPass'] and row['immutableUploads'] and row['runOrderCounter']
    if name=='rest':known['rest']=images
    if name in ('door-open','letter-high','reopen-flight','resume-letter'):
     row['motionFromRest']={k:diff(v,known['rest'][k])['rgbChangedPixels'] for k,v in images.items() if k in known['rest']}
     row['motionPass']=len(row['motionFromRest'])==4 and all(v>0 for v in row['motionFromRest'].values());row['pass'] &= row['motionPass']
    if name in ('reopen-rest','reduced-keyboard','reduced-hold','reduced-close-reopen','reduced-hold-late','resume-rest'):
     row['restParity']={k:diff(v,known['rest'][k]) for k,v in images.items() if k in known['rest']}
     row['restPass']=len(row['restParity'])==4 and all(v['rgbPeak']==v['alphaPeak']==0 for v in row['restParity'].values());row['pass'] &= row['restPass']
    all_pass &= row['pass'];save()
   proof['visibleSourceCoverage']={'outsideParentVerticesObserved':any_clipped,'acceptedNormal':accepted_normal,'acceptedReduced':accepted_reduced}
   require(any_clipped and accepted_normal==['mailbox','mail-garden','keyboard'] and accepted_reduced==['keyboard','mail-post'],'source motion/hit coverage absent')
   proof['disposed']=page.evaluate('()=>window.__mailFixture.dispose()')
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
