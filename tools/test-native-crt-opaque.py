#!/usr/bin/env python3
"""Actual Chromium exact native CRT source/GPU upload correctness fixture."""
import argparse,base64,hashlib,json,pathlib,threading,traceback
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import numpy as np
from PIL import Image
BASE='cbf5bb64a25a5cd35b72b7c55992a9d90b9d763f'
SUPPORT_ROWS=[[0,0],[45,50],[40,50],[35,50],[30,50],[24,50],[19,50],[14,50],[9,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,46],[4,42],[4,39],[4,35],[4,31],[4,27],[4,23],[4,19],[4,16],[4,12],[4,8],[0,0],[0,0]]
SUPPORT_SHA='8c981343fbe0a3251def4f277495c18bf0856a4052c6374c842c1a9731d13d20'
CURRENT_CONSUMER_PINS={"labs/world/native-scene-order.js":"59e5f72eba83ff6b558998ba54e2a8b7a81c5b9e","labs/world/pond-gpu.js":"74f889674acca2d64c5540fd6e22cd255b31891a","labs/world/gpu-atlas-actors.js":"aa68d5af522c6f6b83add44d4bdb1da8e5ff2bf9","labs/world/gpu-blossom.js":"eaf1efdaa3112e6db3c269d1ed518809ed5c7c93","labs/world/painter-slots.js":"e5547e617d4dbb8d65821251a834addc98c7b00f"}
def sha(b):return hashlib.sha256(b).hexdigest()
def require(v,m):
 if not v:raise RuntimeError(m)
def rgba(s,w,h):
 b=base64.b64decode(s,validate=True);require(len(b)==w*h*4,'Wrong RGBA length');return np.frombuffer(b,dtype=np.uint8).reshape(h,w,4).copy()
def pm(a):
 x=a.astype(np.float64);x[:,:,:3]=np.rint(x[:,:,:3]*x[:,:,3:4]/255);return x.astype(np.int16)
def straight(a):
 x=a.astype(np.float64);al=x[:,:,3:4];rgb=np.divide(x[:,:,:3]*255,al,out=np.zeros_like(x[:,:,:3]),where=al!=0)
 return np.concatenate([np.rint(np.clip(rgb,0,255)),al],axis=2).astype(np.uint8)
def metrics(a,b):
 d=np.abs(a.astype(np.int16)-b.astype(np.int16));rgb=d[:,:,:3].max(axis=2);al=d[:,:,3]
 return {'alphaPeak':int(al.max()),'alphaChanged':int((al>0).sum()),'premulRGBPeak':int(rgb.max()),'rgbAbove1':int((rgb>1).sum()),'changed':int((d>0).any(axis=2).sum())}
def exact(m):return m['alphaPeak']==0 and m['premulRGBPeak']<=1
def save(out,name,a):Image.fromarray(a,'RGBA').save(out/(name+'.png'))
def stage(root):
 p=json.loads((root/'crt-opaque-provenance.json').read_text(encoding='utf8'));m=(root/'crt-opaque-stage.sha256').read_bytes()
 require(p['base']==BASE and p['manifestSHA256']==sha(m) and p['preservedPaths']==83 and p['art']['assetSetSHA256']=='7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7' and p['currentConsumerPinsVerified'] and p['currentConsumerPins']==CURRENT_CONSUMER_PINS and not p['art']['consumerSourcePinsVerified'] and not p['crtQualified'],'Wrong native CRT stage')
 seen=set()
 for line in m.decode().splitlines():
  h,n=line.split(maxsplit=1);path=pathlib.PurePosixPath(n);require(not path.is_absolute() and '..' not in path.parts and n not in seen and sha((root/n).read_bytes())==h,'Canonical path mismatch '+n);seen.add(n)
 require(len(seen)==85,'Wrong exact stage inventory');return p
def run(root,out):
 from playwright.sync_api import sync_playwright
 require(not out.exists(),'Fresh evidence directory required');out.mkdir(parents=True)
 proof={'fixtureOnly':True,'softwareCorrectnessOnly':True,'physicalPerformanceVerified':False,'releaseQualified':False,'crtQualified':False,'completed':False,'pass':False,'cases':[],'errors':[],'console':[],'alphaTolerance':0,'premulRGBTolerance':1}
 def checkpoint():(out/'crt-opaque-proof.json').write_text(json.dumps(proof,indent=2,sort_keys=True)+'\n',encoding='utf8')
 checkpoint();server=None
 try:
  proof['stage']=stage(root);server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
  url=f'http://127.0.0.1:{server.server_address[1]}/test/native-crt-opaque.html?fixture=1&correctnessOnly=1&debug=1'
  with sync_playwright() as p:
   browser=p.chromium.launch(headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
   page=browser.new_page(viewport={'width':900,'height':400},device_scale_factor=1,reduced_motion='no-preference')
   page.on('pageerror',lambda e:proof['errors'].append(str(e)));page.on('console',lambda m:proof['console'].append({'type':m.type,'text':m.text}) if m.type in ('warning','error') else None)
   page.goto(url,wait_until='load');page.wait_for_function("()=>window.__crtOracle?.ready===true||!!window.__crtOracleError",timeout=45000)
   error=page.evaluate('window.__crtOracleError||null')
   if error:raise RuntimeError(error)
   info=page.evaluate("()=>{const a=window.__crtOracle;return {fixtureOnly:a.fixtureOnly,softwareCorrectnessOnly:a.softwareCorrectnessOnly,physicalPerformanceVerified:a.physicalPerformanceVerified,dpr:a.dpr,cases:a.cases,userAgent:navigator.userAgent}}")
   require(info['fixtureOnly'] and info['softwareCorrectnessOnly'] and not info['physicalPerformanceVerified'] and info['dpr']==1 and len(info['cases'])==116,'Wrong CRT source scope');proof['browser']=info
   support=np.zeros((50,55),dtype=np.uint8)
   for y,(l,r) in enumerate(SUPPORT_ROWS):support[y,l:r]=255
   require(sha(support.tobytes())==SUPPORT_SHA and int((support>0).sum())==1726,'Wrong immutable source support')
   bproof=page.evaluate('window.__crtOracle.backingProof');table=rgba(bproof.pop('tableAlpha'),55,50);prior=rgba(bproof.pop('prior'),55,50)
   require(bproof['support']==1726 and bproof['bad']==0 and bproof['guardBad']==0 and np.all(table[:,:,3][support>0]==255),'Actual canonical support backing not opaque')
   save(out,'canonical-table-source',table);save(out,'canonical-prior-source',prior);proof['backingProof']=bproof
   for i,c in enumerate(info['cases']):
    d=page.evaluate('i=>window.__crtOracle.capture(i)',i);require(d['case']==c,'Wrong native phase')
    ref=rgba(d['reference'],55,50);op=rgba(d['referenceOpaque'],55,50);gpu=rgba(d['gpuPremul'],55,50);go=rgba(d['gpuOpaque'],55,50)
    for k,a in [('reference',ref),('referenceOpaque',op),('gpu',straight(gpu)),('gpuOpaque',go),('gpuPremul',gpu)]:save(out,f'phase-{i:03d}-{k}',a)
    back=rgba(d['backing'],55,50);save(out,f'phase-{i:03d}-canonical-backing',back)
    actualSupport=ref[:,:,3]>0;expectedSupport=support>0
    maskExact=bool(np.array_equal(actualSupport,expectedSupport) and np.array_equal(gpu[:,:,3],support) and not np.any(gpu[:,:,:3][~expectedSupport]))
    outside=metrics(pm(back[~expectedSupport].reshape(-1,1,4)),go[~expectedSupport].reshape(-1,1,4))
    inside=metrics(pm(op[expectedSupport].reshape(-1,1,4)),gpu[expectedSupport].reshape(-1,1,4))
    row={'case':c,'rawPremul':inside,'opaque':metrics(pm(op),go),'maskExact':maskExact,'nativeOutside':outside,'state':d['state'],'control':d['control'],'bridge':d['bridge']}
    b,a=d['before'],d['after'];require(a['uploads']-b['uploads'] in [0,1] and a['uploadBytes']==a['uploads']*11000 and a['cpuReadbacks']==0 and a['residentCpuPixels']==5500 and a['residentGpuPixels']==2750,'Bounded source upload/residency contract failed')
    if d['props']:
     p0=rgba(d['props']['reference'],96,96);p1=rgba(d['props']['candidate'],96,96);save(out,f'phase-{i:03d}-props-reference',p0);save(out,f'phase-{i:03d}-props-candidate',p1);row['props']=metrics(pm(p0),pm(p1));row['propsStraightChanged']=int((p0!=p1).any(axis=2).sum());row['propsCommands']=d['props']['commands']
    if d['projected']:
     p0=rgba(d['projected']['reference'],110,100);p1=rgba(d['projected']['gpu'],110,100);pb=rgba(d['projected']['backing'],110,100);ps=rgba(d['projected']['support'],110,100);pg=rgba(d['projected']['gpuRaw'],110,100)
     for k,img in [('reference',p0),('gpu',p1),('backing',pb),('support',ps),('gpuRaw',pg)]:save(out,f'phase-{i:03d}-parent-{k}',img)
     outside=ps[:,:,3]==0;row['parentProjected']=metrics(pm(p0),p1);row['parentOutside']=metrics(pm(pb[outside].reshape(-1,1,4)),p1[outside].reshape(-1,1,4));row['parentOutsideAlphaLeak']=int((pg[:,:,3][outside]>0).sum())
    if d['altered']:
     a0=rgba(d['altered']['reference'],55,50);a1=rgba(d['altered']['gpu'],55,50);ab=rgba(d['altered']['backing'],55,50)
     for k,img in [('reference',a0),('gpu',a1),('backing',ab)]:save(out,f'phase-{i:03d}-altered-{k}',img)
     row['altered']=metrics(pm(a0),a1);row['alteredOutside']=metrics(pm(ab[~expectedSupport].reshape(-1,1,4)),a1[~expectedSupport].reshape(-1,1,4));row['alteredBackingChangedOutside']=int((back[~expectedSupport]!=ab[~expectedSupport]).any(axis=1).sum())
    proof['cases'].append(row);checkpoint()
   proof['lifecycle']=page.evaluate('window.__crtOracle.finish()');browser.close()
   proof['completed']=len(proof['cases'])==116
   labels={r['state']['shot']['shot']['label'] for r in proof['cases'] if r['state']['shot']}
   proof['labels']=sorted(labels)
   proof['sourceStatePass']=proof['completed'] and not proof['errors'] and labels=={'STRIKE!','SPARE!','GUTTER','8 PINS','6 PINS','9 PINS','OPEN'} and sum('props' in r for r in proof['cases'])==108 and all(r['propsStraightChanged']==0 for r in proof['cases'] if 'props' in r) and len(proof['lifecycle'])==2 and all(r['control']=={'wake':1,'toggles':2,'detach':1} and r['hidden']['residentCpuPixels']==0 and r['hidden']['residentGpuPixels']==0 and r['hidden']['uploads']==r['before']['uploads'] and r['after']['uploads']==r['before']['uploads']+1 and r['closed']['residentCpuPixels']==0 and r['closed']['residentGpuPixels']==0 for r in proof['lifecycle'])
   proof['sourceCrtRawExact']=all(r['maskExact'] and exact(r['rawPremul']) for r in proof['cases'])
   proof['sourceOutsideExact']=all(r['nativeOutside']['changed']==0 for r in proof['cases']) and all(r['alteredOutside']['changed']==0 and exact(r['altered']) and r['alteredBackingChangedOutside']>0 for r in proof['cases'] if 'altered' in r)
   proof['sourceCrtOpaqueExact']=all(exact(r['opaque']) for r in proof['cases'])
   proof['parentProjectedExact']=all(exact(r['parentProjected']) for r in proof['cases'] if 'parentProjected' in r)
   proof['parentOutsideExact']=all(r['parentOutside']['changed']==0 and r['parentOutsideAlphaLeak']==0 for r in proof['cases'] if 'parentProjected' in r)
   proof['pass']=proof['sourceStatePass'] and proof['sourceCrtRawExact'] and proof['sourceCrtOpaqueExact'] and proof['parentProjectedExact'] and proof['sourceOutsideExact'] and proof['parentOutsideExact']
   # Source timing reports are CPU paint/upload submission only, software
   # renderer. Do not claim physical FPS or whole-world qualification.
   checkpoint()
 except Exception as e:proof['errors'].append(str(e));proof['traceback']=traceback.format_exc();checkpoint();raise
 finally:
  if server:server.shutdown();server.server_close()
  checkpoint()
 return proof
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--root',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();r=run(a.root.resolve(),a.out.resolve());print(json.dumps({k:r.get(k) for k in ['pass','completed','sourceStatePass','sourceCrtRawExact','sourceCrtOpaqueExact','parentProjectedExact','sourceOutsideExact','parentOutsideExact','crtQualified','physicalPerformanceVerified']},indent=2))
 if not r['pass']:raise SystemExit(1)
