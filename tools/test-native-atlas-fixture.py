#!/usr/bin/env python3
"""Actual Chromium five authored atlas actors correctness fixture. No timing and no release gate."""
import argparse, base64, hashlib, io, json, pathlib, re, threading, traceback
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from PIL import Image, ImageChops

WIDTH,HEIGHT=1336,324
RGB_MAX=5 # Existing small visible pixel tolerance; never weaken after a run.
# Absolute fixed wall clock independent from room time; reduced motion still ticks once/second.
WALL=1700000000000
PHASES=[
 ('idle-zero',0.,False,[],0),('idle-moving',.367,False,[],370),
 ('all-clicks',.4,False,['sky-city','brass-scope','orrery'],400),
 ('active-first',.73,False,[],730),
 ('orrery-overlap',1.1,False,['orrery'],1100),
 ('all-overlap',1.7,False,['sky-city','brass-scope'],1700),
 ('overlapping-motion',2.4,False,[],2400),
 ('first-turn-expiry',3.551,False,[],3550),
 ('second-turn-expiry',4.251,False,[],4250),
 ('city-expiry',4.701,False,[],4700),
 ('scope-expiry',5.001,False,[],5000),
 ('reduced-entry',5.2,True,['sky-city','brass-scope','orrery'],5200),
 ('reduced-same-second',5.7,True,[],5700),
 ('reduced-next-second',6.3,True,[],6300),
 ('resume',6.5,False,[],6500),
 ('resume-click',6.7,False,['orrery','sky-city','brass-scope'],6700),
 ('resume-active',7.1,False,[],7100),
]
def sha(b):return hashlib.sha256(b).hexdigest()
def require(v,msg):
 if not v:raise RuntimeError(msg)
def verify_stage(root):
 manifest=(root/'atlas-stage.sha256').read_bytes();prov=json.loads((root/'atlas-provenance.json').read_text(encoding='utf8'))
 require(prov['manifest']==sha(manifest) and prov['base']=='486f2b56a95c36ffb0446b6155e6ee56c889d532' and prov['frozenArtifact']==18302380345 and prov['frozenManifest']=='3360e3afcb72d8d681eb577db8eb725246d4dcec0fd95e110415604c99431044','Wrong fixture stage provenance')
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
           'oracle':{'x':0,'y':340,'width':WIDTH,'height':HEIGHT}}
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
  'rgbTolerance':RGB_MAX,'crop':[48,-4,1384,320],'scale':1,'pixels':[WIDTH,HEIGHT],'frames':[],
  'pass':False,'completed':False,'errors':[],'console':[]}
 def save():(out/'atlas-proof.json').write_text(json.dumps(proof,indent=2,sort_keys=True)+'\n',encoding='utf8')
 save()
 server=None;browser=None
 try:
  proof['stage']=verify_stage(root)
  server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root/'stage')))
  threading.Thread(target=server.serve_forever,daemon=True).start()
  url=f'http://127.0.0.1:{server.server_address[1]}/test/atlas-native-fixture.html?fixture=1'+('&correctnessOnly=1' if correctness_only else '')
  with sync_playwright() as p:
   # Software flags only when explicitly requested; never silently downgrade strict physical arm.
   args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if correctness_only else []
   browser=p.chromium.launch(headless=not headed,args=args)
   page=browser.new_page(viewport={'width':1360,'height':720},timezone_id='UTC',device_scale_factor=1,reduced_motion='no-preference')
   page.on('pageerror',lambda e:proof['errors'].append(str(e)))
   page.on('console',lambda msg:proof['console'].append({'type':msg.type,'text':msg.text}) if msg.type in ('error','warning') else None)
   page.goto(url,wait_until='load')
   page.wait_for_function("()=>window.__atlasFixture?.ready===true||!!window.__atlasError",timeout=45000)
   error=page.evaluate('window.__atlasError||null')
   if error:
    proof['hardwareOrBootHold']=error;save();raise RuntimeError(error)
   info=page.evaluate("()=>{const a=window.__atlasFixture;return {witness:a.witness,crop:a.crop,width:a.width,height:a.height,bboxes:a.bboxes,slots:a.slots,points:a.points,initial:a.initial,devicePixelRatio,hidden:document.hidden}}")
   proof['device']=info
   require(info['devicePixelRatio']==1 and not info['hidden'] and info['width']==WIDTH and info['height']==HEIGHT and info['crop']==proof['crop'],'Wrong browser projection')
   witness=info['witness']
   require(witness['correctnessOnly']==correctness_only and witness['fixtureOnly'] is True and witness['physicalPerformanceVerified'] is False,'Wrong fixture witness')
   if not correctness_only:require(witness['physicalCandidate'] is True,'Strict physical hardware gate failed')
   init=info['initial'];require(init['uploads']==4 and init['uploadedPixels']==1166368 and init['pages']==1 and init['frames']==0 and init['calls']==0,'Wrong exact initial texture/call state')
   expected_ids=['sky-city','wall-clock','windmill','orrery','brass-scope']
   require([s['id'] for s in info['slots']]==expected_ids,'wrong source order')
   require([s['index'] for s in info['slots']]==[1,12,21,22,33],'wrong source slot indices')
   # Compositor geometry failure must not discard the independent raw phase series.
   try:
    compositor_rects=fixed_compositor_rects(page)
    proof['compositorGeometry']=compositor_rects
   except Exception as e:
    compositor_rects=None;proof['compositorGeometryHold']=str(e)
   save()
   all_pass=True;prior_calls=0;known={};expected_counts=[20,5,3,21,4]
   actor_boxes=info['bboxes']
   for i,(name,t,still,actions,wall_offset) in enumerate(PHASES):
    data=page.evaluate('([t,w,s,a])=>window.__atlasFixture.draw(t,w,s,a)',[t,WALL+wall_offset,still,actions])
    row={'name':name,'time':t,'reduced':still,'wallMs':WALL+wall_offset,'stats':data['stats'],'hits':data['hits'],'state':data['state'],'commandSHA':data['commandSHA'],'batches':data['batches']}
    require(data['t']==t and data['still']==still and data['wallMs']==WALL+wall_offset,'wrong requested phase')
    require(data['order']==expected_ids and [b['id'] for b in data['batches']]==expected_ids and [b['count'] for b in data['batches']]==expected_counts,'source actor ordering/count changed')
    require([v['id'] for v in data['hits']]==actions and all(v['accepted']==(not still) for v in data['hits']),'input phase mismatch')
    kinds=['shape' if x=='shape' else 'sprite' for b in data['batches'] for x in b['kind']]
    runs=1+sum(a!=b for a,b in zip(kinds,kinds[1:]))
    raw_rgba=load_raw(data['raw']);oracle_rgba=load_raw(data['oracle'])
    raw_rgba.save(out/(name+'-raw-readback.png'));oracle_rgba.save(out/(name+'-oracle-readback.png'))
    images={'raw-readback':raw_rgba,'oracle-readback':oracle_rgba}
    row['comparisons']={'rawVsOracleReadback':diff(raw_rgba,oracle_rgba)}
    row['perActorRaw']={k:diff(raw_rgba.crop(box),oracle_rgba.crop(box)) for k,box in actor_boxes.items()}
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
      row['perActorCompositor']={k:diff(images['raw-compositor'].crop(box),images['oracle-compositor'].crop(box)) for k,box in actor_boxes.items()}
     except Exception as e:row['compositorHold']=str(e)
    row['rgbaSHA256']={k:sha(v.tobytes()) for k,v in images.items()}
    row['opaqueAlpha']={k:alpha_opaque(v) for k,v in images.items()}
    row['compositorComplete']=all(k in images for k in ('raw-compositor','oracle-compositor')) and 'compositorHold' not in row
    stats=data['stats'];row['immutableUploads']=all(stats[k]==init[k] for k in ['uploads','uploadedPixels','allocatedPixels','pages'])
    row['runOrderCounter']=stats['frames']==i+1 and stats['lastCommands']==sum(expected_counts) and stats['lastRuns']==runs and stats['calls']==prior_calls+runs and stats['lastStrips']==1
    prior_calls=stats['calls']
    row['visualPass']=row['compositorComplete'] and all(row['opaqueAlpha'].values()) and all(visual_gate(m) for m in row['comparisons'].values())
    row['pass']=row['visualPass'] and row['immutableUploads'] and row['runOrderCounter']
    # Overlap region is intentionally shared in the orrery/scope reporting crops.
    if name in ('idle-zero','reduced-entry','reduced-same-second'):known[name]=images
    if name=='idle-moving':
     row['actorMotion']={kind:{actor:diff(image.crop(box),known['idle-zero'][kind].crop(box))['rgbChangedPixels'] for actor,box in actor_boxes.items()} for kind,image in images.items() if kind in known['idle-zero']}
     row['motionPass']=len(row['actorMotion'])==4 and all(all(n>0 for n in values.values()) for values in row['actorMotion'].values());row['pass'] &= row['motionPass']
    if name in ('reduced-same-second','reduced-next-second'):
     before=known['reduced-entry']
     row['reducedStability']={kind:{actor:diff(image.crop(box),before[kind].crop(box))['rgbChangedPixels'] for actor,box in actor_boxes.items()} for kind,image in images.items() if kind in before}
     row['reducedPass']=len(row['reducedStability'])==4 and all(all((n>0 if name=='reduced-next-second' and actor=='wall-clock' else n==0) for actor,n in values.items()) for values in row['reducedStability'].values());row['pass'] &= row['reducedPass']
    all_pass &= row['pass'];save()
   proof['disposed']=page.evaluate('()=>window.__atlasFixture.dispose()')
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
