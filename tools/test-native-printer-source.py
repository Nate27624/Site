#!/usr/bin/env python3
"""Independent raw/opaque native printer source and authored atlas diagnostics."""
import argparse,base64,hashlib,io,json,pathlib,threading,traceback
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import numpy as np
from PIL import Image
BASE='bae266749e18e065be6d7e9894a6a81af00c84ff'
CURRENT_CONSUMER_PINS={'labs/world/native-scene-order.js':'59e5f72eba83ff6b558998ba54e2a8b7a81c5b9e','labs/world/pond-gpu.js':'74f889674acca2d64c5540fd6e22cd255b31891a','labs/world/gpu-atlas-actors.js':'aa68d5af522c6f6b83add44d4bdb1da8e5ff2bf9','labs/world/gpu-blossom.js':'eaf1efdaa3112e6db3c269d1ed518809ed5c7c93','labs/world/painter-slots.js':'e5547e617d4dbb8d65821251a834addc98c7b00f'}
def sha(b):return hashlib.sha256(b).hexdigest()
def require(v,m):
 if not v:raise RuntimeError(m)
def raw(s,w,h):
 b=base64.b64decode(s,validate=True);require(len(b)==w*h*4,'Wrong raw length');return np.frombuffer(b,dtype=np.uint8).reshape(h,w,4).copy()
def pm(a):
 p=a.astype(np.float64);p[:,:,:3]=np.rint(p[:,:,:3]*p[:,:,3:4]/255);return p.astype(np.int16)
def metrics(a,b):
 d=np.abs(pm(a)-pm(b));rgb=d[:,:,:3].max(axis=2);al=d[:,:,3]
 return {'alphaPeak':int(al.max()),'alphaChanged':int((al>0).sum()),'premulRGBPeak':int(rgb.max()),'rgbAbove1':int((rgb>1).sum()),'straightChangedPixels':int((a!=b).any(axis=2).sum())}
def exact(m):return m['alphaPeak']==0 and m['premulRGBPeak']<=1
def save_png(out,name,a):Image.fromarray(a,'RGBA').save(out/(name+'.png'))
def stage(root):
 p=json.loads((root/'printer-source-provenance.json').read_text(encoding='utf8'));m=(root/'printer-source-stage.sha256').read_bytes()
 require(p['base']==BASE and p['manifestSHA256']==sha(m) and p['preservedPaths']==83 and p['art']['assetSetSHA256']=='7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7' and not p['atlasQualified'] and p['currentConsumerPinsVerified'] and p['currentConsumerPins']==CURRENT_CONSUMER_PINS and not p['art']['consumerSourcePinsVerified'],'Wrong canonical printer source stage')
 seen=set()
 for line in m.decode().splitlines():
  h,n=line.split(maxsplit=1);path=pathlib.PurePosixPath(n);require(not path.is_absolute() and '..' not in path.parts and n not in seen and sha((root/n).read_bytes())==h,'Canonical file mismatch '+n);seen.add(n)
 require(len(seen)==85,'Wrong stage inventory')
 return p
def run(root,out):
 from playwright.sync_api import sync_playwright
 require(not out.exists(),'Fresh evidence directory required');out.mkdir(parents=True)
 proof={'fixtureOnly':True,'softwareCorrectnessOnly':True,'physicalPerformanceVerified':False,'releaseQualified':False,'atlasQualified':False,'completed':False,'pass':False,'cases':[],'models':[],'errors':[],'console':[],'alphaTolerance':0,'premulRGBTolerance':1}
 def checkpoint():(out/'printer-source-proof.json').write_text(json.dumps(proof,indent=2,sort_keys=True)+'\n',encoding='utf8')
 checkpoint();server=None
 try:
  proof['stage']=stage(root);server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
  url=f'http://127.0.0.1:{server.server_address[1]}/test/native-printer-source.html?fixture=1&correctnessOnly=1'
  with sync_playwright() as p:
   browser=p.chromium.launch(headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
   page=browser.new_page(viewport={'width':900,'height':400},device_scale_factor=1,reduced_motion='no-preference')
   page.on('pageerror',lambda e:proof['errors'].append(str(e)));page.on('console',lambda m:proof['console'].append({'type':m.type,'text':m.text}) if m.type in ('warning','error') else None)
   page.goto(url,wait_until='load');page.wait_for_function("()=>window.__printerOracle?.ready===true||!!window.__printerOracleError",timeout=45000)
   e=page.evaluate('window.__printerOracleError||null')
   if e:raise RuntimeError(e)
   info=page.evaluate("()=>{const a=window.__printerOracle;return{fixtureOnly:a.fixtureOnly,softwareCorrectnessOnly:a.softwareCorrectnessOnly,physicalPerformanceVerified:a.physicalPerformanceVerified,dpr:a.dpr,cases:a.cases,userAgent:navigator.userAgent}}")
   require(info['fixtureOnly'] and info['softwareCorrectnessOnly'] and not info['physicalPerformanceVerified'] and info['dpr']==1 and len(info['cases'])==96,'Wrong fixture scope')
   proof['browser']=info
   data=page.evaluate('window.__printerOracle.modelProof');require(data['width']==216 and data['height']==32 and data['cell']==[36,32] and data['anchor']==[-18,-28] and len(data['models'])==6,'Wrong atlas layout')
   png=base64.b64decode(data['png'],validate=True);(out/'native-printer-model-atlas.png').write_bytes(png)
   atlas=raw(data['rgba'],216,32);decoded=raw(data['decodedRGBA'],216,32);png_pixels=np.array(Image.open(io.BytesIO(png)).convert('RGBA'))
   save_png(out,'native-printer-model-atlas-decoded',decoded)
   proof['atlas']={'sha256':sha(png),'pngBytes':len(png),'width':216,'height':32,'cell':[36,32],'anchor':[-18,-28],'encodedRaw':metrics(atlas,png_pixels),'decodedRaw':metrics(atlas,decoded)}
   for i,row in enumerate(data['models']):
    source=raw(row['originalRGBA'],64,64);require(row['index']==i,'Wrong source model order')
    visible=source[:,:,3]>0;outside=visible.copy();outside[4:36,14:50]=False
    require(int(outside.sum())==0 and int(visible.sum())>0 and row['outside']==0 and row['nonzero']==int(visible.sum()),'Source crop clipped original artwork')
    crop=source[4:36,14:50];slot=atlas[:,i*36:(i+1)*36];dec=decoded[:,i*36:(i+1)*36]
    save_png(out,f'model-{i}-original',source);save_png(out,f'model-{i}-crop',crop)
    proof['models'].append({'index':i,'name':row['name'],'sourceBounds':row['sourceBounds'],'nonzero':row['nonzero'],'outside':0,'sourceToAtlas':metrics(crop,slot),'sourceToDecoded':metrics(crop,dec)})
   checkpoint()
   for i,c in enumerate(info['cases']):
    data=page.evaluate('i=>window.__printerOracle.capture(i)',i);require(data['case']==c and data['width']==106 and data['height']==148,'Wrong source phase')
    states=data['states'];same=states['reference']==states['default']==states['atlas']
    images={k:raw(v,106,148) for k,v in data['pixels'].items()};require(set(images)=={'reference','referenceOpaque','default','defaultOpaque','atlas','atlasOpaque'},'Missing phase pixels')
    for k,a in images.items():save_png(out,f'phase-{i:02d}-{k}',a)
    proof['cases'].append({'case':c,'states':states,'stateExact':same,'default':metrics(images['reference'],images['default']),'defaultOpaque':metrics(images['referenceOpaque'],images['defaultOpaque']),'atlas':metrics(images['reference'],images['atlas']),'atlasOpaque':metrics(images['referenceOpaque'],images['atlasOpaque'])})
    checkpoint()
   browser.close()
   proof['completed']=len(proof['cases'])==96 and len(proof['models'])==6
   proof['sourceOracleReady']=proof['completed'] and not proof['errors'] and all(r['stateExact'] and r['default']['straightChangedPixels']==0 and r['defaultOpaque']['straightChangedPixels']==0 for r in proof['cases'])
   proof['atlasSourceExact']=all(exact(proof['atlas'][k]) for k in ['encodedRaw','decodedRaw']) and all(exact(r['sourceToAtlas']) and exact(r['sourceToDecoded']) for r in proof['models']) and all(exact(r['atlas']) and exact(r['atlasOpaque']) for r in proof['cases'])
   proof['pass']=proof['sourceOracleReady'] and proof['atlasSourceExact']
   # Actual GPU texture sampling and fractional clip qualification remains separate.
   checkpoint()
 except Exception as e:proof['errors'].append(str(e));proof['traceback']=traceback.format_exc();checkpoint();raise
 finally:
  if server:server.shutdown();server.server_close()
  checkpoint()
 return proof
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--root',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();r=run(a.root.resolve(),a.out.resolve());print(json.dumps({k:r.get(k) for k in ['pass','completed','sourceOracleReady','atlasSourceExact','atlasQualified','physicalPerformanceVerified']},indent=2))
 if not r['pass']:raise SystemExit(1)
