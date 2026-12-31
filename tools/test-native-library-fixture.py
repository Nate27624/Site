#!/usr/bin/env python3
"""Actual Chromium three authored library slots correctness fixture. No timing and no release gate."""
import argparse, base64, hashlib, io, json, pathlib, re, threading, traceback
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from PIL import Image, ImageChops

WIDTH,HEIGHT=162,225
RGB_MAX=5 # Existing small visible pixel tolerance; never weaken after a run.
# Source clock, click IDs, hover point and separate static background witness.
OFF=[-1,-1];HOVER=[554.5,246.8]
PHASES=[
 ('background-only',0.,False,[],OFF,True),('initial-rest',.01,False,[],OFF,False),
 ('shelf-click',.10,False,['observatory-library'],OFF,False),('shelf-first-fall',.25,False,[],OFF,False),
 ('shelf-reverse',.45,False,['library-east'],OFF,False),('shelf-reversing',.68,False,[],OFF,False),
 ('journal-click',1.10,False,['open-journal'],OFF,False),('journal-first',1.25,False,[],OFF,False),
 ('journal-overlap',1.5,False,[],OFF,False),('journal-turn',1.9,False,[],OFF,False),
 ('journal-late',2.3,False,[],OFF,False),('journal-settle',2.76,False,[],OFF,False),
 ('idle-curl',3.0,False,[],OFF,False),('idle-curl-late',3.7,False,[],OFF,False),
 ('hover-enter',4.2,False,[],HOVER,False),('hover-held-1',4.25,False,[],HOVER,False),
 ('hover-held-2',4.3,False,[],HOVER,False),('hover-leave',4.35,False,[],OFF,False),
 ('hover-settle-1',4.4,False,[],OFF,False),('hover-settle-2',4.45,False,[],OFF,False),
 ('hover-settle-3',4.5,False,[],OFF,False),('hover-settle-4',4.55,False,[],OFF,False),
 ('hover-settle-5',4.6,False,[],OFF,False),('hover-settle-6',4.7,False,[],OFF,False),
 ('reduced-entry',5.2,True,['observatory-library','open-journal'],OFF,False),
 ('reduced-hold',5.6,True,[],HOVER,False),('reduced-hold-late',6.3,True,[],OFF,False),
 ('resume-shelf',6.5,False,['library-east'],OFF,False),('resume-shelf-active',6.9,False,[],OFF,False),
 ('resume-journal',7.1,False,['open-journal'],OFF,False),('resume-overlap',7.65,False,[],OFF,False),
 ('resume-journal-late',8.3,False,[],OFF,False),('resume-settle',9.2,False,[],OFF,False),
]
def sha(b):return hashlib.sha256(b).hexdigest()
def require(v,msg):
 if not v:raise RuntimeError(msg)
def verify_stage(root):
 manifest=(root/'library-stage.sha256').read_bytes();prov=json.loads((root/'library-provenance.json').read_text(encoding='utf8'))
 require(prov['manifest']==sha(manifest) and prov['base']=='bae266749e18e065be6d7e9894a6a81af00c84ff' and prov['canonicalArtManifest']=='2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630' and prov['stageArtManifestSHA256']=='cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0' and prov['assetSetSHA256']=='7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7' and prov['artifactInputs'] is False and prov['artBytes']==10575045,'Wrong fixture stage provenance')
 paths={}
 for line in manifest.decode().splitlines():
  h,n=line.split(maxsplit=1);p=pathlib.PurePosixPath(n);require(n.startswith('stage/') and '..' not in p.parts and re.fullmatch('[a-f0-9]{64}',h) and n not in paths,'Bad staged manifest entry')
  require(sha((root/n).read_bytes())==h,'Wrong staged file '+n);paths[n]=h
 require(len(paths)==85 and set(paths)=={p.relative_to(root).as_posix() for p in (root/'stage').rglob('*') if p.is_file()},'Stage inventory mismatch')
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
           'oracle':{'x':178,'y':0,'width':WIDTH,'height':HEIGHT}}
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
  'rgbTolerance':RGB_MAX,'crop':[542,200,650,350],'scale':1.5,'pixels':[WIDTH,HEIGHT],'frames':[],
  'pass':False,'completed':False,'errors':[],'console':[]}
 def save():(out/'library-proof.json').write_text(json.dumps(proof,indent=2,sort_keys=True)+'\n',encoding='utf8')
 save()
 server=None;browser=None
 try:
  proof['stage']=verify_stage(root)
  server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root/'stage')))
  threading.Thread(target=server.serve_forever,daemon=True).start()
  url=f'http://127.0.0.1:{server.server_address[1]}/test/library-native-fixture.html?fixture=1'+('&correctnessOnly=1' if correctness_only else '')
  with sync_playwright() as p:
   # Software flags only when explicitly requested; never silently downgrade strict physical arm.
   args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if correctness_only else []
   browser=p.chromium.launch(headless=not headed,args=args)
   page=browser.new_page(viewport={'width':360,'height':270},timezone_id='UTC',device_scale_factor=1,reduced_motion='no-preference')
   page.on('pageerror',lambda e:proof['errors'].append(str(e)))
   page.on('console',lambda msg:proof['console'].append({'type':msg.type,'text':msg.text}) if msg.type in ('error','warning') else None)
   page.goto(url,wait_until='load')
   page.wait_for_function("()=>window.__libraryFixture?.ready===true||!!window.__libraryError",timeout=45000)
   error=page.evaluate('window.__libraryError||null')
   if error:
    proof['hardwareOrBootHold']=error;save();raise RuntimeError(error)
   info=page.evaluate("()=>{const a=window.__libraryFixture;return {witness:a.witness,crop:a.crop,scale:a.scale,width:a.width,height:a.height,slots:a.slots,points:a.points,hitSamples:a.hitSamples,oracleRaster:a.oracleRaster,initial:a.initial,devicePixelRatio,hidden:document.hidden}}")
   proof['device']=info
   require(info['devicePixelRatio']==1 and not info['hidden'] and info['width']==WIDTH and info['height']==HEIGHT and info['crop']==proof['crop'] and info['scale']==1.5,'Wrong browser projection')
   witness=info['witness']
   require(witness['correctnessOnly']==correctness_only and witness['fixtureOnly'] is True and witness['physicalPerformanceVerified'] is False,'Wrong fixture witness')
   if not correctness_only:require(witness['physicalCandidate'] is True,'Strict physical hardware gate failed')
   init=info['initial'];require(init['uploads']==8 and init['uploadedPixels']==6215434 and init['pages']>0 and init['frames']==0 and init['calls']==0,'Wrong exact initial texture/call state')
   expected_ids=['observatory-library','library-east','open-journal']
   require([s['id'] for s in info['slots']]==expected_ids and [s['index'] for s in info['slots']]==[24,25,26],'wrong source painter order')
   require(info['hitSamples']>=18000 and info['oracleRaster'] is True,'actual source hit / fixed direct oracle mode absent')
   # Compositor geometry failure must not discard the independent raw phase series.
   try:
    compositor_rects=fixed_compositor_rects(page)
    proof['compositorGeometry']=compositor_rects
   except Exception as e:
    compositor_rects=None;proof['compositorGeometryHold']=str(e)
   save()
   all_pass=True;prior_calls=0;known={};scope_depth=0;linear2=linear3=0;foreground_count=0;accepted_normal=[];accepted_reduced=[]
   for i,(name,t,still,actions,pointer,background_only) in enumerate(PHASES):
    data=page.evaluate('([t,s,a,p,b])=>window.__libraryFixture.draw(t,s,a,p,b)',[t,still,actions,pointer,background_only])
    row={'name':name,'time':t,'reduced':still,'backgroundOnly':background_only,'stats':data['stats'],'inputs':data['inputs'],'live':data['live'],'journalLive':data['journalLive'],'shelfState':data['shelfState'],'commandSHA':data['commandSHA'],'coverage':data['coverage']}
    require(data['time']==t and data['reduced']==still and data['backgroundOnly']==background_only and data['pointer']==pointer,'wrong requested phase')
    if background_only:require(not data['coverage'],'actors leaked into background witness')
    else:
     require([x['id'] for x in data['coverage']]==expected_ids and [x['index'] for x in data['coverage']]==[24,25,26],'source painter order changed')
     for x in data['coverage']:
      scope_depth=max(scope_depth,x['maxDepth']);linear2+=x['linear2'];linear3+=x['linear3'];foreground_count+=x['foregroundPaths']
      if x['id']!='open-journal':require(x['foregroundPaths']==2,'source foreground mask missing')
    require([x['id'] for x in data['inputs']]==actions,'source input sequence changed')
    for x in data['inputs']:(accepted_reduced if still else accepted_normal).append(x['accepted'])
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
    count=5+sum(x['count'] for x in data['coverage'])
    row['runOrderCounter']=stats['frames']==i+1 and stats['lastCommands']==count and stats['lastRuns']>0 and stats['calls']>prior_calls and stats['lastStrips']==1
    prior_calls=stats['calls']
    row['visualPass']=row['compositorComplete'] and all(row['opaqueAlpha'].values()) and all(visual_gate(m) for m in row['comparisons'].values())
    row['pass']=row['visualPass'] and row['immutableUploads'] and row['runOrderCounter']
    if name in ('background-only','initial-rest','hover-enter','reduced-entry'):known[name]=images
    if name in ('shelf-first-fall','shelf-reversing','journal-overlap','journal-turn','idle-curl','resume-overlap'):
     row['motionFromRest']={k:diff(v,known['initial-rest'][k])['rgbChangedPixels'] for k,v in images.items() if k in known['initial-rest']}
     row['motionPass']=len(row['motionFromRest'])==4 and all(v>0 for v in row['motionFromRest'].values());row['pass'] &= row['motionPass']
    if name in ('hover-held-1','hover-held-2'):
     row['hoverDifference']={k:diff(v,known['hover-enter'][k])['rgbChangedPixels'] for k,v in images.items() if k in known['hover-enter']}
     row['hoverPass']=len(row['hoverDifference'])==4 and all(n>0 for n in row['hoverDifference'].values()) and 'observatory-library' in data['live'];row['pass'] &= row['hoverPass']
    if name in ('reduced-hold','reduced-hold-late'):
     row['reducedParity']={k:diff(v,known['reduced-entry'][k]) for k,v in images.items() if k in known['reduced-entry']}
     row['reducedPass']=len(row['reducedParity'])==4 and all(m['rgbPeak']==m['alphaPeak']==0 for m in row['reducedParity'].values()) and not data['live'] and not data['journalLive'];row['pass'] &= row['reducedPass']
    all_pass &= row['pass'];save()
   proof['sourceCoverage']={'maxScopeDepth':scope_depth,'linear2':linear2,'linear3':linear3,'foregroundPaths':foreground_count,'normalAccepted':accepted_normal,'reducedAccepted':accepted_reduced}
   require(scope_depth>=3 and linear2>0 and linear3>0 and foreground_count==4*(len(PHASES)-1) and all(accepted_normal) and accepted_reduced==[False,False],'Missing actual source scope/input coverage')
   proof['disposed']=page.evaluate('()=>window.__libraryFixture.dispose()')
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
