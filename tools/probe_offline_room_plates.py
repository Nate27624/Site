"""Build fixed room artwork offline as a few lossless registered images.

Diagnostic only; compare the existing native static canvas plates against
the same body textures precomposed at 2x canonical art scale, without
displaying any newly rasterized canvas plate or changing moving painters.
A physical-pixel PNG copy of each current plate is a control isolating the
DOM image presentation from canonical-coordinate resampling. No asset
resolution or clock reduction, no production build or Pages modification.
"""
import argparse,base64,hashlib,io,json,math,platform
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from check_native_bistro_fidelity import GATE,capture,diff
from benchmark_scene import INIT,WINDOW,park_pointer,trusted_window,stats
P=argparse.ArgumentParser();P.add_argument('--root',type=Path,required=True);P.add_argument('--out',type=Path,required=True);A=P.parse_args()
A.out.mkdir(parents=True,exist_ok=True);S=server_for(A.root.resolve())
R={'artifact':artifact(A.root),'host':platform.platform(),'physicalDeviceVerified':False,'samples':[],'offlineAssets':{}}
QUERY='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&batch=scene-v2-static-native'
ROOMS=['library','greenhouse','study','terrace','workshop']
READY="""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&s.staticEffectCoordinatorStats?.()?.regions.every(r=>r.members>0)&&s.kitchenPresentationProgress?.earlyDirect===35}"""
def make_assets():
 folder=Path(__file__).resolve().parents[1]/'assets/layered/static-body-atlas';out={}
 for room in ROOMS:
  spec=json.loads((folder/f'{room}.json').read_text());media=folder/f'{room}.webp'
  assert hashlib.sha256(media.read_bytes()).hexdigest()==spec['sha256']
  with Image.open(media) as im:atlas=im.convert('RGBA')
  assert list(atlas.size)==spec['size']
  by_id={e['id']:e for e in spec['bodies']};rows=spec['sourceGeometry'];assert len(set(x['id'] for x in rows))==len(rows)
  assert all(a['z']<=b['z'] for a,b in zip(rows,rows[1:]))
  # Complete room interval, not opaque hull guessed from samples.
  l=math.floor(min(r['box'][0] for r in rows));t=math.floor(min(r['box'][1] for r in rows));right=math.ceil(max(r['box'][0]+r['box'][2] for r in rows));bottom=math.ceil(max(r['box'][1]+r['box'][3] for r in rows))
  scale=2;img=Image.new('RGBA',((right-l)*scale,(bottom-t)*scale))
  # Original canonical painter order, with every authored source pixel.
  for row in rows:
   e=by_id.get(row['id'])
   if not e:continue
   x,y,w,h=e['rect'];source=atlas.crop((x,y,x+w,y+h));assert [w,h]==[row['width'],row['height']]
   x,y,w,h=row['box'];a,b,c,d=[round(v*scale) for v in (x-l,y-t,x+w-l,y+h-t)]
   tile=source.resize((c-a,d-b),Image.Resampling.BILINEAR)
   img.alpha_composite(tile,(a,b))
  file=A.out/f'offline-{room}.png';img.save(file)
  raw=file.read_bytes();data={'box':[l,t,right-l,bottom-t],'size':list(img.size),'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),'atlasSHA':spec['sha256']}
  R['offlineAssets'][room]=data
  out[room]={**data,'data':'data:image/png;base64,'+base64.b64encode(raw).decode()}
 return out
ASSETS=make_assets()
PROBE="""async assets=>{const s=document.querySelector('#layered-stage'),rows=[];
 for(const [id,spec] of Object.entries(assets)){
  const c=document.querySelector('#offline-'+id+'-static-base');if(c?.tagName!=='CANVAS'||!c.width||!c.height)throw Error('Missing native fixed plate '+id);
  const before=performance.now(),copy=new Image(),offline=new Image(),blob=await new Promise((r,j)=>c.toBlob(b=>b?r(b):j(Error('PNG encode '+id)),'image/png'));
  copy.src=URL.createObjectURL(blob);offline.src=spec.data;await Promise.all([copy.decode(),offline.decode()]);
  if(copy.naturalWidth!==c.width||copy.naturalHeight!==c.height||offline.naturalWidth!==spec.size[0]||offline.naturalHeight!==spec.size[1])throw Error('Unexpected plate raster dimensions');
  const common={position:'absolute',objectFit:'fill',pointerEvents:'none',transform:'none',zIndex:c.style.zIndex};
  for(const [im,kind] of [[copy,'copy'],[offline,'offline']]){im.dataset.offlinePlate=id+'-'+kind;im.setAttribute('aria-hidden','true');Object.assign(im.style,common,{display:'none'});c.before(im);}
  rows.push({id,c,copy,offline,spec,old:c.style.visibility,encodeMS:performance.now()-before,encodedBytes:blob.size,initial:c.getBoundingClientRect().toJSON()});
 }
 const set=mode=>{const r=s.getBoundingClientRect(),sx=r.width/1344,sy=r.height/756;
  for(const row of rows){const {c,copy,offline,spec,old}=row;if(c.parentNode!==s||c.width!==copy.naturalWidth||c.height!==copy.naturalHeight)throw Error('Native region changed '+row.id);
   c.style.visibility=mode==='native'?old:'hidden';
   Object.assign(copy.style,{left:c.style.left,top:c.style.top,width:c.style.width,height:c.style.height,display:mode==='copy'?'block':'none'});
   const [l,t,w,h]=spec.box;Object.assign(offline.style,{left:l*sx+'px',top:t*sy+'px',width:w*sx+'px',height:h*sy+'px',display:mode==='offline'?'block':'none'});
  }
  return measure(mode);
 };
 const measure=mode=>{const v=e=>!e.hidden&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&e.getBoundingClientRect().width>0,visible=[...s.querySelectorAll('canvas,img')].filter(v);
  return {mode,visible:visible.length,canvases:visible.filter(e=>e.tagName==='CANVAS').length,
    canvasPixels:visible.filter(e=>e.tagName==='CANVAS').reduce((n,e)=>n+e.width*e.height,0),imagePixels:visible.filter(e=>e.tagName==='IMG').reduce((n,e)=>n+e.naturalWidth*e.naturalHeight,0),
    native:s.sceneV2Stats(),owners:s.staticEffectCoordinatorStats(),rows:rows.map(({id,c,copy,offline,encodedBytes,encodeMS})=>({id,source:v(c),copy:v(copy),offline:v(offline),encodedBytes,encodeMS,rect:c.getBoundingClientRect().toJSON(),offlineRect:offline.getBoundingClientRect().toJSON(),physical:[c.width,c.height],canonical:[offline.naturalWidth,offline.naturalHeight]}))};
 };
 return {set,measure,dispose(){set('native');for(const r of rows){URL.revokeObjectURL(r.copy.src);r.copy.remove();r.offline.remove();}}};
}"""
def validate(r,mode):
 assert r['native']['nativeSelected'] and not r['native']['failure'] and r['native']['graphPrepares']==0 and r['owners']['sourceOwners']==52 and all(x['members'] for x in r['owners']['regions'])
 assert all(x['source']==(mode=='native') and x['copy']==(mode=='copy') and x['offline']==(mode=='offline') for x in r['rows']),r
def run(b,shape,w,h,dpr):
 page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.add_init_script(GATE);page.add_init_script('('+INIT+')()');row={'shape':shape,'viewport':[w,h,dpr],'valid':False,'windows':[],'errors':errors,'visual':{}}
 try:
  page.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY}',wait_until='domcontentloaded',timeout=120000);page.wait_for_function(READY,timeout=90000)
  assert R['artifact']['revision'] in page.locator('script[type=module]').last.get_attribute('src')
  park_pointer(page);page.wait_for_timeout(800)
  page.evaluate("document.getAnimations().forEach(a=>a.pause())");page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
  page.evaluate(f'async assets=>{{window.plateProbe=await ({PROBE})(assets)}}',ASSETS)
  x=capture(page,A.out,shape+'-native');valid_modes=['native']
  for mode in ['copy','offline']:
   q=page.evaluate("m=>plateProbe.set(m)",mode);validate(q,mode);page.wait_for_timeout(150);y=capture(page,A.out,shape+'-'+mode)
   d=diff(x,y);rooms={}
   for r in q['rows']:
    box=r['rect'];l,t=max(0,math.floor(box['left']*dpr)),max(0,math.floor(box['top']*dpr));right,bottom=min(x.width,math.ceil(box['right']*dpr)),min(x.height,math.ceil(box['bottom']*dpr))
    rooms[r['id']]=diff(x.crop((l,t,right,bottom)),y.crop((l,t,right,bottom)))
   passed=d['mean']<.25 and d['fractionAbove10']<.005 and all(v['mean']<3.5 and v['fractionAbove10']<.15 for v in rooms.values())
   row['visual'][mode]={'full':d,'rooms':rooms,'passed':passed,'state':q}
   if passed:valid_modes.append(mode)
   print(shape,mode,'visual',d,rooms,'passed',passed,flush=True)
  validate(page.evaluate("plateProbe.set('native')"),'native');page.wait_for_timeout(100);row['restoration']=diff(x,capture(page,A.out,shape+'-restored'));assert row['restoration']['mean']<.05
  page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
  # All visual modes measured against native in mirrored order, not across machines.
  modes=valid_modes+valid_modes[::-1] if shape=='high' else valid_modes[::-1]+valid_modes
  for mode in modes:
   page.evaluate("m=>plateProbe.set(m)",mode);park_pointer(page);page.wait_for_timeout(500);before=page.evaluate("m=>plateProbe.measure(m)",mode)
   idle=page.evaluate(WINDOW,{'duration':4000,'move':False});m=trusted_window(page,5000);after=page.evaluate("m=>plateProbe.measure(m)",mode)
   validate(before,mode);validate(after,mode);assert m['delivered']>0 and m['untrusted']==0
   q={'mode':mode,'idle':stats(idle['gaps'],idle['elapsed']),'moving':stats(m['gaps'],m['elapsed']),'before':before,'after':after,'input':m['delivered']}
   assert q['idle']['sample_ok'] and q['moving']['sample_ok']
   assert sum(r['sourcePaints'] for r in after['owners']['regions'])>sum(r['sourcePaints'] for r in before['owners']['regions']),q
   row['windows'].append(q);print(shape,mode,q['idle'],q['moving'],'canvasPixels',after['canvasPixels'],'imgPixels',after['imagePixels'],flush=True)
  page.evaluate('plateProbe.dispose()');assert not errors
  row['valid']=True
 except Exception as e:row['error']=str(e)[:4000]
 finally:
  R['samples'].append(row);(A.out/'results.json').write_text(json.dumps(R,indent=2)+'\n');print(shape,row['valid'],row.get('error','')[:1000],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');R['chrome']=b.version;R['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']
  for shape,w,h,dpr in [('high',1536,791,2.5),('compact',1280,720,2)]:run(b,shape,w,h,dpr)
  b.close()
finally:S.shutdown();S.server_close()
assert len(R['samples'])==2 and all(r['valid'] for r in R['samples'])
