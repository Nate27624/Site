#!/usr/bin/env python3
"""Actual Chromium original native Canvas fish-shadow source oracle, no timing."""
import argparse,base64,hashlib,json,pathlib,threading,traceback
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from PIL import Image
import numpy as np

BASE='5aa1e65500330e2150a36abade6bfd24605f95c7'
ALPHA_MAX=0
PREMUL_MAX=1 # Strict source kernel candidate gate, no threshold changes after run.
def sha(b):return hashlib.sha256(b).hexdigest()
def require(v,message):
 if not v:raise RuntimeError(message)
def stage_proof(root):
 p=json.loads((root/'shadow-source-provenance.json').read_text(encoding='utf8'));m=(root/'shadow-source-stage.sha256').read_bytes()
 require(p['base']==BASE and p['manifestSHA256']==sha(m) and p['preservedPaths']==83 and p['art']['assetSetSHA256']=='7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7' and not p['kernelQualified'],'Wrong canonical shadow source stage')
 rows={}
 for line in m.decode().splitlines():
  h,n=line.split(maxsplit=1);path=pathlib.PurePosixPath(n)
  require(not path.is_absolute() and '..' not in path.parts and n not in rows and sha((root/n).read_bytes())==h,'Canonical source stage mismatch '+n);rows[n]=h
 require(len(rows)==85,'Wrong source stage inventory')
 return p
def rgba(value,w,h):
 b=base64.b64decode(value,validate=True);require(len(b)==w*h*4,'RGBA byte length')
 return np.frombuffer(b,dtype=np.uint8).reshape(h,w,4).copy()
def premul(a):
 x=a.astype(np.float64);x[:,:,:3]=np.rint(x[:,:,:3]*x[:,:,3:4]/255)
 return x.astype(np.uint8)
def straight(p):
 x=p.astype(np.float64);alpha=x[:,:,3:4];rgb=np.divide(x[:,:,:3]*255,alpha,out=np.zeros_like(x[:,:,:3]),where=alpha!=0)
 return np.concatenate([np.rint(np.clip(rgb,0,255)),alpha],axis=2).astype(np.uint8)
def composite(top,bottom):
 x=top.astype(np.float64);y=bottom.astype(np.float64)
 return np.rint(np.clip(x+y*(1-x[:,:,3:4]/255),0,255)).astype(np.uint8)
def clip(p,alpha):return np.rint(p.astype(np.float64)*alpha[:,:,None].astype(np.float64)/255).astype(np.uint8)
def stats(a,b):
 d=np.abs(a.astype(np.int16)-b.astype(np.int16));rgb=d[:,:,:3].max(axis=2);al=d[:,:,3]
 return {'premulRGBPeak':int(rgb.max()),'alphaPeak':int(al.max()),'rgbPixelsAbove1':int((rgb>PREMUL_MAX).sum()),
  'alphaChangedPixels':int((al>ALPHA_MAX).sum()),'rgbMeanAbs':float(d[:,:,:3].mean())}
def exact(m):return m['alphaPeak']<=ALPHA_MAX and m['premulRGBPeak']<=PREMUL_MAX
def nonzero(a):return int(np.count_nonzero(a[:,:,3]))
def save_rgba(out,name,a):Image.fromarray(a,'RGBA').save(out/(name+'.png'))
def conv_axis(a,weights,axis):
 r=len(weights)-1;padding=[(0,0),(0,0)];padding[axis]=(r,r)
 z=np.pad(a,padding,mode='constant');out=np.zeros(a.shape,dtype=np.float64)
 for d in range(-r,r+1):
  region=[slice(None),slice(None)];region[axis]=slice(r+d,r+d+a.shape[axis])
  out+=z[tuple(region)]*weights[abs(d)]
 return out
def predicted_shadow(body,weights,color,offset=(0,3)):
 # Same candidate RGBA8 separable storage as reusable GPU shadow target.
 a=body[:,:,3].astype(np.float64);h=np.rint(conv_axis(a,weights,1))
 b=conv_axis(h,weights,0)
 dx,dy=offset;shifted=np.zeros_like(b)
 # Native fixture uses integer device offset only, independent of affine scale.
 require(dx==0 and dy==3,'Unsupported diagnostic offset')
 shifted[dy:]=b[:-dy]
 c=np.array(color,dtype=np.float64)/255
 tint=np.array([c[0]*c[3],c[1]*c[3],c[2]*c[3],c[3]])
 return np.rint(np.clip(shifted[:,:,None]*tint,0,255)).astype(np.uint8)
def observed_stripe_kernel(calibration):
 # Black opaque native vertical stripe gives horizontal 1D impulse profile,
 # horizontal stripe gives vertical profile. Center accounts for offsetY3.
 vert=calibration['vertical-stripe-black']['shadow'][:,:,3];horiz=calibration['horizontal-stripe-black']['shadow'][:,:,3]
 x=vert[51,:].astype(float);y=horiz[:,48].astype(float)
 ix=np.flatnonzero(x);iy=np.flatnonzero(y)
 if not len(ix) or not len(iy):return None,{'hold':'Native drawImage stripe shadow absent','horizontal':x.tolist(),'vertical':y.tolist()}
 r=max(max(abs(ix-48)),max(abs(iy-51)))
 evidence={'radius':int(r),'horizontal':x.tolist(),'vertical':y.tolist(),'horizontalSum':float(x.sum()),'verticalSum':float(y.sum())}
 if r>16:return None,{**evidence,'hold':'Native kernel support exceeds shared bound'}
 wx=np.array([x[48+d]for d in range(-r,r+1)])/x.sum();wy=np.array([y[51+d]for d in range(-r,r+1)])/y.sum()
 evidence['axisSymmetryPeak']=float(max(np.max(abs(wx-wx[::-1])),np.max(abs(wy-wy[::-1]))))
 evidence['axisDifferencePeak']=float(np.max(abs(wx-wy)))
 weights=[float((wx[r]+wy[r])/2)]+[float((wx[r+d]+wx[r-d]+wy[r+d]+wy[r-d])/4)for d in range(1,r+1)]
 normalized=weights[0]+2*sum(weights[1:]);return [v/normalized for v in weights],evidence
def gaussian(sigma=1.5,r=5):
 w=[float(np.exp(-i*i/(2*sigma*sigma)))for i in range(r+1)];z=w[0]+2*sum(w[1:]);return [v/z for v in w]
def report_images(out,prefix,data,keys):
 w,h=data['width'],data['height'];images={}
 for key in keys:
  a=rgba(data[key],w,h);images[key]=a;save_rgba(out,prefix+'-'+key,a)
 return images
def run(root,out):
 from playwright.sync_api import sync_playwright
 require(not out.exists(),'Fresh evidence directory required');out.mkdir(parents=True)
 proof={'fixtureOnly':True,'softwareCorrectnessOnly':True,'physicalPerformanceVerified':False,'releaseQualified':False,'kernelQualified':False,
  'pass':False,'completed':False,'alphaTolerance':ALPHA_MAX,'premultipliedRGBTolerance':PREMUL_MAX,'calibration':[],'fish':[],'errors':[],'console':[]}
 def save():(out/'shadow-source-proof.json').write_text(json.dumps(proof,indent=2,sort_keys=True)+'\n',encoding='utf8')
 save();server=None
 try:
  proof['stage']=stage_proof(root)
  server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
  threading.Thread(target=server.serve_forever,daemon=True).start()
  url=f'http://127.0.0.1:{server.server_address[1]}/test/native-shadow-source.html?fixture=1&correctnessOnly=1'
  with sync_playwright() as p:
   browser=p.chromium.launch(headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
   page=browser.new_page(viewport={'width':900,'height':400},device_scale_factor=1,reduced_motion='no-preference')
   page.on('pageerror',lambda e:proof['errors'].append(str(e)))
   page.on('console',lambda m:proof['console'].append({'type':m.type,'text':m.text}) if m.type in ('warning','error') else None)
   page.goto(url,wait_until='load');page.wait_for_function("()=>window.__shadowOracle?.ready===true||!!window.__shadowOracleError",timeout=45000)
   e=page.evaluate('window.__shadowOracleError||null')
   if e:raise RuntimeError(e)
   info=page.evaluate("()=>{const a=window.__shadowOracle;return{fixtureOnly:a.fixtureOnly,softwareCorrectnessOnly:a.softwareCorrectnessOnly,physicalPerformanceVerified:a.physicalPerformanceVerified,devicePixelRatio:a.devicePixelRatio,phases:a.phases,userAgent:navigator.userAgent}}")
   require(info['fixtureOnly'] and info['softwareCorrectnessOnly'] and not info['physicalPerformanceVerified'] and info['devicePixelRatio']==1 and len(info['phases'])==32,'Wrong source oracle scope/phases')
   proof['browserSource']=info;calibration={}
   for kind in ['impulse','vertical-stripe','horizontal-stripe']:
    for color in ['black','colored']:
     name=kind+'-'+color;data=page.evaluate('([k,c])=>window.__shadowOracle.impulse(k,c)',[kind,color])
     images=report_images(out,name,data,['shadow','body','displacedBodyROI']);calibration[name]=images
     row={'name':name,'origin':data['origin'],'offset':data['offset'],'blur':data['blur'],'size':data['sourceSize'],
      'nativeShadowNonzeroPixels':nonzero(images['shadow']),'nativeShadowAlphaMax':int(images['shadow'][:,:,3].max()),
      'displacedBodyLeakPixels':nonzero(images['displacedBodyROI'])}
     row['sourceIsolationValid']=row['nativeShadowNonzeroPixels']>0 and row['displacedBodyLeakPixels']==0
     proof['calibration'].append(row);save()
   derive,e=observed_stripe_kernel(calibration);proof['stripeKernelEvidence']=e
   candidates={'syntheticSigma1_5':gaussian()}
   if derive:candidates['nativeStripeDerived']=derive
   proof['candidateKernels']={n:{'weights':w,'nativeBlur':3,'format':'rgba8-separable','qualified':False}for n,w in candidates.items()}
   colors={'black':(0,0,0,255),'colored':(4,46,82,160)}
   all_exact={n:True for n in candidates}
   for row in proof['calibration']:
    name=row['name'];images=calibration[name];col=name.rsplit('-',1)[1];row['candidates']={}
    for n,w in candidates.items():
     pred=predicted_shadow(images['body'],w,colors[col]);m=stats(pred,premul(images['shadow']));row['candidates'][n]=m
     all_exact[n] &= exact(m) and row['sourceIsolationValid'];save_rgba(out,name+'-'+n,straight(pred))
   save()
   keys=['shadow','blackShadow','displacedBodyROI','body','combined','clippedBody','clippedCombined','clippedIsolatedShadow','clipMask','originalOpaque']
   for i,phase in enumerate(info['phases']):
    name=f'fish-{i:02d}';data=page.evaluate('i=>window.__shadowOracle.captureFish(i)',i)
    require(data['phase']==phase and data['offset']==[0,3] and data['blur']==3,'Native source phase changed')
    images=report_images(out,name,data,keys);pms={k:premul(v) for k,v in images.items()}
    row={'name':name,'phase':phase,'projection':data['projection'],'nativeShadowNonzeroPixels':nonzero(images['shadow']),
     'nativeBlackShadowNonzeroPixels':nonzero(images['blackShadow']),'nativeClippedIsolatedShadowNonzeroPixels':nonzero(images['clippedIsolatedShadow']),
     'displacedBodyLeakPixels':nonzero(images['displacedBodyROI']),'clipMaskPartialPixels':int(((images['clipMask'][:,:,3]>0)&(images['clipMask'][:,:,3]<255)).sum())}
    row['sourceIsolationValid']=row['nativeShadowNonzeroPixels']>0 and row['nativeBlackShadowNonzeroPixels']>0 and row['displacedBodyLeakPixels']==0
    alpha=images['clipMask'][:,:,3];bg=np.empty_like(pms['body']);bg[:]=[23,44,56,255]
    source_unclip=composite(pms['body'],pms['shadow']);source_clipped=composite(pms['clippedBody'],clip(pms['shadow'],alpha))
    row['nativeLayerConsistency']={'unclippedCombined':stats(source_unclip,pms['combined']),
     'clippedCombined':stats(source_clipped,pms['clippedCombined']),
     'opaque':stats(composite(source_clipped,bg),pms['originalOpaque']),
     'isolatedClippedVsClipMask':stats(pms['clippedIsolatedShadow'],clip(pms['shadow'],alpha))}
    row['candidates']={}
    for n,w in candidates.items():
     pred=predicted_shadow(images['body'],w,colors['colored']);black=predicted_shadow(images['body'],w,colors['black']);clipped=clip(pred,alpha)
     combined=composite(pms['body'],pred);clipped_combined=composite(pms['clippedBody'],clipped)
     metrics={'shadow':stats(pred,pms['shadow']),'blackShadow':stats(black,pms['blackShadow']),
      'unclippedCombined':stats(combined,pms['combined']),'clippedCombined':stats(clipped_combined,pms['clippedCombined']),
      'opaque':stats(composite(clipped_combined,bg),pms['originalOpaque'])}
     row['candidates'][n]=metrics;all_exact[n] &= row['sourceIsolationValid'] and all(exact(m) for m in metrics.values())
     save_rgba(out,name+'-'+n+'-shadow',straight(pred));save_rgba(out,name+'-'+n+'-opaque',straight(composite(clipped_combined,bg)))
    proof['fish'].append(row);save()
   browser.close()
   proof['completed']=len(proof['calibration'])==6 and len(proof['fish'])==32
   proof['nativeSourceOracleReady']=proof['completed'] and all(row['sourceIsolationValid'] for row in [*proof['calibration'],*proof['fish']]) and not proof['errors']
   proof['nativeLayerConsistencyPass']=all(all(exact(m) for k,m in row['nativeLayerConsistency'].items() if k!='isolatedClippedVsClipMask')for row in proof['fish'])
   proof['sourceCandidateExact']=all_exact
   # Even an exact candidate in this one software Chromium source oracle
   # is not a qualified real GPU kernel or cross-platform runtime release.
   proof['pass']=proof['nativeSourceOracleReady'] and proof['nativeLayerConsistencyPass'] and any(all_exact.values())
   save()
 except Exception as e:proof['errors'].append(str(e));proof['traceback']=traceback.format_exc();save();raise
 finally:
  if server:server.shutdown();server.server_close()
  save()
 return proof
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--root',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args()
 r=run(a.root.resolve(),a.out.resolve());print(json.dumps({k:r.get(k) for k in ['pass','completed','nativeSourceOracleReady','nativeLayerConsistencyPass','sourceCandidateExact','kernelQualified','physicalPerformanceVerified']},indent=2))
 if not r['pass']:raise SystemExit(1)
