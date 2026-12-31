#!/usr/bin/env python3
"""Independent raw/opaque native printer source and authored atlas diagnostics."""
import argparse,base64,hashlib,io,json,pathlib,threading,traceback
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import numpy as np
from PIL import Image
BASE='e26d64dd5776905a2754b71663b8c9d5480919d8'
CURRENT_CONSUMER_PINS={'labs/world/native-scene-order.js':'4457a865f84372152c0cf8390866c9372aee5df1','labs/world/pond-gpu.js':'74f889674acca2d64c5540fd6e22cd255b31891a','labs/world/gpu-atlas-actors.js':'aa68d5af522c6f6b83add44d4bdb1da8e5ff2bf9','labs/world/gpu-blossom.js':'eaf1efdaa3112e6db3c269d1ed518809ed5c7c93','labs/world/painter-slots.js':'e5547e617d4dbb8d65821251a834addc98c7b00f'}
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
 p=json.loads((root/'printer-layers-provenance.json').read_text(encoding='utf8'));m=(root/'printer-layers-stage.sha256').read_bytes()
 require(p['base']==BASE and p['manifestSHA256']==sha(m) and p['preservedPaths']==83 and p['art']['assetSetSHA256']=='7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7' and not p['atlasQualified'] and p['currentConsumerPinsVerified'] and p['currentConsumerPins']==CURRENT_CONSUMER_PINS and not p['art']['consumerSourcePinsVerified'],'Wrong canonical printer source stage')
 seen=set()
 for line in m.decode().splitlines():
  h,n=line.split(maxsplit=1);path=pathlib.PurePosixPath(n);require(not path.is_absolute() and '..' not in path.parts and n not in seen and sha((root/n).read_bytes())==h,'Canonical file mismatch '+n);seen.add(n)
 require(len(seen)==85,'Wrong stage inventory')
 return p
def run(root,out):
 from playwright.sync_api import sync_playwright
 require(not out.exists(),'Fresh evidence directory required');out.mkdir(parents=True)
 proof={'fixtureOnly':True,'softwareCorrectnessOnly':True,'physicalPerformanceVerified':False,'releaseQualified':False,'atlasQualified':False,'completed':False,'pass':False,'cases':[],'layers':[],'errors':[],'console':[],'alphaTolerance':0,'premulRGBTolerance':1}
 def checkpoint():(out/'printer-layers-proof.json').write_text(json.dumps(proof,indent=2,sort_keys=True)+'\n',encoding='utf8')
 checkpoint();server=None
 try:
  proof['stage']=stage(root);server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
  url=f'http://127.0.0.1:{server.server_address[1]}/test/native-printer-layers.html?fixture=1&correctnessOnly=1'
  with sync_playwright() as p:
   browser=p.chromium.launch(headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
   page=browser.new_page(viewport={'width':900,'height':400},device_scale_factor=1,reduced_motion='no-preference')
   page.on('pageerror',lambda e:proof['errors'].append(str(e)));page.on('console',lambda m:proof['console'].append({'type':m.type,'text':m.text}) if m.type in ('warning','error') else None)
   page.goto(url,wait_until='load');page.wait_for_function("()=>window.__printerOracle?.ready===true||!!window.__printerOracleError",timeout=45000)
   e=page.evaluate('window.__printerOracleError||null')
   if e:raise RuntimeError(e)
   info=page.evaluate("()=>{const a=window.__printerOracle;return{fixtureOnly:a.fixtureOnly,softwareCorrectnessOnly:a.softwareCorrectnessOnly,physicalPerformanceVerified:a.physicalPerformanceVerified,dpr:a.dpr,cases:a.cases,userAgent:navigator.userAgent}}")
   require(info['fixtureOnly'] and info['softwareCorrectnessOnly'] and not info['physicalPerformanceVerified'] and info['dpr']==1 and len(info['cases'])==226,'Wrong fixture scope')
   proof['browser']=info
   data=page.evaluate('window.__printerOracle.modelProof');require(data['width']==504 and data['height']==448 and data['cell']==[36,32] and data['anchor']==[361,118] and data['count']==196 and data['columns']==14,'Wrong exact layer atlas layout')
   png=base64.b64decode(data['png'],validate=True);(out/'native-printer-layer-atlas.png').write_bytes(png)
   atlas=raw(data['rgba'],504,448);decoded=raw(data['decodedRGBA'],504,448);png_pixels=np.array(Image.open(io.BytesIO(png)).convert('RGBA'))
   save_png(out,'native-printer-layer-atlas-decoded',decoded)
   proof['atlas']={'sha256':sha(png),'pngBytes':len(png),'width':504,'height':448,'cell':[36,32],'anchor':[361,118],'count':196,'columns':14,'encodedRaw':metrics(atlas,png_pixels),'decodedRaw':metrics(atlas,decoded)}
   counts=[32,36,25,33,35,35];cells=[(model,layer)for model,n in enumerate(counts)for layer in range(1,n+1)]
   for i,(model,layer) in enumerate(cells):
    row=page.evaluate('i=>window.__printerOracle.layerProof(i)',i);source=raw(row['originalRGBA'],106,148)
    require(row['model']==model and row['layer']==layer and row['done']==(layer==counts[model]) and row['source']==[i%14*36,i//14*32,36,32],'Wrong source layer identity')
    visible=source[:,:,3]>0;outside=visible.copy();outside[49:81,21:57]=False
    require(int(outside.sum())==0 and int(visible.sum())>0 and row['outside']==0 and row['nonzero']==int(visible.sum()),'Source crop clipped original layer')
    crop=source[49:81,21:57];x,y=i%14*36,i//14*32;slot=atlas[y:y+32,x:x+36];dec=decoded[y:y+32,x:x+36]
    save_png(out,f'layer-{i:03d}-original',source);save_png(out,f'layer-{i:03d}-crop',crop)
    proof['layers'].append({'index':i,'model':model,'layer':layer,'done':row['done'],'name':row['name'],'sourceBounds':row['sourceBounds'],'nonzero':row['nonzero'],'outside':0,'sourceToAtlas':metrics(crop,slot),'sourceToDecoded':metrics(crop,dec)})
   checkpoint()
   for i,c in enumerate(info['cases']):
    data=page.evaluate('i=>window.__printerOracle.capture(i)',i);require(data['case']==c and data['width']==106 and data['height']==148,'Wrong source phase')
    states=data['states'];same=states['reference']==states['default']==states['atlas']
    images={k:raw(v,106,148) for k,v in data['pixels'].items()};require(set(images)=={'reference','referenceOpaque','default','defaultOpaque','atlas','atlasOpaque'},'Missing phase pixels')
    for k,a in images.items():save_png(out,f'phase-{i:02d}-{k}',a)
    row={'case':c,'states':states,'stateExact':same,'default':metrics(images['reference'],images['default']),'defaultOpaque':metrics(images['referenceOpaque'],images['defaultOpaque']),'atlas':metrics(images['reference'],images['atlas']),'atlasOpaque':metrics(images['referenceOpaque'],images['atlasOpaque'])}
    if data['projected']:
     pr=data['projected'];require(pr['width']==212 and pr['height']==296,'Wrong actual 2x source projection');r0=raw(pr['reference'],212,296);r1=raw(pr['atlas'],212,296);save_png(out,f'phase-{i:03d}-projected-reference',r0);save_png(out,f'phase-{i:03d}-projected-atlas',r1);row['projected']=metrics(r0,r1)
    proof['cases'].append(row)
    checkpoint()
   browser.close()
   proof['completed']=len(proof['cases'])==226 and len(proof['layers'])==196
   proof['sourceOracleReady']=proof['completed'] and not proof['errors'] and all(r['stateExact'] and r['default']['straightChangedPixels']==0 and r['defaultOpaque']['straightChangedPixels']==0 for r in proof['cases'])
   proof['atlasSourceExact']=all(exact(proof['atlas'][k]) for k in ['encodedRaw','decodedRaw']) and all(exact(r['sourceToAtlas']) and exact(r['sourceToDecoded']) for r in proof['layers']) and all(exact(r['atlas']) and exact(r['atlasOpaque']) for r in proof['cases'])
   proof['projectedExact']=sum('projected' in r for r in proof['cases'])==12 and all(exact(r['projected']) for r in proof['cases'] if 'projected' in r)
   proof['pass']=proof['sourceOracleReady'] and proof['atlasSourceExact'] and proof['projectedExact']
   # Actual GPU texture sampling and fractional clip qualification remains separate.
   checkpoint()
 except Exception as e:proof['errors'].append(str(e));proof['traceback']=traceback.format_exc();checkpoint();raise
 finally:
  if server:server.shutdown();server.server_close()
  checkpoint()
 return proof
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--root',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();r=run(a.root.resolve(),a.out.resolve());print(json.dumps({k:r.get(k) for k in ['pass','completed','sourceOracleReady','atlasSourceExact','projectedExact','atlasQualified','physicalPerformanceVerified']},indent=2))
 if not r['pass']:raise SystemExit(1)
