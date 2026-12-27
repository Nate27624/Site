"""Prove stationary source bodies and transparent effect planes at actual poses."""
import argparse,base64,hashlib,json,math
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from io import BytesIO
from playwright.sync_api import sync_playwright
from check_native_bistro_fidelity import GATE,QUERY,capture,diff
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='e91ffcd79740',info
server=server_for(a.root.resolve());ids=['server-rack','lab-shelf','lab-displays','lab-scope','lab-bench','lab-tools','lab-gear']
fixed=['lab-lining','lab-mat','lab-vials','lab-bin','lab-shadow','lab-drawers','lab-planter']
expectedFixed={'lab-bin':'94766f79c798af9df1dc16137384bf7ca704a5e2b700b77e2178703ff13aeb50','lab-drawers':'eb5ac3bf84760e4e09e6737d84f90d67afddd50ac0ea4ae8073859bb523919d1','lab-lining':'11f3965fe624b15aa63afd3eb74b920ac6fb6753b6815bcdb259aa3d6932f024','lab-mat':'4a2633db624f31ea345bef526a94dbe75790a1913d6bd8485fc6163165aa78b1','lab-planter':'596df007c5ad9167c81a40861ca522260e45ad551e748a86e158dbd8edc2d6da','lab-shadow':'afa990c63de87a1b521c4d12cba974557c6c1da802520ad6b0ed7a8d4b5d83b6','lab-vials':'b5cb177cf2d3ba3010f30a51faff31dca6207c1566d26096c24f00420f684fb3'}
out={'artifact':info,'physicalDeviceVerified':False,'samples':[],'bodyFingerprints':{},'fixedFingerprints':expectedFixed}
def raw(s):return base64.b64decode(s.split(',')[1])
def decoded(s):return Image.open(BytesIO(raw(s))).convert('RGBA')
def visible_diff(a,b):
    # Test both dark and light background composites; straight RGB in fully
    # transparent pixels is not a visible difference.
    ds=[]
    for color in [(0,0,0,255),(255,255,255,255)]:
        x=Image.alpha_composite(Image.new('RGBA',a.size,color),a).convert('RGB')
        y=Image.alpha_composite(Image.new('RGBA',b.size,color),b).convert('RGB')
        ds.append(diff(x,y))
    return {'mean':max(d['mean'] for d in ds),'fractionAbove10':max(d['fractionAbove10'] for d in ds),'max':max(d['max'] for d in ds)}
def freeze(page):
    page.evaluate("document.getAnimations().forEach(a=>a.pause())")
    page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
def resume(page):
    page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
def sample(page,name,pose):
    freeze(page)
    rows=page.evaluate("""async ids=>{const result={};for(const id of ids){const c=document.getElementById('layered-'+id),r=c.workshopSplitCapture(),body=new Image(),effect=new Image();body.src=r.body;effect.src=r.effect;await Promise.all([body.decode(),effect.decode()]);const output=document.createElement('canvas');output.width=c.width;output.height=c.height;const g=output.getContext('2d');g.drawImage(body,0,0);g.drawImage(effect,0,0);result[id]={...r,original:c.toDataURL('image/png'),recomposed:output.toDataURL('image/png'),style:[c.style.left,c.style.top,c.style.width,c.style.height,c.style.zIndex]};}return result;}""",ids)
    metrics=[]
    for id,r in rows.items():
        body,effect=decoded(r['body']),decoded(r['effect']);original,recomposed=decoded(r['original']),decoded(r['recomposed'])
        body_hash=hashlib.sha256(raw(r['body'])).hexdigest()
        assert out['bodyFingerprints'].setdefault(id,body_hash)==body_hash,('moving body',id,name,pose)
        bbox=effect.getchannel('A').getbbox();error=visible_diff(original,recomposed)
        m={'id':id,'sourceSize':original.size,'time':r['time'],'age':r['age'],'bodyHash':body_hash,'effectAlphaBox':bbox,'effectAreaRatio':0 if not bbox else (bbox[2]-bbox[0])*(bbox[3]-bbox[1])/(effect.width*effect.height),'visibleDiff':error,'placement':r['style']}
        metrics.append(m)
        # Retain actual base/effect and reconstructions for each pose.
        for k in ('body','effect','original','recomposed'):(a.out/f'{name}-{pose}-{id}-{k}.png').write_bytes(raw(r[k]))
        assert error['mean']<.6 and error['fractionAbove10']<.005,(name,pose,m)
    found=page.evaluate("ids=>Object.fromEntries(ids.map(id=>[id,document.getElementById('layered-'+id).toDataURL('image/png')]))",fixed)
    assert {id:hashlib.sha256(raw(v)).hexdigest() for id,v in found.items()}==expectedFixed,('fixed art changed',name,pose)
    out['samples'].append({'shape':name,'pose':pose,'metrics':metrics});print(name,pose,[(m['id'],m['effectAreaRatio'],m['visibleDiff']) for m in metrics],flush=True)
    resume(page)
def visit(browser,name,w,h,dpr):
    page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    try:
        page.goto(f'http://127.0.0.1:{server.server_port}/?{QUERY}&measure=workshop-bodies',wait_until='domcontentloaded',timeout=120000)
        page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='native-fallback'&&document.querySelector('#layered-stage')?.dataset.kitchenPresentation==='settled'&&document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members===20",timeout=60000)
        page.wait_for_function("ids=>ids.every(id=>typeof document.getElementById('layered-'+id).workshopSplitCapture==='function')",arg=ids,timeout=15000)
        sample(page,name,'idle')
        for id,fx,fy in [('lab-gear',.5,.53),('lab-scope',.5,.48),('lab-bench',.64,.75)]:
            source=page.locator('#layered-'+id);r=source.bounding_box()
            page.mouse.click(r['x']+r['width']*fx,r['y']+r['height']*fy)
            page.wait_for_function("id=>{const s=document.getElementById('layered-'+id).workshopSplitCapture();return s.age>=0&&s.age<1.0}",arg=id,timeout=10000)
            page.wait_for_timeout(120);sample(page,name,id)
        assert not errors,errors
        capture(page,a.out,f'{name}-scene')
    finally:page.close()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
            visit(browser,shape,w,h,dpr)
        browser.close()
finally:
    (a.out/'results.json').write_text(json.dumps(out,indent=2)+'\n');server.shutdown();server.server_close()
assert len(out['samples'])==8
